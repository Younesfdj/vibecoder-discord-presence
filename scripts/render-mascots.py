"""Render the procedural mascot sprites. Requires Pillow."""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageDraw

DESTINATION = Path(__file__).resolve().parents[1] / "assets" / "mascots"

def fit(image, width, height, filter):
    ratio = min(width / image.width, height / image.height)
    return image.resize((round(image.width * ratio), round(image.height * ratio)), filter)

# Work at half scale, then use nearest-neighbor enlargement to keep square pixels.
ink = '#483646'
paper = '#fff0db'
accent = '#faac71'
states = ('idle', 'thinking', 'editing', 'reading', 'running', 'waiting', 'delegating', 'browsing')

def icon(draw, state, x, y, frame):
    if state == 'idle':
        return
    if state == 'thinking':
        for i in range(3):
            a = x + i * 9 - 11
            draw.rectangle((a, y, a + 4, y + 4), fill=accent if i == frame % 3 else ink)
    elif state == 'waiting':
        for a in (x - 6, x + 2):
            draw.rectangle((a, y - 4, a + 3, y + 6), fill=accent if frame % 3 == 1 else ink)
    elif state == 'browsing':
        draw.ellipse((x-7, y-6, x+7, y+8), outline=ink, width=2)
        draw.ellipse((x-3, y-6, x+3, y+8), outline=accent)
        draw.line((x-6, y+1, x+6, y+1), fill=ink)
    elif state == 'reading':
        draw.rectangle((x - 12, y - 6, x + 11, y + 7), fill=ink)
        draw.rectangle((x - 10, y - 4, x - 2, y + 5), fill=paper)
        draw.rectangle((x + 1, y - 4, x + 9, y + 5), fill=paper)
        for i, a in enumerate((x - 8, x + 3)):
            yy = y - 1 + frame % 3
            draw.rectangle((a, yy if i == frame % 2 else y, a + 4, (yy if i == frame % 2 else y) + 1), fill=accent)
    elif state in ('editing', 'running'):
        draw.rectangle((x - 13, y - 7, x + 12, y + 7), fill=ink)
        if state == 'running':
            draw.line([(x - 9,y - 3), (x - 5,y), (x - 9,y + 3)], fill=paper, width=2)
            draw.rectangle((x - 1, y + 2, x + 4 + frame % 3, y + 3), fill=accent)
        else:
            draw.rectangle((x - 9, y - 3, x + 3, y - 2), fill=paper)
            draw.rectangle((x - 9, y + 2, x - 2 + frame % 3 * 3, y + 3), fill=accent)
    else:
        for i in range(3):
            a = x - 11 + 8 * i
            b = y - 4 + (2 if i == frame % 3 else 0)
            draw.rectangle((a, b, a + 5, b + 8), fill=ink)
            draw.rectangle((a + 1, b + 1, a + 4, b + 2), fill=accent)

def clawd_frame(state, phase):
    # Each row is a hand-keyed pose. Move different parts of the silhouette
    # while at least one set of feet stays down. Coordinates are sprite pixels.
    # head top, gaze, left arm height, right arm height, front legs, rear legs.
    poses = {
        'idle': [(3,0,28,28,0,0), (2,0,27,27,0,0), (1,0,27,27,0,0),
                 (2,2,28,28,0,0), (3,2,28,28,0,0), (3,0,28,28,0,0)],
        'thinking': [(3,0,28,28,0,0), (2,2,28,27,0,0), (1,5,28,26,0,0),
                     (1,5,28,26,0,0), (2,3,28,27,0,0), (3,1,28,28,0,0)],
        'editing': [(3,0,32,30,0,0), (3,0,36,27,0,0), (3,1,29,35,0,0),
                    (3,1,27,37,0,0), (3,0,35,29,0,0), (3,0,33,29,0,0)],
        'reading': [(5,-5,29,29,0,0), (6,-3,30,29,0,0), (6,1,30,29,0,0),
                    (5,5,29,29,0,0), (5,5,29,29,0,0), (4,-4,28,29,0,0)],
        'browsing': [(3,-3,28,26,0,0), (3,0,28,23,0,0), (3,4,28,21,0,0),
                     (3,6,28,25,0,0), (3,1,28,27,0,0), (3,-2,28,28,0,0)],
        'running': [(3,2,27,32,0,6), (3,2,29,29,0,4), (3,2,32,26,0,0),
                    (3,2,32,26,6,0), (3,2,29,29,4,0), (3,2,27,32,0,0)],
        'waiting': [(3,0,28,28,0,0), (3,-1,28,28,0,0), (3,-1,28,28,0,5),
                    (3,-1,28,28,0,0), (3,0,28,28,0,3), (3,0,28,28,0,0)],
        'delegating': [(3,0,28,28,0,0), (3,3,28,21,0,0), (3,5,26,15,0,0),
                       (3,5,26,11,0,0), (3,3,27,15,0,0), (3,1,28,22,0,0)],
    }
    top, gaze, left, right, front, rear = poses[state][phase]
    art = Image.new('RGBA', (156, 104))
    d = ImageDraw.Draw(art)
    body = '#df785e'
    d.rectangle((23, top, 132, 72), fill=body)
    d.rectangle((1, left, 26, left + 21), fill=body)
    d.rectangle((129, right, 154, right + 21), fill=body)
    for x, lift in ((35, front), (59, rear), (95, front), (119, rear)):
        d.rectangle((x, 65, x+11, 101-lift), fill=body)
    blink = state in ('idle', 'waiting') and phase == 4
    for x in (36, 107):
        y = top + 11 + (3 if state == 'reading' else 0)
        d.rectangle((x+gaze, y+(7 if blink else 0), x+gaze+11,
                     y+(8 if blink else 10)), fill='#161312')
    return art

