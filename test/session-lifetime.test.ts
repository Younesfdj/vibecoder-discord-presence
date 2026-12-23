import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopPresenceAllowed, desktopSessions, discordIsOpen, findOwner, parseProcesses } from '../src/core/processes';
import { aggregate, markerIsLive, STALE_AFTER_MS } from '../src/core/state';
import { advanceClock } from '../src/core/session-clock';
import type { SessionMarker } from '../src/types';

const snapshot = parseProcesses([
  '  300   1 Wed Dec 23 14:00:00 2026 /Applications/Claude.app/Contents/MacOS/Claude',
  '  400 300 Wed Dec 23 14:01:00 2026 /Applications/Claude.app/Contents/Resources/claude',
  '  500 400 Wed Dec 23 14:01:01 2026 /bin/zsh',
  '  600   1 Wed Dec 23 14:30:00 2026 /Applications/Codex.app/Contents/MacOS/Codex',
  '  700   1 Wed Dec 23 14:30:00 2026 /Users/test/Library/Application Support/discord/app-1/Discord.app/Contents/MacOS/Discord',
].join('\n'));
const owner = findOwner(snapshot, 500, 'claude')!;
const now = owner.startedAt + 3 * STALE_AFTER_MS;
const marker: SessionMarker = {
  id: 'claude-one', owner, provider: 'claude', startedAt: owner.startedAt,
  heartbeat: owner.startedAt, state: 'thinking',
};

test('old hooks remain live through idle time or long turns while the owner process lives', () => {
  assert.equal(owner.pid, 400);
  assert.ok(markerIsLive(marker, now, undefined, snapshot));
  assert.equal(aggregate([marker], now, undefined, snapshot)?.state, 'thinking');
  assert.equal(aggregate([marker], now, undefined, snapshot)?.startedAt, owner.startedAt);
  const closed = new Map(snapshot);
  closed.delete(owner.pid);
  assert.equal(aggregate([marker], now, undefined, closed), null);
  closed.set(owner.pid, { ...snapshot.get(owner.pid)!, startedAt: now });
  assert.equal(aggregate([marker], now, undefined, closed), null);
  assert.equal(aggregate([{ ...marker, owner: undefined }], now), null);
});

test('opted-in desktop processes track app launch time without replacing real activity', () => {
  const desktop = desktopSessions(snapshot, now, 0);
  assert.ok(discordIsOpen(snapshot));
  assert.deepEqual(desktop.map((session) => session.provider), ['claude', 'codex']);
  const state = aggregate([marker], now, undefined, snapshot, desktop)!;
  assert.equal(state.sessionCount, 2);
  assert.equal(state.startedAt, desktop[0]!.startedAt);
  assert.equal(state.state, 'thinking');
  assert.equal(state.codexState, 'idle');
  const enabledNow = desktopSessions(snapshot, now, now);
  assert.ok(enabledNow.every((session) => session.startedAt === now));
  assert.deepEqual(desktopSessions(snapshot, now), []);
});

test('clock survives an overlapping provider closing and resets after all tools close', () => {
  const [, codex] = desktopSessions(snapshot, now, 0);
  const both = advanceClock(advanceClock(undefined, [marker]), [marker, codex!]);
  assert.equal(advanceClock(both, [codex!])?.startedAt, marker.startedAt);
  const finished = advanceClock(both, []);
  assert.equal(finished, undefined);
  assert.equal(advanceClock(finished, [codex!])?.startedAt, codex!.startedAt);
});

test('automatic presence requires Discord and at least one coding desktop app', () => {
  const desktop = desktopSessions(snapshot, now, now);
  assert.ok(desktopPresenceAllowed(snapshot, desktop));
  assert.ok(desktopPresenceAllowed(snapshot, desktop.slice(1)));
  assert.equal(desktopPresenceAllowed(snapshot, []), false);
  const closedDiscord = new Map(snapshot);
  closedDiscord.delete(700);
  assert.equal(desktopPresenceAllowed(closedDiscord, desktop), false);
});
