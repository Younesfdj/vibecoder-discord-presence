/**
 * Claude Code event provider.
 *
 * Hook entries call `vdp hook <event>`. Each call is a short-lived process that
 * reads the hook payload from stdin, derives the current activity, updates this
 * session's marker (refreshing its heartbeat), then exits. On `session-start`
 * it lazily spawns the daemon if one isn't already running.
 *
 * Hard rule: this path must NEVER throw or hang — it runs inside Claude Code's
 * hook execution. Everything is wrapped; errors are swallowed and we still
 * succeed.
 *
 * This module is the only Claude-Code-specific part of the system. Other tools
 * would get their own provider that writes the same marker format.
 *
 * Hook payload shapes are documented from a live session — see claupit's
 * hooks-findings.md (session_id, cwd, transcript_path, tool_name, tool_input…).
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { isProcessAlive, readLock, spawnDaemon } from '../core/daemon-state';
import { autostartLoaded, desktopTrackingSince } from '../core/autostart';
import { findOwner, readProcesses } from '../core/processes';
import { readSessionMarker, removeSessionMarker, updateSessionMarker } from '../core/state';
import type { ActivityState, Provider, SessionMarker } from '../types';

interface HookPayload {
  session_id?: string;
  cwd?: string;
  transcript_path?: string;
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  /** SessionStart only: 'startup' | 'resume' | 'clear' | 'compact'. */
  source?: string;
  /** Notification only: the notification text (permission request vs idle wait). */
  message?: string;
}

interface Activity {
  state: ActivityState;
  activity: string;
  file?: string;
}

function readStdin(): string {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function parsePayload(raw: string): HookPayload | null {
  if (!raw) return null;
  try {
    const clean = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
    return JSON.parse(clean) as HookPayload;
  } catch {
    return null;
  }
}

function fileFromInput(input: Record<string, unknown> | undefined): string | undefined {
  const fp = input?.file_path;
  return typeof fp === 'string' ? basename(fp) : undefined;
}

function toolActivity(payload: HookPayload): Activity {
  const tool = payload.tool_name ?? '';
  const file = fileFromInput(payload.tool_input);
  switch (tool) {
    case 'Edit':
    case 'Write':
    case 'MultiEdit':
    case 'NotebookEdit':
      return { state: 'editing', activity: file ? `Editing ${file}` : 'Editing', file };
    case 'Read':
      return { state: 'searching', activity: file ? `Reading ${file}` : 'Reading', file };
    case 'apply_patch':
      return { state: 'editing', activity: 'Editing files' };
    case 'exec_command': {
      const command = payload.tool_input?.cmd ?? payload.tool_input?.command;
      if (typeof command === 'string' && /^\s*(?:rg|grep|cat|head|tail|less|find|ls)\s/.test(command)) {
        return { state: 'searching', activity: 'Reading or searching files' };
      }
      return { state: 'running', activity: 'Running a command' };
    }
    case 'Bash':
      return { state: 'running', activity: 'Running a command' };
    case 'Grep':
    case 'Glob':
    case 'LS':
      return { state: 'searching', activity: 'Searching the codebase' };
    case 'WebFetch':
    case 'WebSearch':
    case 'web.run':
    case 'web__run':
      return { state: 'browsing', activity: 'Browsing the web' };
    case 'Task':
    case 'Agent':
    case 'spawn_agent':
      return { state: 'delegating', activity: 'Running a subagent' };
    default:
      return { state: 'running', activity: tool ? `Using ${tool}` : 'Working' };
  }
}

function activityFor(event: string, payload: HookPayload): Activity {
  switch (event) {
    case 'session-start':
      return { state: 'idle', activity: 'Starting a session' };
    case 'user-prompt-submit':
      return { state: 'thinking', activity: 'Thinking' };
    case 'pre-tool-use':
      return toolActivity(payload);
    case 'permission-request':
      return { state: 'waiting', activity: 'Waiting for permission' };
    case 'notification':
      // Notification fires both for permission prompts and the 60s idle wait;
      // only the former is really "waiting for permission".
      return payload.message?.toLowerCase().includes('permission')
        ? { state: 'waiting', activity: 'Waiting for permission' }
        : { state: 'idle', activity: 'Idle' };
    case 'stop':
      return { state: 'idle', activity: 'Idle' };
    default:
      return { state: 'idle', activity: 'Working' };
  }
}

/**
 * Spawn the daemon detached unless a live one is already running. Best-effort,
 * never throws.
 *
 * The check is liveness-aware (not just "does the lock file exist"): a stale
 * lock left by a crashed daemon must NOT block a respawn. If the lock is stale
 * we still spawn — the daemon's own acquireLock takes the stale lock over
 * atomically, and if two hooks race here only one daemon wins the lock.
 */
function ensureDaemon(): void {
  const lock = readLock();
  if (lock && isProcessAlive(lock.pid)) return; // a live daemon already owns it
  if (desktopTrackingSince() !== undefined && autostartLoaded()) return;
  spawnDaemon(); // no lock, or a stale one — the daemon's acquireLock settles races
}

export async function runHook(args: string[] = [], provider: Provider = 'claude'): Promise<void> {
  try {
    const event = args[0] ?? 'unknown';
    const payload = parsePayload(readStdin()) ?? {};
    const sessionId = payload.session_id ?? process.env.CLAUDE_CODE_SESSION_ID;
    if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(sessionId)) return;
    const id = provider === 'codex' ? `codex-${sessionId}` : sessionId;

    if (event === 'session-end') {
      removeSessionMarker(id);
      return;
    }

    const now = Date.now();
    const cwd = payload.cwd ?? process.cwd();
    const a = activityFor(event, payload);
    const previous = readSessionMarker(id);
    const previousOwner = previous?.owner;
    const owner = (event === 'session-start' ? undefined : previousOwner) ??
      findOwner(readProcesses(), process.ppid, provider);
    const patch: Partial<SessionMarker> = {
      provider,
      owner,
      cwd,
      project: basename(cwd),
      transcriptPath: provider === 'claude' ? payload.transcript_path : undefined,
      state: a.state,
      activity: a.activity,
      file: a.file,
    };
    if (owner) {
      patch.startedAt = Math.max(owner.startedAt, previous?.startedAt ?? now);
    } else if (event === 'session-start' && payload.source !== 'compact') {
      patch.startedAt = now;
    }
    updateSessionMarker(id, patch, now);

    // Any non-end event means the session is active, so make sure a daemon is
    // up — this self-heals after idle, a mid-session install, or a daemon crash.
    // (session-end returned above, so we never resurrect a daemon for a dying one.)
    ensureDaemon();
  } catch {
    // A broken presence tool must never break Claude Code.
  }
}
