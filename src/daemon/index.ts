/**
 * Background daemon.
 *
 * Singleton (guarded by the lockfile). Owns the Discord connection. On a fixed
 * tick it:
 *   - checks whether session owners and opted-in desktop apps are still open,
 *   - aggregates the live sessions into one state,
 *   - renders the active theme into a presence payload,
 *   - pushes it to Discord (the Discord layer reconnects transparently),
 *   - clears presence and self-exits once no sessions remain for a grace period.
 *
 * It's spawned detached by the SessionStart hook, so there's no console to talk
 * to; health is surfaced through the status file (see core/daemon-state) which
 * `vdp status` reads.
 *
 * Facts the hook can't cheaply know (model, branch, tokens) are enriched here
 * from the current session's transcript before rendering.
 */
import {
  acquireLock,
  clearDaemonStatus,
  releaseLock,
  writeDaemonStatus,
} from '../core/daemon-state';
import { configPath } from '../core/paths';
import { readUserConfig, resolveClientId } from '../core/config';
import { desktopTrackingSince } from '../core/autostart';
import { desktopPresenceAllowed, desktopSessions, discordIsOpen, readProcesses } from '../core/processes';
import { advanceClock, readClock, saveClock } from '../core/session-clock';
import { PRUNE_AFTER_MS, aggregate, markerIsLive, readMarkers, removeSessionMarker } from '../core/state';
import { readTranscriptMeta } from '../provider/transcript';
import { renderActivity } from '../core/presence';
import { DiscordPresence } from './discord';

/** How often we reconcile markers -> Discord. */
const TICK_MS = 15 * 1000;
/** How long with zero live sessions before the daemon clears presence and exits. */
const IDLE_GRACE_MS = 60 * 1000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function startDaemon(args: string[] = []): Promise<void> {
  const desktopOnly = args.includes('--when-discord');
  // macOS may throttle process inspection in a GUI LaunchAgent.
  const snapshotTimeout = desktopOnly ? 6000 : undefined;
  let initialSnapshot = desktopOnly ? readProcesses(snapshotTimeout) : undefined;
  if (desktopOnly && !desktopPresenceAllowed(
    initialSnapshot, desktopSessions(initialSnapshot, Date.now(), desktopTrackingSince()),
  )) return;
  if (!acquireLock(Date.now())) return; // another daemon already owns the lock

  // The Discord app id is fixed for the connection's lifetime (changing it needs
  // a reconnect), so resolve it once. The theme, by contrast, is re-read every
  // tick below so `vdp config` edits apply to the live card without a restart.
  const discord = new DiscordPresence(resolveClientId(readUserConfig(configPath())));

  let running = true;
  const shutdown = async (): Promise<void> => {
    running = false;
    await discord.clearActivity();
    await discord.destroy();
    clearDaemonStatus();
    releaseLock();
  };

  process.once('SIGINT', () => void shutdown().then(() => process.exit(0)));
  process.once('SIGTERM', () => void shutdown().then(() => process.exit(0)));
  process.on('exit', () => releaseLock()); // last-ditch synchronous cleanup

  // Backstop: the discord-rpc IPC transport can let a socket 'error' (rejected
  // handshake, ECONNRESET) go unhandled during the connect window before our
  // own listener is attached — that would crash the daemon. A background
  // presence daemon must survive a flaky Discord connection, so swallow known
  // connection errors and let the loop reconnect. Anything else is a real
  // fault: shut down cleanly rather than keep running in a bad state.
  const RECOVERABLE = new Set([
    'ECONNRESET',
    'EPIPE',
    'ECONNREFUSED',
    'ENOENT',
    'EBADF',
    'ERR_STREAM_DESTROYED',
  ]);
  process.on('uncaughtException', (err) => {
    if (RECOVERABLE.has((err as NodeJS.ErrnoException).code ?? '')) return;
    void shutdown().finally(() => process.exit(1));
  });
  process.on('unhandledRejection', () => {
    // In-flight RPC rejections are already handled by the Discord layer.
  });

  let idleSince: number | null = null;
  let clock = readClock();
  let missedSnapshots = 0;
  while (running) {
    const now = Date.now();
    const markers = readMarkers();
    const snapshot = initialSnapshot ?? readProcesses(snapshotTimeout);
    initialSnapshot = undefined;
    if (desktopOnly && !snapshot) {
      if (++missedSnapshots >= 2) break;
      await sleep(TICK_MS);
      continue;
    }
    missedSnapshots = 0;
    const desktop = desktopSessions(snapshot, now, desktopTrackingSince());
    // Preserve the clock on disk for a Discord reopen while the same app stays open.
    if (desktopOnly && !desktopPresenceAllowed(snapshot, desktop)) break;
    const live = markers.filter((marker) =>
      markerIsLive(marker, now, undefined, snapshot) &&
      (!desktopOnly || desktop.some((app) => app.provider === (marker.provider ?? 'claude'))),
    );
    const state = aggregate(live, now, undefined, snapshot, desktop);
    if (snapshot || state) {
      const nextClock = advanceClock(clock, [...live, ...desktop]);
      if (JSON.stringify(nextClock) !== JSON.stringify(clock)) saveClock(nextClock);
      clock = nextClock;
    }
    if (state && clock) state.startedAt = clock.startedAt;

    // Delete abandoned markers (a session that never fired SessionEnd) so they
    // don't pile up on disk over time.
    for (const m of markers) {
      if (!markerIsLive(m, now, PRUNE_AFTER_MS, snapshot) && now - m.heartbeat > PRUNE_AFTER_MS) {
        removeSessionMarker(m.id);
      }
    }

    if (state) {
      idleSince = null;
      // Fill model/branch/tokens from the transcript (hook-provided values win).
      const meta = readTranscriptMeta(state.transcriptPath);
      state.model ??= meta.model;
      state.branch ??= meta.branch;
      state.tokens ??= meta.tokens;
      const config = readUserConfig(configPath());
      if (!snapshot || discordIsOpen(snapshot)) {
        await discord.setActivity(renderActivity(config, state, now));
      } else if (discord.isConnected) {
        await discord.destroy();
      }
      writeDaemonStatus({
        pid: process.pid,
        connected: discord.isConnected,
        sessionCount: state.sessionCount,
        startedAt: state.startedAt,
        activity: state.activity,
        updatedAt: now,
      });
    } else {
      if (idleSince === null) idleSince = now;
      await discord.clearActivity();
      writeDaemonStatus({
        pid: process.pid,
        connected: discord.isConnected,
        sessionCount: 0,
        updatedAt: now,
      });
      if (now - idleSince >= IDLE_GRACE_MS) break;
    }

    await sleep(TICK_MS);
  }

  await shutdown();
}
