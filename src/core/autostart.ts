import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { claudeDir, entryPath } from './paths';

const LABEL = 'io.vibecoder.discord-presence';
const agentPath = () => join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
const domain = () => `gui/${process.getuid?.()}`;
const service = () => `${domain()}/${LABEL}`;

export function desktopTrackingSince(): number | undefined {
  if (process.platform !== 'darwin') return undefined;
  try {
    return statSync(agentPath()).birthtimeMs;
  } catch {
    return undefined;
  }
}

function launchctl(...args: string[]): void {
  execFileSync('/bin/launchctl', args, { timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] });
}

export function autostartLoaded(): boolean {
  if (process.platform !== 'darwin') return false;
  try {
    launchctl('print', service());
    return true;
  } catch {
    return false;
  }
}

function xml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function enableAutostart(): void {
  const path = agentPath();
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(process.execPath)}</string>
    <string>${xml(entryPath())}</string>
    <string>daemon</string>
    <string>--when-discord</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>CLAUDE_CONFIG_DIR</key><string>${xml(claudeDir())}</string>
    ${process.env.VDP_DISCORD_CLIENT_ID ? `<key>VDP_DISCORD_CLIENT_ID</key><string>${xml(process.env.VDP_DISCORD_CLIENT_ID)}</string>` : ''}
  </dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>15</integer>
</dict>
</plist>
`;
  const previous = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  const loaded = autostartLoaded();
  if (loaded && previous === plist) return;
  if (loaded) launchctl('bootout', service());
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, plist, { mode: 0o600 });
  renameSync(tmp, path);
  try {
    launchctl('bootstrap', domain(), path);
  } catch (error) {
    if (previous === undefined) rmSync(path, { force: true });
    else writeFileSync(path, previous, { mode: 0o600 });
    if (loaded && previous !== undefined) {
      try { launchctl('bootstrap', domain(), path); } catch { /* Keep the original error. */ }
    }
    throw error;
  }
}

export function wakeAutostart(): boolean {
  if (!autostartLoaded()) return false;
  launchctl('kickstart', service());
  return true;
}

export function disableAutostart(): void {
  if (process.platform !== 'darwin') return;
  if (autostartLoaded()) launchctl('bootout', service());
  rmSync(agentPath(), { force: true });
}
