"""Chalk Court court, 16-bit cartoon pass: bold ink lines, bright colours.
Full court 1100x360; game view 512x288."""
import math, random, sys
from PIL import Image, ImageDraw
import px3
from px3 import Layer, to_image, MATS, PALETTE
from chars3 import CAST

# court-only colours
for m, t in {
    'tarmac': ('#b4b0cc', '#9e99b8', '#86819f'),
    'brick':  ('#ff9a72', '#e8704e', '#b84c3a'),
    'leaf':   ('#8ef070', '#3cc35a', '#1f8a48'),
    'bark':   ('#c08458', '#8c5434', '#5c3220'),
    'wood':   ('#ffc078', '#f09a48', '#c06a2c'),
}.items():
    MATS[m] = t
    for suf, c in zip(('_l', '', '_d'), t):
        PALETTE[m + suf] = c

CW, H = 1100, 360
rnd = random.Random(5)


def chalk(L, x, y, c='white'):
    if rnd.random() < 0.05:
        return
    L.px(x, y, c if rnd.random() > 0.18 else c + '_d')


def cline(L, x0, y0, x1, y1, c='white', w=2):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for i in range(n):
        t = i / max(1, n - 1)
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        for k in range(w):
            chalk(L, x + (k if abs(y1 - y0) > abs(x1 - x0) else 0), y + (k if abs(x1 - x0) >= abs(y1 - y0) else 0), c)


def carc(L, cx, cy, rx, ry, a0, a1, c='white', clip=None, w=2):
    steps = int(max(rx, ry) * abs(a1 - a0) * 2) + 8
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        for k in range(w):
            x, y = cx + (rx + k * 0.9) * math.cos(a), cy + (ry + k * 0.9) * math.sin(a)
            if clip and not clip(x, y):
                continue
            chalk(L, x, y, c)


