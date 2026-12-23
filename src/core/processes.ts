import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import type { ProcessIdentity, Provider, SessionMarker } from '../types';

export interface AppProcess extends ProcessIdentity {
  parentPid: number;
  executable: string;
}

export type ProcessSnapshot = Map<number, AppProcess>;

export function parseProcesses(output: string): ProcessSnapshot {
  const processes: ProcessSnapshot = new Map();
  for (const line of output.split('\n')) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\w{3}\s+\w{3}\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.+)$/);
    if (!match) continue;
    const [, pidText, parentText, start, executable] = match;
    const startedAt = Date.parse(start!);
    if (!Number.isFinite(startedAt)) continue;
    const pid = Number(pidText);
    processes.set(pid, { pid, parentPid: Number(parentText), startedAt, executable: executable!.trim() });
  }
  return processes;
}

export function readProcesses(timeout = 1500): ProcessSnapshot | undefined {
  if (process.platform !== 'darwin' || !process.getuid) return undefined;
  try {
    const output = execFileSync('/bin/ps', ['-ww', '-U', String(process.getuid()), '-o', 'pid=,ppid=,lstart=,comm='], {
      encoding: 'utf8', timeout, env: { ...process.env, LC_ALL: 'C' },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const processes = parseProcesses(output);
    return processes.size ? processes : undefined;
  } catch {
    return undefined;
  }
}

export function findOwner(snapshot: ProcessSnapshot | undefined, parentPid: number, provider: Provider): ProcessIdentity | undefined {
  for (let depth = 0; depth < 32 && parentPid > 1; depth++) {
    const parent = snapshot?.get(parentPid);
    if (!parent) break;
    const name = basename(parent.executable).toLowerCase();
    if (name === provider) return { pid: parent.pid, startedAt: parent.startedAt };
    parentPid = parent.parentPid;
  }
  return undefined;
}

const codexBundles = new Map<string, boolean>();

function desktopProvider(executable: string): Provider | undefined {
  if (/\/Claude\.app\/Contents\/MacOS\/Claude$/.test(executable)) return 'claude';
  if (/\/Codex\.app\/Contents\/MacOS\/(Codex|ChatGPT)$/.test(executable)) return 'codex';
  const bundle = executable.match(/^(.*\/ChatGPT\.app)\/Contents\/MacOS\/ChatGPT$/)?.[1];
  if (!bundle) return undefined;
  if (!codexBundles.has(bundle)) {
    try {
      const id = execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', '-o', '-', bundle + '/Contents/Info.plist'], {
        encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      codexBundles.set(bundle, id === 'com.openai.codex');
    } catch {
      return undefined;
    }
  }
  return codexBundles.get(bundle) ? 'codex' : undefined;
}

export function discordIsOpen(snapshot: ProcessSnapshot): boolean {
  return [...snapshot.values()].some(({ executable }) =>
    /\/Discord(?: ?PTB| ?Canary)?\.app\/Contents\/MacOS\/Discord(?: ?PTB| ?Canary)?$/i.test(executable),
  );
}

export function desktopPresenceAllowed(snapshot: ProcessSnapshot | undefined, desktop: SessionMarker[]): boolean {
  return snapshot !== undefined && desktop.length > 0 && discordIsOpen(snapshot);
}

export function desktopSessions(
  snapshot: ProcessSnapshot | undefined, now: number, trackingSince?: number,
): SessionMarker[] {
  if (!snapshot || trackingSince === undefined) return [];
  const found = new Map<Provider, SessionMarker>();
  for (const app of snapshot.values()) {
    const provider = desktopProvider(app.executable);
    if (!provider) continue;
    const existing = found.get(provider);
    const startedAt = Math.max(app.startedAt, trackingSince);
    if (existing && existing.startedAt <= startedAt) continue;
    found.set(provider, {
      id: `desktop-${provider}-${app.pid}-${app.startedAt}`, provider,
      startedAt, heartbeat: now,
      owner: { pid: app.pid, startedAt: app.startedAt },
      state: 'idle', activity: 'App open',
    });
  }
  return [...found.values()];
}
