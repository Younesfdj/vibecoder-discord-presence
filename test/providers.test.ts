import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeHooks, CODEX_HOOK_EVENTS, stripOurHooks } from '../src/core/settings';
import { aggregate, STALE_AFTER_MS } from '../src/core/state';
import { renderActivity } from '../src/core/presence';
import type { SessionMarker } from '../src/types';

test('legacy Claude markers and Codex share a card until either session ends or expires', () => {
  const now = 10_000_000;
  const claude: SessionMarker = { id: 'a', startedAt: now - 100, heartbeat: now - 1, state: 'editing' };
  const codex: SessionMarker = { id: 'codex-a', provider: 'codex', startedAt: now, heartbeat: now };
  const config = { theme: 'minimal' } as const;
  const both = renderActivity(config, aggregate([claude, codex], now)!, now);
  assert.equal(both.details, 'Claude Code + Codex');
  assert.match(both.largeImageKey!, /duo-editing\.gif$/);
  assert.equal(both.largeImageText, 'Claude Code + Codex');
  assert.equal(both.smallImageKey, undefined);
  const next = renderActivity(config, aggregate([{ ...claude, state: 'waiting' }, codex], now)!, now);
  assert.match(next.largeImageKey!, /duo-waiting\.gif$/);
  const claudeOnly = renderActivity(config, aggregate([claude], now)!, now);
  assert.match(claudeOnly.largeImageKey!, /claude-editing\.gif$/);
  assert.equal(both.statusDisplayType, 2);
  const codexOnly = renderActivity(config, aggregate([codex], now)!, now);
  assert.equal(codexOnly.details, 'Codex');
  assert.equal(codexOnly.state, undefined);
  assert.match(codexOnly.largeImageKey!, /codex\.gif$/);
  assert.equal(aggregate([claude, codex], now + STALE_AFTER_MS + 1), null);
});

test('Codex hook install is idempotent and leaves unrelated hooks intact', () => {
  const existing = { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo other' }] }] } };
  const install = (settings: typeof existing) =>
    mergeHooks(settings, '/path with spaces/vdp.js', CODEX_HOOK_EVENTS, 'codex-hook');
  const installed = install(existing);
  assert.deepEqual(install(installed as typeof existing), installed);
  assert.deepEqual(stripOurHooks(installed).cleaned, existing);
  assert.match(installed.hooks!.SessionStart![1]!.hooks![0]!.command!, /codex-hook session-start$/);
  assert.equal(installed.hooks!.SessionStart![1]!.matcher, undefined);
});
