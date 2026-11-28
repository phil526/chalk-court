"""Chalk Court pixel toolkit, 80s cartoon pass (64x80 frames).

Cel style: flat saturated colours, one shadow tone, a small highlight, and a
bold near-black ink line around every part. Limbs are rubber-hose capsules
between joints, so any pose is just a list of joint positions.
"""
import math
from PIL import Image

INK = '#1a1020'
MATS = {
    #          light      base       shade
    'white':  ('#ffffff', '#f4f0f4', '#c4bcd0'),
    'fur':    ('#fff0d8', '#f6d2a0', '#d8a070'),   # Pip, warm tan
    'cream':  ('#ffffff', '#fff4e0', '#e8ccb0'),
    'pink':   ('#ffd0dc', '#ff98b4', '#e0607e'),
    'red':    ('#ff8a7a', '#ee3b3b', '#b02238'),
    'blue':   ('#7ab4ff', '#2f6fe0', '#1e45a8'),
    'sky':    ('#b4e4ff', '#5cc0ff', '#2c88d8'),
    'green':  ('#9cf08a', '#3cc35a', '#1f8a48'),
    'yellow': ('#fff6a0', '#ffd23a', '#e09a1a'),
    'orange': ('#ffb070', '#ff7a20', '#c84e10'),
    'purple': ('#d4a8ff', '#9a5ce8', '#6a34b0'),
    'skin':   ('#ffe4cc', '#ffc49a', '#e8946c'),
    'skin2':  ('#d08a5c', '#a8643c', '#7a4428'),
    'hair':   ('#a0603a', '#6e3c22', '#4a2414'),
    'spine':  ('#c08458', '#8c5434', '#5c3220'),
    'mole':   ('#7a6a96', '#4e4068', '#332848'),
    'black':  ('#4a3a5a', '#2a2038', '#1a1020'),
    'grey':   ('#e0dce8', '#b0aac0', '#7c7690'),
    'ball':   ('#ffb070', '#ff8030', '#c85418'),
}
PALETTE = {'ink': INK}
for m, t in MATS.items():
    for suf, c in zip(('_l', '', '_d'), t):
        PALETTE[m + suf] = c


def seg_dist(px, py, x0, y0, x1, y1):
    dx, dy = x1 - x0, y1 - y0
    L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((px - x0) * dx + (py - y0) * dy) / L2))
    return math.hypot(px - (x0 + t * dx), py - (y0 + t * dy))


class Layer:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [[None] * w for _ in range(h)]

    def px(self, x, y, c):
        x, y = int(math.floor(x + 0.5)), int(math.floor(y + 0.5))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.g[y][x] = c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.g[y][x]
        return None

    def fill(self, pred, mat, box=None, shade_at=0.6, light=True, flat=False, lightdir=(-1, -1)):
        """Cel fill: base, one shadow on the side away from the light
        (top-left), and a thin highlight on the lit edge."""
        x0, y0, x1, y1 = box or (0, 0, self.w - 1, self.h - 1)
        if mat not in MATS:
            flat = True
        lx, ly = lightdir
        def run(x, y, dx, dy):
            n = 0
            while n < 16 and pred(x + dx * (n + 1), y + dy * (n + 1)):
                n += 1
            return n
        for y in range(max(0, y0), min(self.h, y1 + 1)):
            for x in range(max(0, x0), min(self.w, x1 + 1)):
                if not pred(x, y):
                    continue
                if flat:
                    self.g[y][x] = mat
                    continue
                up = run(x, y, lx, ly) + 0.6 * run(x, y, lx, 0)
                dn = run(x, y, -lx, -ly) + 0.6 * run(x, y, -lx, 0)
                tot = up + dn
                t = up / tot if tot else 0.5
                k = mat
                if t > shade_at and tot >= 2.5:
                    k = mat + '_d'
                elif light and up < 1 and tot >= 4 and t < 0.2:
                    k = mat + '_l'
                self.g[y][x] = k

    def ellipse(self, cx, cy, rx, ry, mat, rot=0, **kw):
        c, s = math.cos(rot), math.sin(rot)
        def pred(x, y):
            dx, dy = x - cx, y - cy
            u, v = dx * c + dy * s, -dx * s + dy * c
            return (u / (rx + 0.4)) ** 2 + (v / (ry + 0.4)) ** 2 <= 1
        R = int(max(rx, ry)) + 2
        self.fill(pred, mat, (int(cx - R), int(cy - R), int(cx + R), int(cy + R)), **kw)
        return pred

    def capsule(self, pts, r, mat, r1=None, **kw):
        """Rubber-hose limb through joints pts, radius r (tapering to r1)."""
        r1 = r if r1 is None else r1
        segs = list(zip(pts[:-1], pts[1:]))
        n = len(segs)
        def pred(x, y):
            for i, ((xa, ya), (xb, yb)) in enumerate(segs):
                rr = r + (r1 - r) * (i + 0.5) / n
                if seg_dist(x, y, xa, ya, xb, yb) <= rr + 0.3:
                    return True
            return False
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        R = int(max(r, r1)) + 2
        self.fill(pred, mat, (int(min(xs)) - R, int(min(ys)) - R, int(max(xs)) + R, int(max(ys)) + R), **kw)
        return pred

    def poly(self, pts, mat, **kw):
        def pred(x, y):
            inside = False
            for i in range(len(pts)):
                (xa, ya), (xb, yb) = pts[i], pts[(i + 1) % len(pts)]
                if (ya > y) != (yb > y):
                    if x < xa + (y - ya) * (xb - xa) / (yb - ya):
                        inside = not inside
            return inside
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        self.fill(pred, mat, (int(min(xs)) - 1, int(min(ys)) - 1, int(max(xs)) + 1, int(max(ys)) + 1), **kw)
        return pred

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n):
            t = i / max(1, n - 1)
            self.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c)

    def arc(self, cx, cy, rx, ry, a0, a1, c):
        steps = int(max(rx, ry) * abs(a1 - a0) * 2) + 4
        for i in range(steps + 1):
            a = a0 + (a1 - a0) * i / steps
            self.px(cx + rx * math.cos(a), cy + ry * math.sin(a), c)

    def clip(self, pred):
        """Keep only pixels inside pred (used to keep clothes on a body)."""
        for y in range(self.h):
            for x in range(self.w):
                if self.g[y][x] is not None and not pred(x, y):
                    self.g[y][x] = None

    def outline(self, c='ink'):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.g[y][x] is None:
                    for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        if self.get(x + ox, y + oy) is not None:
                            add.append((x, y))
                            break
        for x, y in add:
            self.g[y][x] = c
        return self


class Sprite:
    def __init__(self, w=64, h=80):
        self.w, self.h = w, h
        self.layers = []

    def layer(self):
        L = Layer(self.w, self.h)
        self.layers.append(L)
        return L

    def flatten(self):
        out = Layer(self.w, self.h)
        for L in self.layers:
            for y in range(self.h):
                for x in range(self.w):
                    if L.g[y][x] is not None:
                        out.g[y][x] = L.g[y][x]
        return out


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def to_image(layer, scale=1):
    im = Image.new('RGBA', (layer.w, layer.h), (0, 0, 0, 0))
    p = im.load()
    for y in range(layer.h):
        for x in range(layer.w):
            k = layer.g[y][x]
            if k is not None:
                p[x, y] = hex2rgb(PALETTE[k]) + (255,)
    if scale != 1:
        im = im.resize((layer.w * scale, layer.h * scale), Image.NEAREST)
    return im
