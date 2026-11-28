"""Chalk Court stages, layered: sky (animated things go in front of it),
back (scenery and court surface) and lines (chalk/paint, glow at night).
Writes day and night images plus sprites and metadata for the game."""
import math, random, json, sys
import numpy as np
from PIL import Image, ImageFilter
from px3 import Layer, to_image, MATS, PALETTE
import scene3
from scene3 import cline, carc
from stages import addmats, merge, pline, parc, court_lines, star

addmats({'nite': ('#3a3a78', '#26265a', '#1a1a40'), 'pole': ('#8a8aa0', '#6a6a80', '#4a4a60')})
for k, c in {'n1': '#141432', 'n2': '#1c1c44', 'n3': '#262658', 'n4': '#34306a', 'moon': '#fff4c8', 'moon_d': '#e8d89a',
             'lamp': '#fff8d0', 'lamp_d': '#ffe27a'}.items():
    PALETTE[k] = c
EMISSIVE = {'win', 'win_d', 'lamp', 'lamp_d', 'moon', 'moon_d'}

# ------------------------------------------------------------------ helpers

def night_sky(W, H, rows, seed, moon=(0, 0)):
    R = random.Random(seed)
    S = Layer(W, H)
    bands = [(0, 'n1'), (int(rows * 0.3), 'n2'), (int(rows * 0.6), 'n3'), (int(rows * 0.85), 'n4')]
    for y in range(rows):
        c = [b[1] for b in bands if b[0] <= y][-1]
        for x in range(W):
            S.g[y][x] = c
    for _ in range(W // 6):
        x, y = R.randrange(W), R.randrange(rows - 4)
        S.px(x, y, 'white' if R.random() < 0.3 else 'grey')
    if moon[0]:
        S.ellipse(moon[0], moon[1], 9, 9, 'moon', flat=True)
        S.ellipse(moon[0] + 3, moon[1] - 2, 2, 2, 'moon_d', flat=True); S.ellipse(moon[0] - 3, moon[1] + 3, 1.5, 1.5, 'moon_d', flat=True)
    return S

def lamp_posts(W, H, xs, top, base):
    L = Layer(W, H)
    for x in xs:
        L.rect(x - 1, top, x + 1, base, 'pole')
        L.rect(x - 8, top - 5, x + 8, top, 'pole_d')
    L.outline()
    for x in xs:
        L.rect(x - 7, top - 1, x + 7, top, 'lamp')
        L.rect(x - 6, top - 4, x + 6, top - 2, 'pole')
    return L

def keys(L):
    return L.g

def nightify(back, lines, W, H, lamps, y0, emissive_extra=()):
    """Darken the scenery, keep lit windows/lamps bright, light pools under the
    floodlights, chalk lines glowing on top."""
    img = np.array(to_image(back)).astype(np.float32)
    ys, xs = np.mgrid[0:H, 0:W]
    amb = np.array([0.36, 0.4, 0.66], np.float32)
    light = np.zeros((H, W), np.float32)
    for lx in lamps:
        light += 0.8 * np.exp(-((xs - lx) / 150.0) ** 2 - ((ys - (y0 + 70)) / 110.0) ** 2)
        light += 0.5 * np.exp(-((xs - lx) / 30.0) ** 2 - ((ys - (y0 - 40)) / 70.0) ** 2) * (ys < y0)
    light = np.clip(light, 0, 1)[..., None]
    f = amb + (np.array([1.0, 0.98, 0.9], np.float32) - amb) * light
    out = img.copy()
    out[..., :3] = img[..., :3] * f
    em = np.zeros((H, W), bool)
    g = back.g
    emis = EMISSIVE | set(emissive_extra)
    for y in range(H):
        row = g[y]
        for x in range(W):
            if row[x] in emis:
                em[y, x] = True
    out[em, :3] = img[em, :3]
    base = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
    li = to_image(lines)
    glow = li.filter(ImageFilter.GaussianBlur(2.2))
    ga = np.array(glow).astype(np.float32); ga[..., 3] = np.clip(ga[..., 3] * 1.8, 0, 200)
    base.alpha_composite(Image.fromarray(ga.astype(np.uint8), 'RGBA'))
    base.alpha_composite(li)
    return base

def crowd_xs(x0, x1, avoid, seed, step=22):
    R = random.Random(seed)
    xs, x = [], x0
    while x < x1:
        if not any(a <= x <= b for a, b in avoid) and R.random() < 0.82:
            xs.append(x)
        x += step + R.randrange(-4, 6)
    return xs

# ------------------------------------------------------------------ 1 Playground

def playground():
    rnd = scene3.rnd = random.Random(5)
    CW, H = 1100, 360
    base = Layer(CW, H)
    base.rect(0, 0, CW - 1, H - 1, 'tarmac')
    for _ in range(int(CW * H * 0.05)):
        base.px(rnd.randrange(CW), rnd.randrange(70, H), rnd.choice(['tarmac_l', 'tarmac_d', 'tarmac_d']))
    base.rect(0, 0, CW - 1, 64, 'brick')
    for y in range(0, 64, 7):
        base.rect(0, y, CW - 1, y, 'brick_d')
        off = 0 if (y // 7) % 2 == 0 else 8
        for x in range(off, CW, 16):
            base.rect(x, y, x, y + 6, 'brick_d')
            base.rect(x + 2, y + 2, x + 5, y + 2, 'brick_l') if rnd.random() < 0.3 else None
    base.rect(0, 64, CW - 1, 66, 'ink')
    back = [base]
    Wn = Layer(CW, H); windows = []
    for wx in range(60, CW, 230):
        Wn.rect(wx, 6, wx + 64, 46, 'white')
        for px_ in (wx + 4, wx + 34):
            Wn.rect(px_, 10, px_ + 26, 42, 'sky_l')
            for k in range(8):
                Wn.px(px_ + 5 + k, 14 + k * 2, 'white'); Wn.px(px_ + 6 + k, 14 + k * 2, 'white')
            Wn.rect(px_, 38, px_ + 26, 42, 'sky')
            windows.append([px_, 10, 27, 33])
        Wn.rect(wx - 2, 46, wx + 66, 49, 'grey')
    Wn.outline(); back.append(Wn)
    T = Layer(CW, H); trees = (240, 700, 1010)
    for tx in trees:
        T.capsule([(tx, 70), (tx, 34)], 4, 'bark', 3.5)
    T.outline(); back.append(T)
    T2 = Layer(CW, H)
    for tx in trees:
        for (dx, dy, r) in [(-15, 24, 13), (15, 22, 13), (0, 12, 16), (-8, 30, 11), (9, 32, 11)]:
            T2.ellipse(tx + dx, dy, r, r * 0.88, 'leaf')
    T2.outline()
    for tx in trees:
        for _ in range(16):
            x, y = tx + rnd.randrange(-24, 25), rnd.randrange(4, 38)
            if T2.get(x, y) == 'leaf':
                T2.px(x, y, 'leaf_d'); T2.px(x + 1, y, 'leaf_d'); T2.px(x, y - 1, 'leaf_l')
    back.append(T2)
    Hg = Layer(CW, H)
    for x in range(-12, CW + 12, 15):
        Hg.ellipse(x, 72 + (x * 7 % 4), 10, 9, 'leaf')
    Hg.rect(0, 74, CW - 1, 84, 'leaf'); Hg.outline()
    for _ in range(500):
        x, y = rnd.randrange(CW), rnd.randrange(64, 84)
        if Hg.get(x, y) == 'leaf':
            Hg.px(x, y, 'leaf_d')
    back.append(Hg)
    B = Layer(CW, H); bx = 470
    B.rect(bx, 88, bx + 66, 92, 'wood'); B.rect(bx, 88, bx + 66, 88, 'wood_l'); B.rect(bx, 92, bx + 66, 92, 'wood_d')
    B.rect(bx, 96, bx + 66, 99, 'wood'); B.rect(bx, 99, bx + 66, 99, 'wood_d')
    for lx in (bx + 5, bx + 59):
        B.rect(lx, 100, lx + 2, 107, 'grey_d')
    B.outline(); back.append(B)
    B2 = Layer(CW, H)
    B2.ellipse(bx + 18, 89, 8, 7, 'blue'); B2.rect(bx + 14, 90, bx + 22, 93, 'blue_l'); B2.outline()
    B2.capsule([(bx + 48, 96), (bx + 48, 85)], 2.6, 'green'); B2.outline()
    back.append(B2)
    C = Layer(CW, H)
    x0, y0, x1, y1 = 30, 112, 1070, 350
    for a, b in (((x0, y0), (x1, y0)), ((x0, y1 - 1), (x1, y1 - 1)), ((x0, y0), (x0, y1)), ((x1 - 1, y0), (x1 - 1, y1))):
        cline(C, a[0], a[1], b[0], b[1])
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    cline(C, cx, y0, cx, y1)
    carc(C, cx, cy, 48, 33, 0, math.pi * 2)
    carc(C, cx, cy, 15, 11, 0, math.pi * 2, 'yellow')
    for k in range(12):
        a = k * math.pi / 6
        cline(C, cx + 19 * math.cos(a), cy + 14 * math.sin(a), cx + 26 * math.cos(a), cy + 19 * math.sin(a), 'yellow', 1)
    for ex in (-5, 5):
        C.rect(cx + ex, cy - 4, cx + ex + 1, cy - 2, 'yellow')
    carc(C, cx, cy + 1, 6, 4, 0.35, math.pi - 0.35, 'yellow', w=1)
    for side in (-1, 1):
        ex = x1 if side > 0 else x0
        hx, kx = ex - side * 28, ex - side * 98
        for yy in (cy - 40, cy + 40):
            cline(C, ex, yy, kx, yy, 'red')
        cline(C, kx, cy - 40, kx, cy + 40, 'red')
        a0, a1 = (math.pi / 2, math.pi * 1.5) if side > 0 else (-math.pi / 2, math.pi / 2)
        carc(C, kx, cy, 30, 40, a0, a1, 'red')
        clip = (lambda x, y, ex=ex, s=side: (x - ex) * s <= 0 and y0 + 2 < y < y1 - 2)
        carc(C, hx, cy, 195, 122, a0, a1, 'white', clip)
    for (sx, sy, col) in [(860, 101, 'purple'), (120, 100, 'yellow')]:
        for k in range(5):
            a0 = -math.pi / 2 + k * 4 * math.pi / 5; a1 = -math.pi / 2 + (k + 1) * 4 * math.pi / 5
            cline(C, sx + 9 * math.cos(a0), sy + 7 * math.sin(a0), sx + 9 * math.cos(a1), sy + 7 * math.sin(a1), col, 1)
    hx_, hy_ = 700, 100
    carc(C, hx_ - 4, hy_, 4, 4, math.pi, math.pi * 2, 'pink', w=1); carc(C, hx_ + 4, hy_, 4, 4, math.pi, math.pi * 2, 'pink', w=1)
    cline(C, hx_ - 8, hy_ + 1, hx_, hy_ + 8, 'pink', 1); cline(C, hx_ + 8, hy_ + 1, hx_, hy_ + 8, 'pink', 1)
    for i in range(6):
        bx_ = 620 + i * 15
        cline(C, bx_, 352, bx_ + 13, 352, 'sky', 1); cline(C, bx_, 359, bx_ + 13, 359, 'sky', 1); cline(C, bx_, 352, bx_, 359, 'sky', 1)
    lamps = [150, 550, 950]
    meta = dict(id='playground', name='Playground', w=CW, h=H, court=[x0, y0, x1, y1], hazards=[], sky=False,
                blurb='The school yard after the bell. Chalk lines, a brick wall and a hedge.',
                crowd=dict(y=109, xs=crowd_xs(20, 1080, [(464, 542)], 7)), windows=windows, trees=[[t, 20] for t in trees], lamps=lamps)
    # night: lit classroom windows
    nb = [Layer(CW, H) for _ in range(0)]
    return dict(sky=[], back=back, lines=[C], meta=meta, night_sky=None, night_map={'sky_l': 'win', 'sky': 'win_d'}, lamp_top=8)

# ------------------------------------------------------------------ 2 Rooftop

def rooftop():
    rnd = random.Random(11)
    W, H = 960, 360
    B = Layer(W, H)
    bands = [(0, 'dusk4'), (14, 'dusk3'), (28, 'dusk2'), (44, 'dusk1')]
    for y in range(0, 92):
        c = [b[1] for b in bands if b[0] <= y][-1]
        for x in range(W):
            B.g[y][x] = c
    for (by, c) in bands[1:]:
        prev = bands[bands.index((by, c)) - 1][1]
        for x in range(0, W, 2):
            B.px(x + (by % 2), by, prev); B.px(x + 1, by + 1, prev) if x % 4 == 0 else None
    S = Layer(W, H); S.ellipse(640, 58, 30, 30, 'yellow', flat=True)
    for y in (46, 54, 62):
        S.rect(600, y, 680, y + 1, 'dusk1')
    sky = [B, S]
    back = []
    Cy = Layer(W, H); x = -10
    while x < W:
        bw = rnd.randrange(30, 70); bh = rnd.randrange(30, 76)
        Cy.rect(x, 92 - bh, x + bw, 92, 'city2' if rnd.random() < 0.5 else 'city')
        x += bw + rnd.randrange(-6, 6)
    Cy.outline()
    windows = []
    for _ in range(260):
        wx, wy = rnd.randrange(W), rnd.randrange(20, 88)
        if Cy.get(wx, wy) in ('city', 'city2') and Cy.get(wx + 2, wy + 3) in ('city', 'city2') and Cy.get(wx, wy - 2) in ('city', 'city2'):
            lit = rnd.random() < 0.7
            Cy.rect(wx, wy, wx + 1, wy + 2, 'win' if lit else 'win_d')
            windows.append([wx, wy, 2, 3])
    back.append(Cy)
    Wt = Layer(W, H); tx = 180
    for lx in (tx - 14, tx + 14):
        Wt.capsule([(lx, 60), (lx + (lx - tx) * 0.2, 96)], 1.6, 'black')
    Wt.ellipse(tx, 40, 20, 6, 'bark'); Wt.rect(tx - 20, 40, tx + 20, 60, 'bark'); Wt.ellipse(tx, 60, 20, 5, 'bark')
    Wt.poly([(tx - 22, 40), (tx, 22), (tx + 22, 40)], 'red')
    for k in range(-16, 17, 6):
        Wt.rect(tx + k, 42, tx + k, 60, 'bark_d')
    Wt.outline(); back.append(Wt)
    R = Layer(W, H)
    R.rect(0, 92, W - 1, H - 1, 'roof')
    for _ in range(int(W * 260 * 0.04)):
        R.px(rnd.randrange(W), rnd.randrange(100, H), rnd.choice(['roof_l', 'roof_d', 'roof_d']))
    for y in range(110, H, 24):
        R.rect(0, y, W - 1, y, 'roof_d')
    back.append(R)
    F = Layer(W, H)
    for y in range(70, 104):
        for x in range(W):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                F.px(x, y, 'grey_d' if y > 96 else 'grey')
    for px_ in range(0, W, 80):
        F.rect(px_, 66, px_ + 2, 106, 'grey_l')
    F.rect(0, 68, W - 1, 69, 'grey_l')
    back.append(F)
    Pp = Layer(W, H); Pp.rect(0, 104, W - 1, 108, 'grey'); Pp.rect(0, 104, W - 1, 104, 'grey_l'); Pp.outline(); back.append(Pp)
    A = Layer(W, H)
    for ax in (330, 760):
        A.rect(ax, 84, ax + 34, 104, 'grey'); A.rect(ax, 84, ax + 34, 85, 'grey_l'); A.ellipse(ax + 17, 94, 7, 7, 'grey_d')
    A.outline()
    for ax in (330, 760):
        for k in range(3):
            A.line(ax + 11 + k * 5, 89, ax + 13 + k * 5, 99, 'grey')
    back.append(A)
    Li = Layer(W, H); bulbs = []
    for k in range(0, W, 2):
        y = 74 + 6 * math.sin(math.pi * ((k % 160) / 160))
        Li.px(k, y, 'black')
        if k % 16 == 0:
            Li.ellipse(k, y + 3, 1.6, 2, ['yellow', 'pink', 'sky', 'green'][(k // 16) % 4], flat=True)
            bulbs.append([k, round(y + 3, 1), (k // 16) % 4])
    back.append(Li)
    x0, y0, x1, y1 = 40, 122, 920, 346
    Cf = Layer(W, H)
    Cf.rect(x0 - 8, y0 - 8, x1 + 8, y1 + 6, 'rubber_d'); Cf.rect(x0, y0, x1, y1, 'rubber')
    for _ in range(4000):
        Cf.px(rnd.randrange(x0, x1), rnd.randrange(y0, y1), 'rubber_l' if rnd.random() < 0.3 else 'rubber_d')
    cy = (y0 + y1) / 2
    for side in (-1, 1):
        ex = x1 if side > 0 else x0; kx = ex - side * 98
        Cf.rect(min(ex, kx), cy - 40, max(ex, kx), cy + 40, 'teal')
    back.append(Cf)
    P = Layer(W, H); hz = []
    for (px_, py_, rx, ry) in [(300, 300, 22, 8), (650, 160, 20, 7), (480, 330, 14, 5)]:
        P.ellipse(px_, py_, rx, ry, 'puddle', flat=True)
        P.line(px_ - rx * 0.5, py_ - ry * 0.3, px_ - rx * 0.1, py_ - ry * 0.4, 'puddle_l'); P.px(px_ + rx * 0.4, py_ + 1, 'puddle_l')
        hz.append(dict(kind='puddle', x=px_, y=py_, rx=rx, ry=ry))
    back.append(P)
    C = Layer(W, H)
    def logo(C, cx, cy):
        star(C, cx, cy, 20, 'yellow', fill='orange')
    court_lines(C, x0, y0, x1, y1, 'yellow', 'white', keyfill=None, logo=logo)
    meta = dict(id='rooftop', name='Rooftop', w=W, h=H, court=[x0, y0, x1, y1], hazards=hz, sky=True, skyH=92,
                blurb='A city roof at sunset. Shorter court, and the rain puddles are slippy.',
                crowd=dict(y=113, xs=crowd_xs(16, 950, [(326, 368), (756, 798)], 9)), windows=windows, bulbs=bulbs, lamps=[180, 480, 780])
    return dict(sky=sky, back=back, lines=[C], meta=meta, night_sky=night_sky(W, H, 92, 3, moon=(700, 30)), night_map={}, lamp_top=50)

# ------------------------------------------------------------------ 3 Pier

def pier():
    rnd = random.Random(23)
    W, H = 1240, 360
    S = Layer(W, H)
    for y in range(0, 50):
        c = 'sky2_l' if y < 18 else 'sky2'
        for x in range(W):
            S.g[y][x] = c
    for x in range(0, W, 2):
        S.px(x, 18, 'sky2_l')
    Su = Layer(W, H); Su.ellipse(940, 30, 14, 14, 'yellow'); Su.outline()
    sky = [S, Su]
    back = []
    Lh = Layer(W, H); lx = 300
    Lh.ellipse(lx, 50, 26, 6, 'grey_d')
    Lh.poly([(lx - 8, 48), (lx - 5, 12), (lx + 5, 12), (lx + 8, 48)], 'white')
    for y in (20, 34):
        Lh.poly([(lx - 7.2, y + 6), (lx - 6.6, y), (lx + 6.6, y), (lx + 7.2, y + 6)], 'red')
    Lh.rect(lx - 5, 6, lx + 5, 12, 'lamp_d'); Lh.poly([(lx - 7, 6), (lx, 0), (lx + 7, 6)], 'red')
    Lh.outline(); back.append(Lh)
    Se = Layer(W, H)
    for y in range(50, 96):
        c = 'sea_d' if y > 80 else 'sea'
        for x in range(W):
            Se.g[y][x] = c
    for _ in range(220):
        x, y = rnd.randrange(W), rnd.randrange(54, 92)
        Se.rect(x, y, x + rnd.randrange(3, 8), y, 'sea_l')
    back.insert(0, Se)
    D = Layer(W, H)
    D.rect(0, 96, W - 1, H - 1, 'plank')
    for y in range(96, H, 8):
        D.rect(0, y, W - 1, y, 'plank_d')
        off = rnd.randrange(0, 90)
        for x in range(off, W, 90):
            D.rect(x, y, x, y + 7, 'plank_d'); D.px(x + 3, y + 3, 'bark'); D.px(x - 3, y + 3, 'bark')
        for _ in range(W // 30):
            gx = rnd.randrange(W)
            D.rect(gx, y + 3 + rnd.randrange(3), gx + rnd.randrange(4, 14), y + 3, 'plank_l')
    back.append(D)
    Rl = Layer(W, H)
    Rl.rect(0, 82, W - 1, 85, 'wood')
    for px_ in range(10, W, 64):
        Rl.rect(px_, 78, px_ + 5, 100, 'wood'); Rl.rect(px_, 78, px_ + 5, 79, 'wood_l')
    Rl.outline()
    for px_ in range(10, W - 64, 64):
        for k in range(64):
            Rl.px(px_ + 5 + k, 91 + 3 * math.sin(math.pi * k / 64), 'white_d')
    back.append(Rl)
    Lr = Layer(W, H)
    for lx_ in (140, 720, 1150):
        Lr.ellipse(lx_, 90, 7, 7, 'red'); Lr.ellipse(lx_, 90, 3, 3, 'wood')
        for a in (0.8, 2.4, 3.9, 5.5):
            Lr.px(lx_ + 5 * math.cos(a), 90 + 5 * math.sin(a), 'white')
    Lr.outline(); back.append(Lr)
    Ic = Layer(W, H); ix = 460
    Ic.rect(ix, 84, ix + 34, 104, 'pink'); Ic.rect(ix, 84, ix + 34, 86, 'pink_l')
    Ic.poly([(ix - 4, 72), (ix + 38, 72), (ix + 34, 80), (ix, 80)], 'white')
    for k in range(5):
        Ic.poly([(ix - 4 + k * 8.4, 72), (ix + 0.2 + k * 8.4, 72), (ix + 2 + k * 8.4, 80), (ix - 2 + k * 8.4, 80)], 'red')
    Ic.rect(ix + 16, 80, ix + 17, 84, 'grey'); Ic.ellipse(ix + 6, 104, 4, 4, 'grey'); Ic.ellipse(ix + 28, 104, 4, 4, 'grey')
    Ic.outline()
    Ic.poly([(ix + 13, 94), (ix + 21, 94), (ix + 17, 101)], 'yellow'); Ic.ellipse(ix + 17, 92, 4, 3, 'pink_l')
    back.append(Ic)
    x0, y0, x1, y1 = 40, 112, 1200, 352
    C = Layer(W, H)
    def logo(C, cx, cy):
        C.ellipse(cx, cy, 14, 10, 'sun1', flat=True)
        for k in range(8):
            a = k * math.pi / 4
            pline(C, cx + 17 * math.cos(a), cy + 12 * math.sin(a), cx + 23 * math.cos(a), cy + 16 * math.sin(a), 'orange', 2)
    court_lines(C, x0, y0, x1, y1, 'white', 'sky_d', keyfill=None, logo=logo)
    Kt = Layer(W, H); cy = (y0 + y1) / 2
    for side in (-1, 1):
        ex = x1 if side > 0 else x0; kx = ex - side * 98
        for yy in range(int(cy - 38), int(cy + 39)):
            for xx in range(int(min(ex, kx)) + 2, int(max(ex, kx)) - 1):
                if (xx + yy) % 2 == 0 and C.get(xx, yy) is None:
                    Kt.px(xx, yy, 'sky_l')
    back.append(Kt)
    Sd = Layer(W, H); hz = []
    for (sx, sy, rx, ry) in [(420, 330, 40, 11), (840, 136, 36, 10), (620, 236, 18, 6)]:
        Sd.ellipse(sx, sy, rx, ry, 'sand')
        for _ in range(int(rx * ry * 0.4)):
            a, r = rnd.random() * 6.28, rnd.random()
            Sd.px(sx + rx * r * math.cos(a), sy + ry * r * math.sin(a), 'sand_d' if rnd.random() < 0.6 else 'sand_l')
        hz.append(dict(kind='sand', x=sx, y=sy, rx=rx, ry=ry))
    back.append(Sd)
    meta = dict(id='pier', name='Seaside Pier', w=W, h=H, court=[x0, y0, x1, y1], hazards=hz, sky=True, skyH=50,
                blurb='A long boardwalk court over the sea. Sand drifts slow you down.',
                crowd=dict(y=110, xs=crowd_xs(20, 1230, [(452, 502)], 13)), sea=[52, 94], boat=[620, 77], lighthouse=[300, 9],
                lamps=[160, 620, 1080])
    return dict(sky=sky, back=back, lines=[C], meta=meta, night_sky=night_sky(W, H, 50, 4, moon=(980, 22)), night_map={}, lamp_top=30)

# ------------------------------------------------------------------ sprites

def cloud(w, h, seed):
    R = random.Random(seed)
    L = Layer(w, h)
    n = max(3, w // 10)
    for i in range(n):
        cx = 5 + (w - 10) * i / (n - 1)
        r = h * (0.32 + 0.2 * math.sin(math.pi * i / (n - 1))) + R.random()
        L.ellipse(cx, h - r - 1.5, r, r * 0.8, 'white')
    L.outline()
    return L

def boat():
    L = Layer(32, 34); bx = 16
    L.poly([(bx - 14, 24), (bx + 14, 24), (bx + 9, 31), (bx - 9, 31)], 'red')
    L.poly([(bx - 1, 22), (bx - 1, 0), (bx + 11, 20)], 'white')
    L.poly([(bx - 3, 22), (bx - 3, 6), (bx - 11, 20)], 'yellow')
    L.outline()
    return L

def hoop_rim():
    Fr = Layer(64, 128)
    for x in range(0, 17):
        for y in range(34, 44):
            d = ((x - 8) / 7.6) ** 2 + ((y - 38.5) / 3.4) ** 2
            if 0.5 < d <= 1.0:
                Fr.px(x, y, 'orange' if y < 39 else 'orange_d')
    Fr.outline()
    return Fr

def build(st, out):
    W, H = st['meta']['w'], st['meta']['h']
    back = merge(W, H, st['back'])
    lines = merge(W, H, st['lines'])
    day = to_image(back); day.alpha_composite(to_image(lines))
    day.save(f"{out}/stage-{st['meta']['id']}.png")
    if st['sky']:
        to_image(merge(W, H, st['sky'])).save(f"{out}/stage-{st['meta']['id']}-sky.png")
    # night
    nb = merge(W, H, st['back'])
    for y in range(H):
        row = nb.g[y]
        for x in range(W):
            if row[x] in st['night_map']:
                row[x] = st['night_map'][row[x]]
    lamps = st['meta']['lamps']
    y0 = st['meta']['court'][1]
    poles = lamp_posts(W, H, lamps, st['lamp_top'], y0 - 6)
    for y in range(H):
        for x in range(W):
            if poles.g[y][x] is not None:
                nb.g[y][x] = poles.g[y][x]
    night = nightify(nb, lines, W, H, lamps, y0)
    night.save(f"{out}/stage-{st['meta']['id']}-night.png")
    if st['night_sky']:
        to_image(st['night_sky']).save(f"{out}/stage-{st['meta']['id']}-night-sky.png")
    return st['meta']

if __name__ == '__main__':
    out = sys.argv[1]
    metas = [build(fn(), out) for fn in (playground, rooftop, pier)]
    json.dump(metas, open(f'{out}/stages.json', 'w'))
    to_image(cloud(30, 14, 1)).save(f'{out}/cloud-a.png'); to_image(cloud(46, 18, 2)).save(f'{out}/cloud-b.png')
    to_image(boat()).save(f'{out}/boat.png')
    to_image(hoop_rim()).save(f'{out}/hoop-rim.png')
    print('ok', [m['id'] for m in metas])
