"""Render the procedural mascot sprites. Requires Pillow."""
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

OUTLINE = '#18254e'
SHADOW = '#3452aa'
BLUE = '#537cef'
LIGHT = '#83a7ff'
SCREEN = '#121e47'
CYAN = '#8df4ff'

def codex_frame(state, phase):
    art = Image.new('RGBA', (92, 106))
    draw = ImageDraw.Draw(art)
    # Pixel geometry, rendered without fractional alpha at the perimeter.
    head = [0, 0, -1, -1, 0, 0][phase] if state in ('idle', 'thinking') else 0
    step = (0, 6, 8, 0, -6, -8)[phase] if state == 'running' else 0
    for x, offset in ((29, min(0, step)), (49, min(0, -step))):
        draw.rounded_rectangle((x, 76 + offset, x + 15, 94 + offset), radius=5,
                               fill=SHADOW, outline=OUTLINE, width=2)
    draw.rounded_rectangle((22, 52, 69, 85), radius=13, fill=BLUE, outline=OUTLINE, width=2)
    arm = (0, 3, 7, 4, 0, 3)[phase] if state in ('editing', 'delegating') else 0
    draw.rounded_rectangle((14, 57 + arm, 30, 72 + arm), radius=7, fill=BLUE, outline=OUTLINE, width=2)
    draw.rounded_rectangle((62, 56 - arm, 78, 72 - arm), radius=7, fill=BLUE, outline=OUTLINE, width=2)
    # The cloud-shaped hood uses solid, aligned pixels with a dark outline.
    hood = [(5, 35), (8, 24), (15, 18), (19, 10), (28, 5), (39, 6), (46, 2),
            (57, 3), (63, 8), (72, 10), (79, 18), (85, 27), (86, 44), (81, 53),
            (75, 56), (72, 62), (62, 68), (29, 68), (17, 63), (11, 55), (6, 49)]
    draw.polygon([(x, y + head) for x, y in hood], fill=BLUE, outline=OUTLINE, width=2)
    draw.line([(12, 27+head), (19, 20+head), (23, 13+head), (30, 9+head),
               (39, 10+head), (46, 6+head), (55, 7+head)], fill=LIGHT, width=2)
    draw.rounded_rectangle((16, 24 + head, 75, 58 + head), radius=12,
                           fill=SCREEN, outline=OUTLINE, width=2)
    y = 38 + head
    shift = (-4, -2, 1, 4, 4, 0)[phase] if state in ('reading', 'browsing') else 0
    if state == 'idle':
        draw.line([(29, y-4), (34, y), (29, y+4)], fill=CYAN, width=2)
        if phase != 4:
            draw.line((47, y+4, 55, y+4), fill=CYAN, width=2)
    elif state == 'thinking':
        for i in range(3):
            x = 33 + 11*i
            draw.rectangle((x, y-2, x+3, y+1), fill=CYAN if i == phase % 3 else SHADOW)
    elif state == 'waiting':
        for x in (40, 48):
            draw.rectangle((x, y-4, x+3, y+6), fill=CYAN if phase != 4 else SHADOW)
    elif state == 'running':
        for x in (28, 42, 56):
            draw.line([(x, y-4), (x+5, y), (x, y+4)], fill=CYAN if (x+phase*14)%42 != 0 else LIGHT, width=2)
        draw.line((2, 76-step//2, 12, 76-step//2), fill=LIGHT, width=2)
    else:
        for x in (32, 56):
            draw.rounded_rectangle((x+shift, y-4, x+shift+3, y+5), radius=1, fill=CYAN)
    if state == 'editing':
        draw.polygon([(22,78), (61,73), (69,88), (32,95)], fill=OUTLINE)
        draw.line((31,83, 56,79), fill=CYAN, width=2)
        draw.line((34,87, 48+2*(phase%3), 85), fill=LIGHT, width=2)
    elif state == 'reading':
        draw.polygon([(23,77), (45,81), (65,76), (66,90), (45,96), (23,90)], fill=OUTLINE)
        draw.polygon([(25,79), (44,83), (44,93), (25,88)], fill=LIGHT)
        draw.polygon([(46,83), (63,78), (64,88), (46,93)], fill='#d1eaff')
        draw.line((30+phase%3,84, 41,87), fill=SHADOW, width=1)
    elif state == 'browsing':
        draw.ellipse((37,69,57,90), fill=SCREEN, outline=LIGHT, width=2)
        draw.ellipse((43,70,51,89), outline=CYAN, width=1)
        draw.line((39,76+phase%4,55,76+phase%4), fill=CYAN)
    elif state == 'delegating':
        for i in range(3):
            x, y = 28 + 16*i, 79 - (4 if i == phase%3 else 0)
            draw.rounded_rectangle((x,y,x+10,y+12), radius=2, fill=SCREEN, outline=LIGHT, width=1)
    return art

def render(claude_state=None, codex_state=None):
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
            blue = fit(codex_frame(codex_state, phase), 110 if pair else 150,
                       103 if pair else 150, Image.Resampling.NEAREST)
            canvas.alpha_composite(blue, (x-blue.width//2,baseline-blue.height))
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
    for claude_state in states:
        render(claude_state=claude_state)
        for codex_state in states:
            render(claude_state=claude_state, codex_state=codex_state)
    for codex_state in states:
        render(codex_state=codex_state)
