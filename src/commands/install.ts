/**
 * `vdp install`
 *
 * Writes a default config (if absent), ensures our working dirs exist, backs up
 * the current ~/.claude/settings.json, then merges our hook entries in
 * non-destructively. Hook commands use the resolved absolute path to this
 * bundle, so they never pay npx resolution cost on every Claude Code event.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { codexHooksPath, configPath, entryPath, presenceDir, sessionsDir } from '../core/paths';
import { DEFAULT_CONFIG } from '../core/config';
import {
  CODEX_HOOK_EVENTS,
  HOOK_EVENTS,
  backupSettings,
  mergeHooks,
  readSettings,
  writeSettings,
} from '../core/settings';
import { ui } from '../ui';

export async function install([target = 'claude']: string[] = []): Promise<void> {
  if (target !== 'claude' && target !== 'codex' && target !== 'both') {
    throw new Error('Usage: vdp install [claude|codex|both]');
  }
  await mkdir(sessionsDir(), { recursive: true });

  // Default config — only if the user doesn't already have one.
  if (!existsSync(configPath())) {
    await mkdir(presenceDir(), { recursive: true });
    await writeFile(configPath(), `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`);
  }

  if (target !== 'codex') {
    const existing = await readSettings();
    const backup = await backupSettings(existing);
    await writeSettings(mergeHooks(existing, entryPath()));
    console.log(`${ui.check} Claude Code hooks installed (${HOOK_EVENTS.length})`);
    if (backup) console.log(`  Backup: ${backup}`);
  }
  if (target !== 'claude') {
    const path = codexHooksPath();
    const existing = await readSettings(path);
    const backup = await backupSettings(existing, path);
    await writeSettings(mergeHooks(existing, entryPath(), CODEX_HOOK_EVENTS, 'codex-hook'), path);
    console.log(`${ui.check} Codex hooks installed (${CODEX_HOOK_EVENTS.length})`);
    if (backup) console.log(`  Backup: ${backup}`);
    console.log('In a new Codex session, open /hooks and review the VDP hooks.');
  }
  console.log(`  Config: ${configPath()}`);
}
