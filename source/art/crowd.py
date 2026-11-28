"""Spectator sprites for each stage: 24x40 cells, feet at (12, 39).
Row 0 = watching, row 1 = cheering (arms up, mouth open)."""
import random, sys, json
from PIL import Image
from px3 import Sprite, to_image, MATS, PALETTE
import stages  # registers extra materials

W, H = 24, 40

def person(o, cheer):
    sp = Sprite(W, H)
    cx = 12
    kid = o['kid']
    hy = 17 if kid else 14
    by = 28 if kid else 26
    lift = -2 if cheer else 0
    hy += lift; by += lift
    # legs
    L = sp.layer()
    leg = o['legs']
    for dx in (-2.5, 2.5):
        L.capsule([(cx + dx, by + 4), (cx + dx, 37)], 1.7, leg)
    L.ellipse(cx - 3, 38, 2.6, 1.6, o['shoe']); L.ellipse(cx + 3, 38, 2.6, 1.6, o['shoe'])
    L.outline()
    # arms behind/in front
    A = sp.layer()
    sh = (6 if kid else 7)
    if cheer:
        A.capsule([(cx - sh + 1, by - 3), (cx - sh - 2, by - 10), (cx - sh - 1, hy - 7)], 1.6, o['shirt'])
        A.capsule([(cx + sh - 1, by - 3), (cx + sh + 2, by - 10), (cx + sh + 1, hy - 7)], 1.6, o['shirt'])
        A.ellipse(cx - sh - 1, hy - 8, 1.8, 1.8, o['skin']); A.ellipse(cx + sh + 1, hy - 8, 1.8, 1.8, o['skin'])
    A.outline()
    B = sp.layer()
    B.ellipse(cx, by, sh, 6 if kid else 7, o['shirt'])
    if o.get('stripe'):
        for y in range(int(by - 5), int(by + 6), 3):
            for x in range(cx - sh, cx + sh + 1):
                if B.get(x, y) == o['shirt'] or (B.get(x, y) or '').startswith(o['shirt']):
                    B.px(x, y, o['stripe'])
    B.outline()
    if not cheer:
        Ar = sp.layer()
        Ar.capsule([(cx - sh + 1, by - 3), (cx - sh, by + 4)], 1.5, o['shirt'])
        Ar.capsule([(cx + sh - 1, by - 3), (cx + sh, by + 4)], 1.5, o['shirt'])
        Ar.ellipse(cx - sh, by + 5.5, 1.7, 1.7, o['skin']); Ar.ellipse(cx + sh, by + 5.5, 1.7, 1.7, o['skin'])
        if o.get('prop') == 'icecream':
            Ar.poly([(cx + sh - 2, by + 3), (cx + sh + 2, by + 3), (cx + sh, by + 8)], 'yellow')
            Ar.ellipse(cx + sh, by + 2, 2.2, 2, 'pink')
        Ar.outline()
    Hd = sp.layer()
    r = 6.2 if kid else 5.8
    Hd.ellipse(cx, hy, r, r, o['skin'])
    hair = o['hair']
    st = o['style']
    if st in ('short', 'bun', 'bow'):
        Hd.ellipse(cx, hy - 3, r, 3.4, hair)
        if st == 'bun': Hd.ellipse(cx, hy - r - 1.5, 2.6, 2.4, hair)
        if st == 'bow': Hd.ellipse(cx - 4, hy - 5, 2.4, 1.6, 'pink'); Hd.ellipse(cx - 1, hy - 5, 2.4, 1.6, 'pink')
    elif st == 'cap':
        Hd.ellipse(cx, hy - 3.5, r, 3.2, o['hat']); Hd.rect(cx, hy - 3, cx + r + 3, hy - 2, o['hat'])
    elif st == 'beanie':
        Hd.ellipse(cx, hy - 3, r + 0.5, 4, o['hat']); Hd.rect(cx - r, hy - 1, cx + r, hy, o['hat'])
    elif st == 'sunhat':
        Hd.ellipse(cx, hy - 4, r - 1, 3, o['hat']); Hd.ellipse(cx, hy - 3, r + 4, 1.4, o['hat'])
    elif st == 'afro':
        Hd.ellipse(cx, hy - 4.5, r + 1.5, r - 2, hair)
    Hd.outline()
    F = sp.layer()
    ey = hy + 1.5
    if o.get('shades'):
        F.rect(cx - 4, ey - 1, cx - 1, ey, 'black'); F.rect(cx + 1, ey - 1, cx + 4, ey, 'black'); F.rect(cx - 1, ey - 1, cx + 1, ey - 1, 'black')
    else:
        F.rect(cx - 3, ey - 1, cx - 3, ey, 'ink'); F.rect(cx + 2, ey - 1, cx + 2, ey, 'ink')
        if o.get('glasses'):
            F.arc(cx - 3, ey - 0.5, 2, 2, 0, 6.29, 'grey_d'); F.arc(cx + 2, ey - 0.5, 2, 2, 0, 6.29, 'grey_d')
    if cheer:
        F.rect(cx - 1, ey + 2.5, cx + 1, ey + 3.5, 'ink'); F.px(cx, ey + 3.5, 'red')
    else:
        F.rect(cx - 1, ey + 2.5, cx + 1, ey + 2.5, 'ink')
    F.px(cx - 4, ey + 1.5, 'pink'); F.px(cx + 4, ey + 1.5, 'pink')
    return sp

