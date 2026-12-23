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
| Codex       | 🔜 planned   |
| OpenCode    | 🔜 planned   |

> Built on a provider model — adding a tool only changes how events are read, not
> the rest. PRs welcome.

## Install

Use [Node.js 24](https://nodejs.org/) for the recommended setup. The supported
Node.js versions are listed in [`package.json`](package.json).

```sh
npm i -g vibecoder-discord-presence
```

## Setup

```sh
vdp install
```

Start a new Claude Code session with the Discord **desktop** app running. Run
`vdp status` while the session is open to check the hooks and Discord connection.

### macOS install permissions

If `npm i -g` fails with `EACCES` under `/usr/local`, install into your own home
directory and run the executable from there.

```sh
npm i -g --prefix "$HOME/.local" vibecoder-discord-presence
"$HOME/.local/bin/vdp" install
```

Use `"$HOME/.local/bin/vdp" status` to check setup, or add `$HOME/.local/bin` to
your shell's `PATH` to use the shorter `vdp` command.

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

Pick a theme or build your own — every line, image, and button — with a live
preview as you go.

## Commands

| Command                    | What it does                                   |
| -------------------------- | ---------------------------------------------- |
| `vdp install`              | Set it up                                      |
| `vdp config`               | Customize the card                             |
| `vdp status`               | See what's running                             |
| `vdp stop` / `vdp restart` | Control the background process                 |
| `vdp uninstall [--purge]`  | Remove it (`--purge` also deletes your config) |

## Privacy

The default `minimal` theme shares nothing about your work — no project names,
paths, or filenames. Anything more is opt-in, and there's no telemetry.

## How it works

A small hook fires on each event and writes a marker file. A lightweight
background process reads it, updates Discord, and exits once you're idle — no
always-on daemon, no manual start/stop.

## License

[MIT](LICENSE) © [younesfdj](https://github.com/younesfdj)
