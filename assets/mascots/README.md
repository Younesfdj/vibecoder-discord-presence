# Presence artwork

Clawd is drawn in code from the pose sheet supplied for this pull request.
The activity mapping was inspired by
[claude-desktop-pet](https://github.com/Harriszed/claude-desktop-pet).
Its SVG artwork is not bundled.

The Codex GIFs are cropped and composited from OpenAI's
[Codex v4 mascot atlas](https://persistent.oaistatic.com/codex/pets/v1/codex-spritesheet-v4.webp),
as referenced by the [Codex pet catalog](https://github.com/openai/codex/blob/c0b7c8fdf612027e34882661609362ea20bf42a6/codex-rs/tui/src/pets/catalog.rs).
Codex artwork © OpenAI. It identifies the Codex provider in this unofficial
integration. Vibecoder's source license does not grant rights to the original
mascot artwork.

To rebuild the GIFs, install Pillow, obtain the atlas from the link above, and
run `python3 scripts/render-mascots.py /path/to/codex-spritesheet-v4.webp`.