def court():
    base = Layer(CW, H)
    base.rect(0, 0, CW - 1, H - 1, 'tarmac')
    for _ in range(int(CW * H * 0.05)):                         # speckle
        base.px(rnd.randrange(CW), rnd.randrange(70, H), rnd.choice(['tarmac_l', 'tarmac_d', 'tarmac_d']))
    # school wall
    base.rect(0, 0, CW - 1, 64, 'brick')
    for y in range(0, 64, 7):
        base.rect(0, y, CW - 1, y, 'brick_d')
        off = 0 if (y // 7) % 2 == 0 else 8
        for x in range(off, CW, 16):
            base.rect(x, y, x, y + 6, 'brick_d')
            base.rect(x + 2, y + 2, x + 5, y + 2, 'brick_l') if rnd.random() < 0.3 else None
    base.rect(0, 64, CW - 1, 66, 'ink')
    layers = [base]
    W = Layer(CW, H)                                             # windows with ink frames
    for wx in range(60, CW, 230):
        W.rect(wx, 6, wx + 64, 46, 'white')
        for px_ in (wx + 4, wx + 34):
            W.rect(px_, 10, px_ + 26, 42, 'sky_l')
            for k in range(8):
                W.px(px_ + 5 + k, 14 + k * 2, 'white'); W.px(px_ + 6 + k, 14 + k * 2, 'white')
            W.rect(px_, 38, px_ + 26, 42, 'sky')
        W.rect(wx - 2, 46, wx + 66, 49, 'grey')
    W.outline()
    layers.append(W)
    T = Layer(CW, H)                                             # trees: trunk + round cartoon crowns
    for tx in (240, 700, 1010):
        T.capsule([(tx, 70), (tx, 34)], 4, 'bark', 3.5)
    T.outline()
    layers.append(T)
    T2 = Layer(CW, H)
    for tx in (240, 700, 1010):
        for (dx, dy, r) in [(-15, 24, 13), (15, 22, 13), (0, 12, 16), (-8, 30, 11), (9, 32, 11)]:
            T2.ellipse(tx + dx, dy, r, r * 0.88, 'leaf')
    T2.outline()
    for tx in (240, 700, 1010):                                  # leaf clumps
        for _ in range(16):
            x, y = tx + rnd.randrange(-24, 25), rnd.randrange(4, 38)
            if T2.get(x, y) == 'leaf':
                T2.px(x, y, 'leaf_d'); T2.px(x + 1, y, 'leaf_d'); T2.px(x, y - 1, 'leaf_l')
    layers.append(T2)
    Hg = Layer(CW, H)                                            # hedge of round bushes with ink lines
    for x in range(-12, CW + 12, 15):
        Hg.ellipse(x, 72 + (x * 7 % 4), 10, 9, 'leaf')
    Hg.rect(0, 74, CW - 1, 84, 'leaf')
    Hg.outline()
    for _ in range(500):
        x, y = rnd.randrange(CW), rnd.randrange(64, 84)
        if Hg.get(x, y) == 'leaf':
            Hg.px(x, y, 'leaf_d')
    for x in range(-12, CW + 12, 15):                            # bush highlights
        Hg.px(x - 4, 67, 'leaf_l'); Hg.px(x - 3, 66, 'leaf_l'); Hg.px(x - 5, 68, 'leaf_l')
    layers.append(Hg)
    B = Layer(CW, H)                                             # bench with a backpack and a bottle
    bx = 470
    B.rect(bx, 88, bx + 66, 92, 'wood'); B.rect(bx, 88, bx + 66, 88, 'wood_l'); B.rect(bx, 92, bx + 66, 92, 'wood_d')
    B.rect(bx, 96, bx + 66, 99, 'wood'); B.rect(bx, 99, bx + 66, 99, 'wood_d')
    for lx in (bx + 5, bx + 59):
        B.rect(lx, 100, lx + 2, 107, 'grey_d')
    B.outline()
    layers.append(B)
    B2 = Layer(CW, H)
    B2.ellipse(bx + 18, 89, 8, 7, 'blue'); B2.rect(bx + 14, 90, bx + 22, 93, 'blue_l'); B2.outline()
    B2.capsule([(bx + 48, 96), (bx + 48, 85)], 2.6, 'green'); B2.outline()
    layers.append(B2)
    # court lines
    C = Layer(CW, H)
    x0, y0, x1, y1 = 30, 112, 1070, 350
    for a, b in (((x0, y0), (x1, y0)), ((x0, y1 - 1), (x1, y1 - 1)), ((x0, y0), (x0, y1)), ((x1 - 1, y0), (x1 - 1, y1))):
        cline(C, a[0], a[1], b[0], b[1])
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    cline(C, cx, y0, cx, y1)
    carc(C, cx, cy, 48, 33, 0, math.pi * 2)
    carc(C, cx, cy, 15, 11, 0, math.pi * 2, 'yellow')               # smiling chalk sun
    for k in range(12):
        a = k * math.pi / 6
        cline(C, cx + 19 * math.cos(a), cy + 14 * math.sin(a), cx + 26 * math.cos(a), cy + 19 * math.sin(a), 'yellow', 1)
    for ex in (-5, 5):
        C.rect(cx + ex, cy - 4, cx + ex + 1, cy - 2, 'yellow')
    carc(C, cx, cy + 1, 6, 4, 0.35, math.pi - 0.35, 'yellow', w=1)
    for side in (-1, 1):
        ex = x1 if side > 0 else x0
        hx = ex - side * 28
        kx = ex - side * 98
        for yy in (cy - 40, cy + 40):
            cline(C, ex, yy, kx, yy, 'red')
        cline(C, kx, cy - 40, kx, cy + 40, 'red')
        a0, a1 = (math.pi / 2, math.pi * 1.5) if side > 0 else (-math.pi / 2, math.pi / 2)
        carc(C, kx, cy, 30, 40, a0, a1, 'red')
        clip = (lambda x, y, ex=ex, s=side: (x - ex) * s <= 0 and y0 + 2 < y < y1 - 2)
        carc(C, hx, cy, 195, 122, a0, a1, 'white', clip)
    # chalk doodles
    for (sx, sy, col) in [(860, 101, 'purple'), (120, 100, 'yellow')]:
        for k in range(5):
            a0 = -math.pi / 2 + k * 4 * math.pi / 5
            a1 = -math.pi / 2 + (k + 1) * 4 * math.pi / 5
            cline(C, sx + 9 * math.cos(a0), sy + 7 * math.sin(a0), sx + 9 * math.cos(a1), sy + 7 * math.sin(a1), col, 1)
    hx_, hy_ = 700, 100
    carc(C, hx_ - 4, hy_, 4, 4, math.pi, math.pi * 2, 'pink', w=1); carc(C, hx_ + 4, hy_, 4, 4, math.pi, math.pi * 2, 'pink', w=1)
    cline(C, hx_ - 8, hy_ + 1, hx_, hy_ + 8, 'pink', 1); cline(C, hx_ + 8, hy_ + 1, hx_, hy_ + 8, 'pink', 1)
    for i in range(6):                                           # hopscotch in the bottom margin
        bx_ = 620 + i * 15
        cline(C, bx_, 352, bx_ + 13, 352, 'sky', 1); cline(C, bx_, 359, bx_ + 13, 359, 'sky', 1)
        cline(C, bx_, 352, bx_, 359, 'sky', 1)
    layers.append(C)
    out = Layer(CW, H)
    for L in layers:
        for y in range(H):
            row, src = out.g[y], L.g[y]
            for x in range(CW):
                if src[x] is not None:
                    row[x] = src[x]
    return out, (x0, y0, x1, y1, cy)


def hoop():
    """Returns (back, front) layers for a hoop at the right end, 64x128."""
    Bk = Layer(64, 128)
    Bk.ellipse(44, 119, 8, 3, 'tarmac_d', flat=True)
    Bk.capsule([(44, 30), (44, 117)], 3, 'grey')
    Bk.capsule([(44, 88), (44, 114)], 4.5, 'red')
    Bk.capsule([(24, 31), (44, 31)], 2.5, 'grey')
    Bk.outline()
    Bb = Layer(64, 128)
    Bb.rect(13, 6, 23, 54, 'white'); Bb.rect(22, 6, 23, 54, 'white_d')
    Bb.rect(15, 24, 21, 37, 'red'); Bb.rect(17, 26, 19, 35, 'white')
    Bb.outline()
    for y in range(128):
        for x in range(64):
            if Bb.g[y][x] is not None:
                Bk.g[y][x] = Bb.g[y][x]
    Fr = Layer(64, 128)
    for x in range(0, 17):                                       # orange rim, seen from above
        for y in range(34, 44):
            d = ((x - 8) / 7.6) ** 2 + ((y - 38.5) / 3.4) ** 2
            if 0.5 < d <= 1.0:
                Fr.px(x, y, 'orange' if y < 39 else 'orange_d')
    for row in range(6):                                         # net
        y = 42 + row * 2
        half = 6.6 - row * 0.6
        for k in range(-3, 4):
            Fr.px(8 + k * half / 3, y, 'white')
            Fr.px(8 + k * half / 3 + (0.8 if row % 2 else -0.8), y + 1, 'white_d')
    Fr.outline()
    return Bk, Fr


def frame(placements, view=(588, 32, 512, 288), marker=None):
    c, (x0, y0, x1, y1, cy) = court()
    im = to_image(c)
    bk, fr = hoop()
    at = (x1 - 28 - 8, int(cy) - 116)
    im.alpha_composite(to_image(bk), at)
    for spr, fx, fy in sorted(placements, key=lambda p: p[2]):
        sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((fx - 15, fy - 3, fx + 17, fy + 5), fill=(26, 16, 32, 85))
        im.alpha_composite(sh)
        im.alpha_composite(to_image(spr.flatten()), (fx - 32, fy - 76))
    im.alpha_composite(to_image(fr), at)
    if marker:
        a = Layer(13, 10); a.poly([(0, 0), (12, 0), (6, 8)], 'yellow'); a.outline()
        im.alpha_composite(to_image(a), (marker[0] - 6, marker[1]))
    vx, vy, vw, vh = view
    return im.crop((vx, vy, vx + vw, vy + vh)), im


if __name__ == '__main__':
    import chars3 as C
    m = dict(C.CAST)
    placements = [(m['Juno']('dribble'), 790, 262), (m['Pip']('stand'), 930, 206), (m['Bramble']('stand'), 880, 318),
                  (m['Rafi']('stand'), 1000, 290), (m['Tess']('stand'), 700, 210), (m['Moss']('stand'), 990, 160)]
    f, full = frame(placements, marker=(788, 168))
    f.save('court3-mock-1x.png'); f.resize((512 * 3, 288 * 3), Image.NEAREST).save('court3-mock-3x.png')
    full.save('court3-full-1x.png')
    print('ok')
