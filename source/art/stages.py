"""Chalk Court stages. Each returns (layer, meta). meta has the canvas size,
court rectangle, centre line, hoop floor points and hazards for the game."""
import math, random, json, sys
from PIL import Image
from px3 import Layer, to_image, MATS, PALETTE
import scene3
from scene3 import cline, carc

def addmats(d):
    for m, t in d.items():
        MATS[m] = t
        for suf, c in zip(('_l', '', '_d'), t):
            PALETTE[m + suf] = c

addmats({
    'teal':   ('#5ee0c8', '#2bb3a0', '#1d8a80'),
    'rubber': ('#4a8cc8', '#3672b0', '#285a94'),
    'city':   ('#6a4c96', '#4e3878', '#3a2860'),
    'city2':  ('#8a5ca8', '#6e4690', '#55347a'),
    'sea':    ('#7ee0ff', '#34b0e8', '#1f80c0'),
    'sand':   ('#fff0b0', '#f8d878', '#e0b458'),
    'plank':  ('#ffd8a0', '#e8b070', '#c08850'),
    'sky2':   ('#d8f4ff', '#a8e0ff', '#78c8f0'),
    'roof':   ('#d0cce0', '#b0aac8', '#8c86a8'),
})
for k, c in {'sun1': '#ffe27a', 'dusk1': '#ff9e6a', 'dusk2': '#ff7a8a', 'dusk3': '#c86aa8', 'dusk4': '#8a5ab0',
             'win': '#ffe27a', 'win_d': '#e0a83a', 'puddle': '#7ec8f0', 'puddle_l': '#c8ecff'}.items():
    PALETTE[k] = c

def merge(W, H, layers):
    out = Layer(W, H)
    for L in layers:
        for y in range(H):
            row, src = out.g[y], L.g[y]
            for x in range(W):
                if src[x] is not None:
                    row[x] = src[x]
    return out

def pline(L, x0, y0, x1, y1, c, w=2):
    """Painted line: solid, no chalk gaps."""
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    vert = abs(y1 - y0) > abs(x1 - x0)
    for i in range(n):
        t = i / max(1, n - 1)
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        for k in range(w):
            L.px(x + (k if vert else 0), y + (0 if vert else k), c)

def parc(L, cx, cy, rx, ry, a0, a1, c, clip=None, w=2):
    steps = int(max(rx, ry) * abs(a1 - a0) * 2) + 8
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        for k in range(w):
            x, y = cx + (rx + k * 0.9) * math.cos(a), cy + (ry + k * 0.9) * math.sin(a)
            if clip and not clip(x, y):
                continue
            L.px(x, y, c)

def court_lines(C, x0, y0, x1, y1, line, key, keyfill=None, logo=None, paint=True):
    ln, arc = (pline, parc) if paint else (cline, carc)
    cy = (y0 + y1) / 2
    cx = (x0 + x1) / 2
    for side in (-1, 1):
        ex = x1 if side > 0 else x0
        kx = ex - side * 98
        if keyfill:
            C.rect(min(ex, kx), cy - 40, max(ex, kx), cy + 40, keyfill)
    for a, b in (((x0, y0), (x1, y0)), ((x0, y1 - 1), (x1, y1 - 1)), ((x0, y0), (x0, y1)), ((x1 - 1, y0), (x1 - 1, y1))):
        ln(C, a[0], a[1], b[0], b[1], line)
    ln(C, cx, y0, cx, y1, line)
    arc(C, cx, cy, 48, 33, 0, math.pi * 2, line)
    if logo:
        logo(C, cx, cy)
    for side in (-1, 1):
        ex = x1 if side > 0 else x0
        hx, kx = ex - side * 28, ex - side * 98
        for yy in (cy - 40, cy + 40):
            ln(C, ex, yy, kx, yy, key)
        ln(C, kx, cy - 40, kx, cy + 40, key)
        a0, a1 = (math.pi / 2, math.pi * 1.5) if side > 0 else (-math.pi / 2, math.pi / 2)
        arc(C, kx, cy, 30, 40, a0, a1, key)
        clip = (lambda x, y, ex=ex, s=side: (x - ex) * s <= 0 and y0 + 2 < y < y1 - 2)
        arc(C, hx, cy, 195, 122, a0, a1, line, clip)
    return cx, cy

def star(C, cx, cy, r, c, fill=None):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(a), cy + rr * 0.72 * math.sin(a)))
    if fill:
        C.poly(pts, fill, flat=True)
    for i in range(10):
        pline(C, *pts[i], *pts[(i + 1) % 10], c, 1)

# ---------------------------------------------------------------- 1 Playground (from scene3)

def playground():
    L, (x0, y0, x1, y1, cy) = scene3.court()
    return L, dict(id='playground', name='Playground', w=1100, h=360, court=[x0, y0, x1, y1], hazards=[],
                   blurb='The school yard after the bell. Chalk lines, a brick wall and a hedge.')

