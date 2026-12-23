<div align="center">
  <img src="assets/logo.jpg" alt="" width="160" height="160" align="middle" />
  <h1>
    Vibecoder Discord Presence
  </h1>
  <p><strong>Your AI coding sessions, live on Discord.</strong></p>

<img src="assets/demo.gif" alt="demo" width="480" />

</div>

A live Discord status for your AI coding sessions — thinking, editing, running
tests, as it happens. Theme it however you like (or build your own from scratch),
and it stays private unless you choose to share more.

## Supported tools

| Tool        | Status       |
| ----------- | ------------ |
| Claude Code | ✅ supported |
| Gemini CLI  | 🔜 planned   |
| Codex       | ✅ supported |
| OpenCode    | 🔜 planned   |

> Built on a provider model — adding a tool only changes how events are read, not
> the rest. PRs welcome.

## Install

```sh
npm i -g vibecoder-discord-presence
```

## Setup

```sh
vdp install both
```

Use `vdp install claude` or `vdp install codex` to set up a single tool.
For Codex, start a new session and use `/hooks` to review and trust the VDP
hooks. Start a new Claude Code session to pick up changes to its hooks.
Keep Discord Desktop running and use `vdp status` to check both providers.

When both tools have active sessions, VDP shows **Claude Code + Codex** on a
single card with both mascots side by side in the large image. Each mascot follows its own latest activity. The artwork distinguishes
idle, thinking, editing, reading or searching files, running commands, browsing,
waiting for permission, and delegating when the matching hook event is available.
The shared Discord application's profile title
is controlled by its owner. The combined label appears in the member list and
card's details. Session activity comes from lifecycle hooks. On macOS, the timer
follows the app or CLI process through idle periods and long turns and keeps its
start time while at least one overlapping tool is still open. If the process
cannot be identified, the last hook event still has a 20-minute timeout.

### Start automatically with Discord on macOS

Run `vdp autostart enable` once. A per-user LaunchAgent checks for Discord
Desktop every 15 seconds after login. It runs presence while Discord Desktop
and either Claude Desktop or the Codex desktop app are open. This includes
ChatGPT Desktop builds registered as the Codex app. Quit Discord or both
coding apps to stop presence. If you reopen Discord while a coding app stayed
open, the timer resumes from the same start time. Hook events control the
mascot's activity without sending model prompts.

Use `vdp autostart status` to check the agent and `vdp autostart disable` to turn
it off. The LaunchAgent is installed under your account. It leaves all app
bundles intact and uses Discord's existing Rich Presence connection.

> Needs Node.js 24 (recommended) and Discord Desktop.

## Themes

Seven built-ins, from privacy-safe to maximum vibes.

<p align="center">
  <img src="assets/profile.png" alt="Discord rich presence" width="320"/>
</p>

| Theme       | Vibe                                                  |
| ----------- | ----------------------------------------------------- |
| `minimal`   | Privacy-safe — nothing about your work (default)       |
| `developer` | Project, branch, file, model                          |
| `focus`     | Deep-work timer                                        |
| `playful`   | Vibey and casual                                       |
| `chaos`     | 🚀 Every stat, all the emojis, peak vibes              |
| `terminal`  | `>` Retro hacker prompt — privacy-safe, never leaks your project |
| `shipper`   | 🚢 Momentum & ship-it energy                           |

## Customize

```sh
vdp config
```

Choose a preset, toggle the timer or animated mascots, or build your own — every line, image, and button — with a live
preview as you go.

## Commands

| Command                    | What it does                                   |
| -------------------------- | ---------------------------------------------- |
| `vdp install [claude\|codex\|both]` | Install provider hooks (defaults to Claude Code) |
| `vdp config`               | Customize the card                             |
| `vdp status`               | See what's running                             |
| `vdp stop` / `vdp restart` | Control the background process                 |
| `vdp uninstall [--purge]`  | Remove it (`--purge` also deletes your config) |

The mascots are served from the project’s public GitHub repository. Discord fetches the images. Set `mascotUrls.claude` and `mascotUrls.codex` in VDP’s config for custom HTTPS image URLs on single-tool cards. The joint card uses the bundled activity artwork.

## Privacy

The default `minimal` theme shares nothing about your work — no project names,
paths, or filenames. Anything more is opt-in, and there's no telemetry.

## How it works

A small hook fires on each event and writes a marker file. A lightweight
background process reads it, updates Discord, and exits when tracked sessions
end. The optional macOS agent can start the process when Discord opens.

## License

[MIT](LICENSE) © [younesfdj](https://github.com/younesfdj)