SKINS = ['skin', 'skin2', 'skin', 'fur']
def variants(stage, n, seed):
    R = random.Random(seed)
    out = []
    for i in range(n):
        o = dict(skin=R.choice(['skin', 'skin2', 'skin', 'skin2']), hair=R.choice(['hair', 'black', 'yellow', 'orange', 'grey']),
                 shirt=R.choice(['red', 'blue', 'green', 'yellow', 'purple', 'sky', 'pink', 'orange']), legs=R.choice(['blue', 'black', 'grey', 'blue_d' if False else 'blue']),
                 shoe=R.choice(['white', 'red', 'black']), kid=False, style=R.choice(['short', 'short', 'bun', 'afro', 'cap', 'beanie']), hat=R.choice(['red', 'blue', 'green', 'yellow']))
        if stage == 'playground':
            o['kid'] = i % 5 != 0
            o['style'] = R.choice(['short', 'bow', 'cap', 'afro', 'short', 'bun'])
            if not o['kid']: o['glasses'] = True; o['style'] = 'bun'; o['hair'] = 'grey'; o['shirt'] = 'purple'
        elif stage == 'rooftop':
            o['style'] = R.choice(['short', 'beanie', 'cap', 'afro', 'bun'])
            if R.random() < 0.3: o['stripe'] = 'white'
        else:
            o['style'] = R.choice(['sunhat', 'sunhat', 'cap', 'short', 'afro'])
            o['hat'] = R.choice(['yellow', 'white', 'pink', 'sky'])
            o['shades'] = R.random() < 0.5
            if R.random() < 0.5: o['stripe'] = R.choice(['white', 'red', 'blue'])
            if R.random() < 0.4: o['prop'] = 'icecream'
            o['kid'] = R.random() < 0.3
        if o['hair'] == 'grey' and o['kid']: o['hair'] = 'hair'
        out.append(o)
    return out

if __name__ == '__main__':
    out = sys.argv[1]
    for i, st in enumerate(['playground', 'rooftop', 'pier']):
        vs = variants(st, 10, 40 + i)
        im = Image.new('RGBA', (W * len(vs), H * 2), (0, 0, 0, 0))
        for k, o in enumerate(vs):
            for row, ch in enumerate((False, True)):
                im.alpha_composite(to_image(person(o, ch).flatten()), (k * W, row * H))
        im.save(f'{out}/crowd-{st}.png')
    print('ok')