# ---------------------------------------------------------------- 2 Rooftop at sunset

def rooftop():
    rnd = random.Random(11)
    W, H = 960, 360
    B = Layer(W, H)
    bands = [(0, 'dusk4'), (14, 'dusk3'), (28, 'dusk2'), (44, 'dusk1')]
    for y in range(0, 92):
        c = [b[1] for b in bands if b[0] <= y][-1]
        for x in range(W):
            B.g[y][x] = c
    for (by, c) in bands[1:]:                      # dithered band edges
        prev = bands[bands.index((by, c)) - 1][1]
        for x in range(0, W, 2):
            B.px(x + (by % 2), by, prev); B.px(x + 1, by + 1, prev) if x % 4 == 0 else None
    S = Layer(W, H); S.ellipse(640, 58, 30, 30, 'yellow', flat=True)
    for y in (46, 54, 62):                         # sun stripes
        S.rect(600, y, 680, y + 1, 'dusk1')
    layers = [B, S]
    # skyline
    Cy = Layer(W, H)
    x = -10
    while x < W:
        bw = rnd.randrange(30, 70); bh = rnd.randrange(30, 76)
        Cy.rect(x, 92 - bh, x + bw, 92, 'city2' if rnd.random() < 0.5 else 'city')
        x += bw + rnd.randrange(-6, 6)
    Cy.outline()
    for _ in range(260):                           # lit windows
        wx, wy = rnd.randrange(W), rnd.randrange(20, 88)
        if Cy.get(wx, wy) in ('city', 'city2') and Cy.get(wx + 2, wy + 3) in ('city', 'city2') and Cy.get(wx, wy - 2) in ('city', 'city2'):
            Cy.rect(wx, wy, wx + 1, wy + 2, 'win' if rnd.random() < 0.7 else 'win_d')
    layers.append(Cy)
    # water tower
    Wt = Layer(W, H)
    tx = 180
    for lx in (tx - 14, tx + 14):
        Wt.capsule([(lx, 60), (lx + (lx - tx) * 0.2, 96)], 1.6, 'bark_d' if False else 'black')
    Wt.ellipse(tx, 40, 20, 6, 'bark'); Wt.rect(tx - 20, 40, tx + 20, 60, 'bark'); Wt.ellipse(tx, 60, 20, 5, 'bark')
    Wt.poly([(tx - 22, 40), (tx, 22), (tx + 22, 40)], 'red')
    for k in range(-16, 17, 6):
        Wt.rect(tx + k, 42, tx + k, 60, 'bark_d')
    Wt.outline()
    layers.append(Wt)
    # roof floor + parapet + chain-link fence
    R = Layer(W, H)
    R.rect(0, 92, W - 1, H - 1, 'roof')
    for _ in range(int(W * 260 * 0.04)):
        R.px(rnd.randrange(W), rnd.randrange(100, H), rnd.choice(['roof_l', 'roof_d', 'roof_d']))
    for y in range(110, H, 24):                    # roof slab seams
        R.rect(0, y, W - 1, y, 'roof_d')
    layers.append(R)
    F = Layer(W, H)
    for y in range(70, 104):
        for x in range(W):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                F.px(x, y, 'grey_d' if y > 96 else 'grey')
    for px_ in range(0, W, 80):
        F.rect(px_, 66, px_ + 2, 106, 'grey_l')
    F.rect(0, 68, W - 1, 69, 'grey_l')
    layers.append(F)
    Pp = Layer(W, H)
    Pp.rect(0, 104, W - 1, 108, 'grey'); Pp.rect(0, 104, W - 1, 104, 'grey_l')
    Pp.outline()
    layers.append(Pp)
    # props: AC units, a vent, string lights
    A = Layer(W, H)
    for ax in (330, 760):
        A.rect(ax, 84, ax + 34, 104, 'grey'); A.rect(ax, 84, ax + 34, 85, 'grey_l')
        A.ellipse(ax + 17, 94, 7, 7, 'grey_d')
    A.outline()
    for ax in (330, 760):
        for k in range(3):
            A.line(ax + 11 + k * 5, 89, ax + 13 + k * 5, 99, 'grey')
    layers.append(A)
    Li = Layer(W, H)
    for k in range(0, W, 2):
        y = 74 + 6 * math.sin(math.pi * ((k % 160) / 160))
        Li.px(k, y, 'black')
        if k % 16 == 0:
            Li.ellipse(k, y + 3, 1.6, 2, ['yellow', 'pink', 'sky', 'green'][(k // 16) % 4], flat=True)
    layers.append(Li)
    # court: blue rubber with teal keys, yellow painted lines
    x0, y0, x1, y1 = 40, 122, 920, 346
    C = Layer(W, H)
    C.rect(x0 - 8, y0 - 8, x1 + 8, y1 + 6, 'rubber_d')
    C.rect(x0, y0, x1, y1, 'rubber')
    for _ in range(4000):
        C.px(rnd.randrange(x0, x1), rnd.randrange(y0, y1), 'rubber_l' if rnd.random() < 0.3 else 'rubber_d')
    def logo(C, cx, cy):
        star(C, cx, cy, 20, 'yellow', fill='orange')
    court_lines(C, x0, y0, x1, y1, 'yellow', 'white', keyfill='teal', logo=logo)
    layers.append(C)
    # puddles (hazard: slip)
    P = Layer(W, H)
    hz = []
    for (px_, py_, rx, ry) in [(300, 300, 22, 8), (650, 160, 20, 7), (480, 330, 14, 5)]:
        P.ellipse(px_, py_, rx, ry, 'puddle', flat=True)
        P.line(px_ - rx * 0.5, py_ - ry * 0.3, px_ - rx * 0.1, py_ - ry * 0.4, 'puddle_l')
        P.px(px_ + rx * 0.4, py_ + 1, 'puddle_l')
        hz.append(dict(kind='puddle', x=px_, y=py_, rx=rx, ry=ry))
    layers.append(P)
    return merge(W, H, layers), dict(id='rooftop', name='Rooftop', w=W, h=H, court=[x0, y0, x1, y1], hazards=hz,
                                     blurb='A city roof at sunset. Shorter court, and the rain puddles are slippy.')

# ---------------------------------------------------------------- 3 Seaside pier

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
    layers = [S]
    Cl = Layer(W, H)                                # cartoon clouds
    for (cx, cy) in [(120, 16), (420, 10), (760, 20), (1080, 12)]:
        for (dx, dy, r) in [(-12, 3, 8), (0, -2, 10), (12, 3, 8), (4, 5, 7)]:
            Cl.ellipse(cx + dx, cy + dy, r, r * 0.75, 'white')
    Cl.outline()
    layers.append(Cl)
    Su = Layer(W, H); Su.ellipse(940, 30, 14, 14, 'yellow'); Su.outline(); layers.append(Su)
    Lh = Layer(W, H)                                # lighthouse on a far rock
    lx = 300
    Lh.ellipse(lx, 50, 26, 6, 'grey_d')
    Lh.poly([(lx - 8, 48), (lx - 5, 12), (lx + 5, 12), (lx + 8, 48)], 'white')
    for y in (20, 34):
        Lh.poly([(lx - 7.2, y + 6), (lx - 6.6, y), (lx + 6.6, y), (lx + 7.2, y + 6)], 'red')
    Lh.rect(lx - 5, 6, lx + 5, 12, 'yellow'); Lh.poly([(lx - 7, 6), (lx, 0), (lx + 7, 6)], 'red')
    Lh.outline()
    layers.append(Lh)
    Se = Layer(W, H)                                # sea
    for y in range(50, 96):
        c = 'sea_d' if y > 80 else 'sea'
        for x in range(W):
            Se.g[y][x] = c
    for _ in range(220):
        x, y = rnd.randrange(W), rnd.randrange(54, 92)
        Se.rect(x, y, x + rnd.randrange(3, 8), y, 'sea_l')
    layers.append(Se)
    Bt = Layer(W, H)                                # little sailing boat
    bx = 620
    Bt.poly([(bx - 14, 70), (bx + 14, 70), (bx + 9, 77), (bx - 9, 77)], 'red')
    Bt.poly([(bx - 1, 68), (bx - 1, 46), (bx + 11, 66)], 'white')
    Bt.poly([(bx - 3, 68), (bx - 3, 52), (bx - 11, 66)], 'yellow')
    Bt.outline(); layers.append(Bt)
    G = Layer(W, H)                                 # gulls
    for (gx, gy) in [(520, 30), (540, 24), (860, 40)]:
        G.arc(gx - 3, gy + 2, 3, 3, math.pi * 1.1, math.pi * 1.9, 'black'); G.arc(gx + 3, gy + 2, 3, 3, math.pi * 1.1, math.pi * 1.9, 'black')
    layers.append(G)
    # boardwalk deck
    D = Layer(W, H)
    D.rect(0, 96, W - 1, H - 1, 'plank')
    for y in range(96, H, 8):
        D.rect(0, y, W - 1, y, 'plank_d')
        off = rnd.randrange(0, 90)
        for x in range(off, W, 90):
            D.rect(x, y, x, y + 7, 'plank_d')
            D.px(x + 3, y + 3, 'bark'); D.px(x - 3, y + 3, 'bark')
        for _ in range(W // 30):
            gx = rnd.randrange(W)
            D.rect(gx, y + 3 + rnd.randrange(3), gx + rnd.randrange(4, 14), y + 3, 'plank_l')
    layers.append(D)
    Rl = Layer(W, H)                                # railing with posts and rope, life rings
    Rl.rect(0, 82, W - 1, 85, 'wood')
    for px_ in range(10, W, 64):
        Rl.rect(px_, 78, px_ + 5, 100, 'wood')
        Rl.rect(px_, 78, px_ + 5, 79, 'wood_l')
    Rl.outline()
    for px_ in range(10, W - 64, 64):
        for k in range(64):
            Rl.px(px_ + 5 + k, 91 + 3 * math.sin(math.pi * k / 64), 'white_d')
    layers.append(Rl)
    Lr = Layer(W, H)
    for lx_ in (140, 720, 1150):
        Lr.ellipse(lx_, 90, 7, 7, 'red'); Lr.ellipse(lx_, 90, 3, 3, 'wood')
        for a in (0.8, 2.4, 3.9, 5.5):
            Lr.px(lx_ + 5 * math.cos(a), 90 + 5 * math.sin(a), 'white')
    Lr.outline(); layers.append(Lr)
    # ice-cream cart
    Ic = Layer(W, H); ix = 460
    Ic.rect(ix, 84, ix + 34, 104, 'pink'); Ic.rect(ix, 84, ix + 34, 86, 'pink_l')
    Ic.poly([(ix - 4, 72), (ix + 38, 72), (ix + 34, 80), (ix, 80)], 'white')
    for k in range(5):
        Ic.poly([(ix - 4 + k * 8.4, 72), (ix + 0.2 + k * 8.4, 72), (ix + 2 + k * 8.4, 80), (ix - 2 + k * 8.4, 80)], 'red')
    Ic.rect(ix + 16, 80, ix + 17, 84, 'grey')
    Ic.ellipse(ix + 6, 104, 4, 4, 'grey'); Ic.ellipse(ix + 28, 104, 4, 4, 'grey')
    Ic.outline()
    Ic.poly([(ix + 13, 94), (ix + 21, 94), (ix + 17, 101)], 'yellow'); Ic.ellipse(ix + 17, 92, 4, 3, 'pink_l')
    layers.append(Ic)
    # court: painted sky-blue lines on the planks, keys tinted, sand drifts as hazard
    x0, y0, x1, y1 = 40, 112, 1200, 352
    C = Layer(W, H)
    def logo(C, cx, cy):
        C.ellipse(cx, cy, 14, 10, 'sun1', flat=True)
        for k in range(8):
            a = k * math.pi / 4
            pline(C, cx + 17 * math.cos(a), cy + 12 * math.sin(a), cx + 23 * math.cos(a), cy + 16 * math.sin(a), 'orange', 2)
    court_lines(C, x0, y0, x1, y1, 'white', 'sky_d', keyfill=None, logo=logo)
    for side in (-1, 1):                            # tinted keys
        ex = x1 if side > 0 else x0
        kx = ex - side * 98
        cy = (y0 + y1) / 2
        for yy in range(int(cy - 38), int(cy + 39)):
            for xx in range(int(min(ex, kx)) + 2, int(max(ex, kx)) - 1):
                if (xx + yy) % 2 == 0 and C.get(xx, yy) is None:
                    C.px(xx, yy, 'sky_l')
    layers.append(C)
    Sd = Layer(W, H)
    hz = []
    for (sx, sy, rx, ry) in [(420, 330, 40, 11), (840, 136, 36, 10), (620, 236, 18, 6)]:
        Sd.ellipse(sx, sy, rx, ry, 'sand')
        for _ in range(int(rx * ry * 0.4)):
            a, r = rnd.random() * 6.28, rnd.random()
            Sd.px(sx + rx * r * math.cos(a), sy + ry * r * math.sin(a), 'sand_d' if rnd.random() < 0.6 else 'sand_l')
        hz.append(dict(kind='sand', x=sx, y=sy, rx=rx, ry=ry))
    layers.append(Sd)
    return merge(W, H, layers), dict(id='pier', name='Seaside Pier', w=W, h=H, court=[x0, y0, x1, y1], hazards=hz,
                                     blurb='A long boardwalk court over the sea. Sand drifts slow you down.')

STAGES = [playground, rooftop, pier]

if __name__ == '__main__':
    out = sys.argv[1]
    metas = []
    for fn in STAGES:
        L, meta = fn()
        to_image(L).save(f'{out}/stage-{meta["id"]}.png')
        metas.append(meta)
        print(meta['id'], 'ok')
    bk, fr = scene3.hoop()
    to_image(bk).save(f'{out}/hoop-back.png'); to_image(fr).save(f'{out}/hoop-front.png')
    json.dump(metas, open(f'{out}/stages.json', 'w'), indent=1)
