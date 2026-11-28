"""Game assets: sprite sheets without the ball (the game draws it at each
frame's ball anchor), portraits, ball sprite. Writes to out dir."""
import json, os, sys
from PIL import Image
from px3 import to_image, Sprite
from chars3 import CAST, ball
from px3 import Layer

def bigball(sp, c):
    L = sp.layer()
    L.ellipse(c[0], c[1], 8.6, 8.6, 'ball')
    L.arc(c[0], c[1], 8.6, 3.4, 0, 6.2832, 'ball_d')
    L.line(c[0], c[1] - 8.6, c[0], c[1] + 8.6, 'ball_d')
    L.arc(c[0] - 13, c[1], 10, 10, -0.75, 0.75, 'ball_d'); L.arc(c[0] + 13, c[1], 10, 10, 2.39, 3.89, 'ball_d')
    L.rect(c[0] - 5, c[1] - 6, c[0] - 4, c[1] - 5, 'ball_l'); L.px(c[0] - 6, c[1] - 3, 'ball_l'); L.px(c[0] - 2, c[1] - 7, 'ball_l')
    L.outline()

from anim3 import ANIMS
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
cols = max(len(f) for _, f in ANIMS)
meta = {'cell': [64, 80], 'feet': [32, 76], 'cols': cols, 'anims': {}}
for r, (an, frames) in enumerate(ANIMS):
    anchors = []
    for P in frames:
        a = P.get('_front') or P.get('ball')
        anchors.append([round(a[0] - 32, 1), round(76 - a[1], 1)] if a else None)
    meta['anims'][an] = {'row': r, 'frames': len(frames), 'lift': [P.get('_lift', 0) for P in frames], 'ball': anchors}
HEADY = {'Pip': 25, 'Bramble': 25, 'Moss': 25, 'Juno': 30, 'Rafi': 30, 'Tess': 30, 'Fen': 25, 'Ziggy': 30}
import chars3
FACES = {'celebrate': 'happy', 'taunt': 'happy', 'fall': 'dizzy', 'dunk': 'fierce', 'special': 'fierce', 'shove': 'fierce', 'block': 'fierce', 'steal': 'fierce'}
for name, fn in CAST:
    im = Image.new('RGBA', (64 * cols, 80 * len(ANIMS)), (0, 0, 0, 0))
    for r, (an, frames) in enumerate(ANIMS):
        for c, P in enumerate(frames):
            Q = dict(P); Q['ball'] = None
            chars3.FACE = FACES.get(an)
            if an == 'fall' and c == 3:
                chars3.FACE = None
            im.alpha_composite(to_image(fn(Q).flatten()), (c * 64, r * 80))
    chars3.FACE = 'fierce'
    big = to_image(fn('stand').flatten())
    chars3.FACE = None
    hy0 = HEADY[name] + (3 if name == 'Pip' else 0)
    big.crop((4, max(0, hy0 - 26), 60, hy0 + 20)).save(f'{out}/{name.lower()}-super.png')
    im.save(f'{out}/{name.lower()}.png')
    hy = HEADY[name] + (3 if name == 'Pip' else 0)
    im.crop((12, hy - 18, 52, hy + 16)).save(f'{out}/{name.lower()}-face.png')
sp = Sprite(22, 22); bigball(sp, (11, 11))
to_image(sp.flatten()).save(f'{out}/ball.png')
json.dump(meta, open(f'{out}/sheets.json', 'w'))
print('ok')