# Rows in the official Codex v4 atlas. Thinking and browsing add a local cue
# to the native waiting and review poses.
CODEX_TRACKS = {
    'idle': (0, 6),
    'thinking': (6, 6),
    'editing': (7, 6),
    'reading': (8, 6),
    'running': (1, 8),
    'browsing': (8, 6),
    'waiting': (6, 6),
    'delegating': (3, 4),
}

def codex_frame(atlas, state, phase):
    row, count = CODEX_TRACKS[state]
    col = phase * count // 6
    return atlas.crop((col * 192, row * 208 + 8, (col + 1) * 192, row * 208 + 200))

def codex_cue(draw, state, x, y, phase):
    if state == 'thinking':
        for index in range(3):
            left = x + index * 8 - 10
            draw.rectangle((left, y, left + 3, y + 3),
                           fill='#60b8f4' if index == phase % 3 else '#244c77')
    elif state == 'browsing':
        draw.ellipse((x-7, y-6, x+7, y+8), outline='#244c77', width=2)
        draw.ellipse((x-3, y-6, x+3, y+8), outline='#60b8f4')
        draw.line((x-6, y+1, x+6, y+1), fill='#244c77')

def render(atlas, claude_state=None, codex_state=None):
    pair = claude_state is not None and codex_state is not None
    frames = []
    for phase in range(6):
        canvas = Image.new('RGBA', (256,256))
        baseline = 168 if pair else 180
        if claude_state:
            x = 65 if pair else 128
            orange = fit(clawd_frame(claude_state, phase), 113 if pair else 171,
                         93 if pair else 115, Image.Resampling.NEAREST)
            canvas.alpha_composite(orange, (x-orange.width//2, baseline-orange.height))
            icon(ImageDraw.Draw(canvas), claude_state, x, baseline+15, phase)
        if codex_state:
            x = 192 if pair else 128
            blue = fit(codex_frame(atlas, codex_state, phase), 116 if pair else 169,
                       116 if pair else 169, Image.Resampling.LANCZOS)
            canvas.alpha_composite(blue, (x-blue.width//2,baseline-blue.height))
            codex_cue(ImageDraw.Draw(canvas), codex_state, x, baseline + 15, phase)
        frames.append(canvas.resize((512,512), Image.Resampling.NEAREST))
    if pair:
        name = f'duo-{claude_state}-{codex_state}'
    else:
        name = f'claude-{claude_state}' if claude_state else f'codex-{codex_state}'
    active = {claude_state, codex_state}
    if 'running' in active or 'editing' in active:
        timing = [160, 110, 120, 100, 120, 180]
    elif active <= {None, 'idle'}:
        timing = [920, 170, 200, 230, 110, 500]
    else:
        timing = [320, 140, 240, 210, 150, 330]
    frames[0].save(DESTINATION / f'{name}.gif', save_all=True, append_images=frames[1:],
                   duration=timing, loop=0, disposal=2, optimize=True)

if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('codex_atlas', type=Path, help='official codex-spritesheet-v4.webp')
    args = parser.parse_args()
    with Image.open(args.codex_atlas) as image:
        if image.size != (1536, 1872):
            parser.error('Expected the 1536×1872 Codex v4 atlas')
        atlas = image.convert('RGBA')
    for claude_state in states:
        render(atlas, claude_state=claude_state)
        for codex_state in states:
            render(atlas, claude_state=claude_state, codex_state=codex_state)
    for codex_state in states:
        render(atlas, codex_state=codex_state)
