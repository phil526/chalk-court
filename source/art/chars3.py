"""Chalk Court, 80s/16-bit cartoon pass. 64x80 frames, 3/4 view facing right.

Each character is a function of a pose: a dict of joint positions. Parts are
drawn back to front (far limbs, body, near limbs, head, face), each with its
own bold ink line, so overlaps read clearly like a cartoon cel.
"""
import math
from px3 import Sprite, Layer

POSES = {
    # Cute proportions: big head sitting low on a short, round body; short chubby limbs.
    'stand': dict(
        head=(31, 25), torso=(31, 53),
        near_arm=[(23, 48), (19.5, 53), (20, 57)], near_hand=(20, 59),
        far_arm=[(39, 48), (43, 52), (44, 56)], far_hand=(44.5, 58),
        near_leg=[(27, 60), (26.5, 65), (26, 68)], near_foot=(28, 72),
        far_leg=[(35, 60), (36, 65), (37, 68)], far_foot=(40, 71),
        ball=None),
    'dribble': dict(
        head=(33, 26), torso=(32, 52),
        near_arm=[(25, 47), (21, 53), (23, 59)], near_hand=(24, 61),
        far_arm=[(40, 46), (45, 50), (49, 48)], far_hand=(51, 47),
        near_leg=[(28, 59), (24, 64), (23, 68)], near_foot=(24, 72),
        far_leg=[(36, 59), (40, 64), (40, 68)], far_foot=(43, 71),
        ball=(23, 70)),
}


def limb(sp, pts, r, mat, r1=None):
    L = sp.layer()
    L.capsule(pts, r, mat, r1)
    L.outline()
    return L


def foot(sp, c, rx, ry, mat, sole=None, toe=None):
    L = sp.layer()
    L.ellipse(c[0], c[1], rx, ry, mat)
    if sole:
        for x in range(int(c[0] - rx) + 1, int(c[0] + rx) + 1):
            if L.get(x, int(c[1] + ry - 0.5)):
                L.px(x, c[1] + ry - 0.5, sole)
    if toe:
        L.ellipse(c[0] + rx * 0.55, c[1] - 0.3, rx * 0.38, ry * 0.75, toe)
    L.outline()
    return L


FACE = None   # None | 'happy' | 'dizzy' | 'fierce': expression used by eye() and mouth_grid()


def face_eye(L, cx, cy, rx, ry):
    """Expression eyes. Returns True when it drew the eye itself."""
    if FACE == 'happy':                       # closed, smiling eye: an upside-down U
        for k in (0, 0.7):
            L.arc(cx, cy + ry * 0.35 + k, rx * 0.95, ry * 0.55, math.pi * 1.05, math.pi * 1.95, 'ink')
        return True
    if FACE == 'dizzy':                       # white eye with a swirl
        L.ellipse(cx, cy, rx, ry, 'white', flat=True)
        n = 40
        for i in range(n):
            a = i / n * math.pi * 4
            r = 0.3 + (min(rx, ry) - 0.6) * i / n
            L.px(cx + r * math.cos(a), cy + r * math.sin(a) * ry / rx, 'ink')
        L.arc(cx, cy, rx + 1, ry + 1, 0, 6.29, 'ink')
        return True
    return False


def brow(L, cx, cy, rx, ry):
    if FACE == 'fierce':                      # determined brow slanting down toward the nose
        for k in (0, 1):
            L.line(cx - rx - 0.5, cy - ry - 1.5 + k, cx + rx + 0.5, cy - ry + 1 + k, 'ink')


def eye(L, cx, cy, rx, ry, look=(0.6, 0.8), pr=(2.0, 2.8), iris='black'):
    """Cute cartoon eye: white, a big dark pupil and two sparkles."""
    if face_eye(L, cx, cy, rx, ry):
        return
    if FACE == 'fierce':
        look = (look[0] + 0.6, look[1] - 0.2)
    pred = L.ellipse(cx, cy, rx, ry, 'white', flat=True)
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            if pred(x, y) and not pred(x + 1, y + 1):
                L.px(x, y, 'white_d')
    px_, py_ = cx + look[0], cy + look[1]
    pp = L.ellipse(px_, py_, pr[0], pr[1], iris, flat=True)
    if iris != 'black':                                           # darker centre on a coloured iris
        L.ellipse(px_ + 0.3, py_ + 0.4, pr[0] * 0.5, pr[1] * 0.55, 'black', flat=True)
    L.rect(px_ - pr[0] + 0.6, py_ - pr[1] + 0.8, px_ - pr[0] + 1.6, py_ - pr[1] + 1.8, 'white_l')
    L.px(px_ + pr[0] - 0.8, py_ + pr[1] - 1.2, 'white_l')
    L.arc(cx, cy, rx + 1, ry + 1, 0, 6.29, 'ink')
    if FACE == 'fierce':
        for y in range(int(cy - ry - 1), int(cy - ry * 0.25)):      # lid cut across the top
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if L.get(x, y) in ('white', 'white_d', 'white_l'):
                    L.px(x, y, None)
        brow(L, cx, cy, rx, ry)


MOUTHS = {'happy': ["IIIIII", "IWWWWI", "IRRRRI", ".IIII."], 'dizzy': ["I.I.I.", ".I.I.I"], 'fierce': ["IIIII", "IWIWI", "IIIII"]}


def mouth_grid(L, x0, y0, rows):
    if FACE in MOUTHS:
        rows = MOUTHS[FACE]
        x0 -= 1
    cmap = {'I': 'ink', 'R': 'pink_d', 'P': 'pink', 'W': 'white'}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch in cmap:
                L.px(x0 + c, y0 + r, cmap[ch])


def cheeks(L, pts):
    for (x, y) in pts:
        L.rect(x, y, x + 2, y, 'pink'); L.px(x + 1, y + 1, 'pink_d') if False else None
        L.px(x + 0.5, y - 1, 'pink_l') if False else None


def ball(sp, c):
    if not c:
        return
    L = sp.layer()
    L.ellipse(c[0], c[1], 5.5, 5.5, 'ball')
    L.arc(c[0], c[1], 5.5, 2.2, 0, 3.1416 * 2, 'ball_d')
    L.line(c[0], c[1] - 5.5, c[0], c[1] + 5.5, 'ball_d')
    L.px(c[0] - 2.5, c[1] - 3, 'ball_l'); L.px(c[0] - 3, c[1] - 2, 'ball_l')
    L.outline()


# ------------------------------------------------------------------ Pip

def pip(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head']
    tx, ty = P['torso']
    sp = Sprite()
    # far ear, behind everything
    limb(sp, [(hx + 10, hy - 10), (hx + 17, hy + 1), (hx + 18, hy + 12)], 4.4, 'fur', 3.4)
    # far arm + leg
    limb(sp, P['far_arm'], 3.4, 'fur', 3)
    L = sp.layer(); L.ellipse(*P['far_hand'], 3.8, 3.4, 'fur'); L.outline()
    limb(sp, P['far_leg'], 3.8, 'fur', 3.4)
    foot(sp, P['far_foot'], 7.5, 3.4, 'fur', toe=None)
    # body
    T = sp.layer()
    body = T.ellipse(tx, ty, 11, 9.5, 'fur')
    T.outline()
    D = sp.layer()                                      # dungarees: bib + trousers, clipped to the body
    D.ellipse(tx, ty + 4, 12, 8, 'blue')
    D.poly([(tx - 6, ty - 6), (tx + 6, ty - 6), (tx + 7, ty + 1), (tx - 7, ty + 1)], 'blue')
    D.clip(body)
    D.outline()
    S = sp.layer()                                      # straps, buttons, pocket, patch
    S.line(tx - 6, ty - 7, tx - 8, ty - 11, 'blue_d'); S.line(tx + 6, ty - 7, tx + 7, ty - 11, 'blue_d')
    S.px(tx - 5, ty - 6, 'yellow'); S.px(tx + 5, ty - 6, 'yellow')
    S.rect(tx - 3, ty - 3, tx + 3, ty - 3, 'blue_d'); S.rect(tx - 3, ty - 2, tx - 3, ty + 0, 'blue_d'); S.rect(tx + 3, ty - 2, tx + 3, ty + 0, 'blue_d')
    S.rect(tx + 3, ty + 5, tx + 7, ty + 8, 'red'); S.px(tx + 4, ty + 6, 'white'); S.px(tx + 6, ty + 7, 'white')
    # near leg with stripy sock, big foot
    L = limb(sp, P['near_leg'], 4, 'fur', 3.6)
    nl = P['near_leg']
    K = sp.layer()
    K.capsule([nl[1], nl[2]], 3.7, 'white', 3.5)
    for y in range(int(nl[1][1]), int(nl[2][1]) + 4, 2):
        for x in range(int(nl[2][0]) - 5, int(nl[2][0]) + 6):
            if K.get(x, y):
                K.px(x, y, 'red')
    K.outline()
    foot(sp, P['near_foot'], 8.5, 3.8, 'fur')
    F = sp.layer()
    for dx in (3, 6):
        F.line(P['near_foot'][0] + dx, P['near_foot'][1] - 1, P['near_foot'][0] + dx, P['near_foot'][1] + 1, 'ink')
    ball(sp, P['ball'])
    # near arm
    limb(sp, P['near_arm'], 3.6, 'fur', 3.2)
    L = sp.layer(); L.ellipse(*P['near_hand'], 4, 3.5, 'fur'); L.outline()
    L.line(P['near_hand'][0] - 1, P['near_hand'][1] + 1, P['near_hand'][0] + 1, P['near_hand'][1] + 1, 'ink')
    # head: big and round
    Hd = sp.layer()
    Hd.ellipse(hx, hy, 15.5, 14, 'fur')
    for (p, q) in [((hx - 2, hy - 13), (hx - 5, hy - 18)), ((hx + 2, hy - 13), (hx + 3, hy - 19))]:
        Hd.capsule([p, q], 1.9, 'fur', 0.9)
    Hd.outline()
    # near lop ear hanging over the side of the head
    E = sp.layer()
    E.capsule([(hx - 11, hy - 8), (hx - 16.5, hy + 3), (hx - 17, hy + 15)], 5, 'fur', 4.2)
    E.outline()
    E2 = sp.layer()
    E2.capsule([(hx - 11, hy - 5), (hx - 15.5, hy + 4), (hx - 16, hy + 13)], 2.3, 'pink', 2)
    # small muzzle, low on the face
    Fc = sp.layer()
    Fc.ellipse(hx + 3.5, hy + 7.5, 6, 4.2, 'cream')
    Fc.outline()
    Fe = sp.layer()
    eye(Fe, hx - 3.5, hy - 0.5, 4.2, 5.2, look=(0.8, 0.8), pr=(2.4, 3.2), iris='sky_d')
    eye(Fe, hx + 6.5, hy - 0.5, 3.6, 5.0, look=(0.6, 0.8), pr=(2.1, 3.0), iris='sky_d')
    Fe.ellipse(hx + 4.5, hy + 5.4, 1.8, 1.2, 'pink')                     # little button nose
    Fe.px(hx + 4, hy + 5, 'pink_l')
    mouth_grid(Fe, int(hx + 2), int(hy + 7), ["...I...", "...I...", ".IIRII.", "I.RPR.I"] if False else ["..I..", "I.I.I", ".I.I."])
    for (x, y) in ((hx - 8, hy + 6), (hx + 11, hy + 6)):                 # rosy cheeks
        Fe.ellipse(x, y, 1.8, 1.0, 'pink', flat=True)
    return sp


# ------------------------------------------------------------------ Juno

def juno(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head'][0], P['head'][1] + 5
    tx, ty = P['torso'][0], P['torso'][1]
    sp = Sprite()
    limb(sp, P['far_arm'], 3.6, 'green', 3.2)
    L = sp.layer(); L.ellipse(*P['far_hand'], 3.2, 3, 'skin'); L.outline()
    C = sp.layer(); fh = P['far_hand']                                   # chalk in the far hand
    C.capsule([(fh[0] + 1, fh[1] - 5), (fh[0] + 2, fh[1] - 1)], 1.3, 'yellow'); C.outline()
    limb(sp, P['far_leg'], 2.9, 'skin', 2.7)
    foot(sp, P['far_foot'], 8, 3.8, 'white', sole='red', toe='red')
    T = sp.layer()
    body = T.ellipse(tx, ty, 12, 9.5, 'green')
    T.outline()
    D = sp.layer()                                                       # hoodie pocket, hem, strings
    D.ellipse(tx + 1, ty + 4, 6.5, 3.5, 'green_d', light=False, flat=True)
    D.ellipse(tx + 1, ty + 3.5, 5.5, 2.5, 'green', light=False, flat=True)
    D.line(tx - 3, ty - 9, tx - 3, ty - 3, 'white'); D.line(tx + 4, ty - 9, tx + 4, ty - 3, 'white')
    D.px(tx - 3, ty - 2, 'grey'); D.px(tx + 4, ty - 2, 'grey')
    Sh = sp.layer()                                                      # shorts
    Sh.ellipse(tx, ty + 8, 10, 3.8, 'blue')
    Sh.px(tx, ty + 10, 'ink'); Sh.px(tx, ty + 11, 'ink')
    Sh.outline()
    limb(sp, P['near_leg'], 3, 'skin', 2.8)
    nl = P['near_leg']
    So = sp.layer(); So.capsule([nl[2], (nl[2][0], nl[2][1] + 1)], 2.8, 'white'); So.outline()
    foot(sp, P['near_foot'], 9, 4.2, 'white', sole='red', toe='red')
    F = sp.layer(); nf = P['near_foot']
    F.line(nf[0] - 3, nf[1] - 3, nf[0] + 1, nf[1] - 3, 'grey'); F.px(nf[0] - 1, nf[1] - 2, 'grey')  # laces
    ball(sp, P['ball'])
    limb(sp, P['near_arm'], 3.8, 'green', 3.3)
    L = sp.layer(); L.ellipse(*P['near_hand'], 3.4, 3.2, 'skin'); L.outline()
    # head
    Hd = sp.layer()
    Hd.ellipse(hx, hy, 13.5, 12.5, 'skin')
    Hd.ellipse(hx - 12.5, hy + 2, 2.4, 3, 'skin')                         # near ear
    Hd.outline()
    Hr = sp.layer()                                                      # hair sticking out under the beanie
    Hr.capsule([(hx - 10, hy - 8), (hx - 14, hy - 2), (hx - 13, hy + 1)], 2.6, 'hair', 1.2)
    Hr.capsule([(hx + 10, hy - 8), (hx + 14, hy - 3)], 2.3, 'hair', 1)
    Hr.capsule([(hx - 5, hy - 8), (hx - 6.5, hy - 5.5)], 2.0, 'hair', 1)
    Hr.capsule([(hx + 1, hy - 8), (hx + 1.5, hy - 6)], 1.8, 'hair', 0.9)
    Hr.outline()
    B = sp.layer()                                                       # the big beanie
    B.ellipse(hx + 0.5, hy - 15, 16.5, 10.5, 'yellow')
    for (x, y) in [(hx - 8, hy - 17), (hx - 3, hy - 20), (hx + 3, hy - 19), (hx + 8, hy - 15), (hx - 6, hy - 12), (hx + 1, hy - 14), (hx + 7, hy - 21)]:
        B.px(x, y, 'yellow_d'); B.px(x + 1, y + 1, 'yellow_d')
    B.outline()
    Bb = sp.layer()
    Bb.capsule([(hx - 15, hy - 9), (hx + 16, hy - 9)], 3.4, 'yellow')
    for x in range(int(hx - 16), int(hx + 18), 2):
        for y in range(int(hy - 12), int(hy - 5)):
            if Bb.get(x, y) == 'yellow':
                Bb.px(x, y, 'yellow_d')
    Bb.outline()
    Pp = sp.layer()
    Pp.ellipse(hx + 2, hy - 26, 4.6, 4, 'red')
    for (x, y) in [(hx, hy - 28), (hx + 3, hy - 27), (hx + 1, hy - 25)]:
        Pp.px(x, y, 'red_l')
    Pp.outline()
    Fe = sp.layer()
    ey = hy + 2
    eye(Fe, hx - 3.5, ey, 3.0, 4.1, look=(0.6, 0.7), pr=(1.9, 2.6), iris='hair')
    eye(Fe, hx + 7, ey, 2.7, 3.9, look=(0.4, 0.7), pr=(1.7, 2.5), iris='hair')
    Fe.px(hx + 2.5, hy + 6.5, 'skin_d')                                                            # tiny nose
    mouth_grid(Fe, int(hx), int(hy + 8.5), ["IIIII", "IRRRI", ".IPI."])                     # small open smile
    for (x, y) in ((hx - 8.5, hy + 7), (hx + 10.5, hy + 7)):                                      # rosy cheeks
        Fe.ellipse(x, y, 1.8, 1.0, 'pink', flat=True)
    return sp



# ------------------------------------------------------------------ shared helpers for the rest of the cast

def far_side(sp, P, arm, hand, leg, foot_mat, arm_r=3.4, leg_r=3.0, foot_kw=None):
    limb(sp, P['far_arm'], arm_r, arm, arm_r - 0.4)
    L = sp.layer(); L.ellipse(*P['far_hand'], 3.4, 3.1, hand); L.outline()
    limb(sp, P['far_leg'], leg_r, leg, leg_r - 0.2)
    foot(sp, P['far_foot'], 7.5, 3.6, foot_mat, **(foot_kw or {}))


def near_side_legs(sp, P, leg, foot_mat, leg_r=3.0, foot_kw=None, sock=None):
    limb(sp, P['near_leg'], leg_r, leg, leg_r - 0.2)
    if sock:
        nl = P['near_leg']
        S = sp.layer(); S.capsule([nl[1], nl[2]], leg_r + 0.2, sock[0], leg_r)
        for y in range(int(nl[1][1]) + 1, int(nl[2][1]) + 3, 2):
            for x in range(int(min(nl[1][0], nl[2][0])) - 5, int(max(nl[1][0], nl[2][0])) + 6):
                if S.get(x, y) and len(sock) > 1:
                    S.px(x, y, sock[1])
        S.outline()
    foot(sp, P['near_foot'], 8.5, 4, foot_mat, **(foot_kw or {}))


def near_arm(sp, P, arm, hand, arm_r=3.6):
    limb(sp, P['near_arm'], arm_r, arm, arm_r - 0.4)
    L = sp.layer(); L.ellipse(*P['near_hand'], 3.6, 3.3, hand); L.outline()


def kid_face(sp, hx, hy, iris='hair', mouth='open'):
    Fe = sp.layer()
    ey = hy + 2
    eye(Fe, hx - 3.5, ey, 3.0, 4.1, look=(0.6, 0.7), pr=(1.9, 2.6), iris=iris)
    eye(Fe, hx + 7, ey, 2.7, 3.9, look=(0.4, 0.7), pr=(1.7, 2.5), iris=iris)
    Fe.px(hx + 2.5, hy + 6.5, 'skin_d' if iris != 'black' else 'skin2_d')
    if mouth == 'open':
        mouth_grid(Fe, int(hx), int(hy + 8.5), ["IIIII", "IRRRI", ".IPI."])
    else:
        mouth_grid(Fe, int(hx), int(hy + 8.5), ["I...I", ".III."])
    for (x, y) in ((hx - 8.5, hy + 7), (hx + 10.5, hy + 7)):
        Fe.ellipse(x, y, 1.8, 1.0, 'pink', flat=True)
    return Fe


# ------------------------------------------------------------------ Bramble

def bramble(pose='stand'):
    import math
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head']
    tx, ty = P['torso']
    sp = Sprite()
    # spiky back: fans of spines around the back of the head and down the back
    Sp = sp.layer()
    def fan(cx, cy, a0, a1, n, ro, ri, sy=1.0):
        pts = [(cx, cy)]
        tips = []
        for i in range(n * 2 + 1):
            a = math.radians(a0 + (a1 - a0) * i / (n * 2))
            r = ro if i % 2 else ri
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a) * sy))
            if i % 2:
                tips.append(a)
        Sp.poly(pts, 'spine')
        for a in tips:
            Sp.px(cx + (ro - 1.5) * math.cos(a), cy + (ro - 1.5) * math.sin(a) * sy, 'cream')
            for t in (ri - 3, ri):
                Sp.px(cx + t * math.cos(a), cy + t * math.sin(a) * sy, 'spine_d')
    fan(hx - 1, hy + 1, 120, 330, 7, 21, 14, 0.95)
    fan(tx - 3, ty - 3, 110, 230, 3, 17, 11)
    Sp.outline()
    far_side(sp, P, 'fur', 'fur', 'fur', 'green', foot_kw=dict(sole='white'))
    T = sp.layer(); body = T.ellipse(tx, ty, 11, 9.5, 'orange'); T.outline()
    V = sp.layer()                                                      # vest number 7
    for (x, y) in [(tx - 1, ty - 4), (tx, ty - 4), (tx + 1, ty - 4), (tx + 2, ty - 4), (tx + 2, ty - 3), (tx + 1, ty - 2), (tx + 1, ty - 1), (tx, ty), (tx, ty + 1)]:
        V.px(x, y, 'white')
    Sh = sp.layer(); Sh.ellipse(tx, ty + 7.5, 10, 3.6, 'blue'); Sh.px(tx, ty + 9.5, 'ink'); Sh.px(tx, ty + 10.5, 'ink'); Sh.outline()
    near_side_legs(sp, P, 'fur', 'green', foot_kw=dict(sole='white'))
    ball(sp, P['ball'])
    near_arm(sp, P, 'fur', 'fur', 3.4)
    W = sp.layer(); nh = P['near_hand']; W.rect(nh[0] - 3, nh[1] - 5, nh[0] + 3, nh[1] - 4, 'green')   # wristband
    # head: round tan face with a pointy snout to the right
    Hd = sp.layer()
    Hd.ellipse(hx + 1, hy + 1, 13, 12, 'fur')
    Hd.ellipse(hx + 10.5, hy + 6.5, 5.5, 3.6, 'fur')
    Hd.ellipse(hx + 3, hy - 10, 3, 3, 'fur')                            # ear
    Hd.outline()
    Hd2 = sp.layer(); Hd2.ellipse(hx + 3, hy - 10, 1.4, 1.4, 'pink', flat=True)
    Fr = sp.layer()                                                     # spiky fringe over the forehead
    for (x0, w) in [(hx - 9, 5), (hx - 4, 5), (hx + 1, 4)]:
        Fr.poly([(x0, hy - 11), (x0 + w, hy - 11), (x0 + w * 0.6, hy - 4)], 'spine')
    Fr.outline()
    Fe = sp.layer()
    eye(Fe, hx - 2, hy + 1, 3.4, 4.4, look=(0.8, 0.7), pr=(2.1, 2.8))
    eye(Fe, hx + 7, hy + 1, 3.0, 4.2, look=(0.6, 0.7), pr=(1.9, 2.7))
    Fe.ellipse(hx + 15, hy + 5.5, 1.9, 1.6, 'black', flat=True); Fe.px(hx + 14.5, hy + 4.8, 'grey')   # nose
    mouth_grid(Fe, int(hx + 8), int(hy + 8.5), ["I...I", ".III."])
    for (x, y) in ((hx - 6.5, hy + 7), (hx + 12, hy + 9.5)):
        Fe.ellipse(x, y, 1.6, 0.9, 'pink', flat=True)
    return sp


# ------------------------------------------------------------------ Moss

def moss(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head']
    tx, ty = P['torso']
    sp = Sprite()
    limb(sp, P['far_arm'], 3.6, 'purple', 3.2)
    L = sp.layer(); fh = P['far_hand']; L.ellipse(fh[0], fh[1], 4.4, 3.6, 'pink')
    for i in range(3):
        L.px(fh[0] - 2 + i * 2, fh[1] + 3.8, 'white')
    L.outline()
    limb(sp, P['far_leg'], 3.2, 'mole', 3)
    foot(sp, P['far_foot'], 7, 3.4, 'pink')
    T = sp.layer(); body = T.ellipse(tx, ty, 12.5, 10, 'purple'); T.outline()
    St = sp.layer()                                                      # jumper stripes
    for y in (ty - 1, ty + 2):
        for x in range(int(tx - 13), int(tx + 13)):
            if body(x, y):
                St.px(x, y, 'white')
    near_side_legs(sp, P, 'mole', 'pink', leg_r=3.2)
    ball(sp, P['ball'])
    limb(sp, P['near_arm'], 3.8, 'purple', 3.4)
    L = sp.layer(); nh = P['near_hand']; L.ellipse(nh[0], nh[1], 4.8, 3.8, 'pink')
    for i in range(3):
        L.px(nh[0] - 2 + i * 2, nh[1] + 4, 'white')
    L.outline()
    Hd = sp.layer()
    Hd.ellipse(hx, hy + 1, 15, 13.5, 'mole')
    for (x, y) in [(hx - 1, hy - 13), (hx + 1, hy - 14), (hx + 2, hy - 13)]:
        Hd.px(x, y, 'mole')
    Hd.outline()
    Sh = sp.layer()                                                      # velvet sheen
    for (x, y) in [(hx - 8, hy - 7), (hx - 7, hy - 8), (hx - 6, hy - 9), (hx - 9, hy - 6)]:
        Sh.px(x, y, 'mole_l')
    Mz = sp.layer(); Mz.ellipse(hx + 3, hy + 9.5, 7, 4.2, 'cream'); Mz.outline()
    Fe = sp.layer()
    for (ex, rx) in ((hx - 4, 3.4), (hx + 6, 3.0)):                     # sleepy half-closed eyes
        if face_eye(Fe, ex, hy + 1, rx, 2.6):
            continue
        if FACE == 'fierce':
            Fe.ellipse(ex, hy + 1.5, rx, 1.6, 'white', flat=True); Fe.ellipse(ex + 1, hy + 1.8, 1.3, 1.1, 'black', flat=True)
            continue
        Fe.ellipse(ex, hy + 1, rx, 2.2, 'white', flat=True)
        Fe.rect(ex - rx, hy + 0, ex + rx, hy + 0, 'ink')
        Fe.ellipse(ex + 0.5, hy + 2, 1.4, 1.2, 'black', flat=True)
        Fe.px(ex - 0.3, hy + 1.5, 'white_l')
    G = sp.layer()                                                       # round gold glasses
    for (ex, r) in ((hx - 4, 5.2), (hx + 6, 4.8)):
        G.arc(ex, hy + 1, r, r, 0, 6.29, 'yellow_d')
        G.arc(ex, hy + 1, r - 0.6, r - 0.6, 3.6, 4.6, 'white')
    G.line(hx + 0.5, hy, hx + 1.5, hy, 'yellow_d')
    if FACE == 'fierce':
        for (ex, r) in ((hx - 4, 5.2), (hx + 6, 4.8)):
            G.line(ex - r, hy - r - 1, ex + r, hy - r + 2, 'ink')
    Ns = sp.layer()
    Ns.ellipse(hx + 3.5, hy + 7.5, 3.4, 2.4, 'pink')                     # big pink nose
    Ns.px(hx + 2.5, hy + 6.5, 'pink_l'); Ns.px(hx + 2, hy + 7, 'pink_l')
    Ns.outline()
    mouth_grid(Ns, int(hx + 1.5), int(hy + 11), ["I...I", ".III."])
    for (x, y) in ((hx - 9, hy + 7), (hx + 13, hy + 7)):
        Fe.ellipse(x, y, 1.8, 1.0, 'pink', flat=True)
    return sp


# ------------------------------------------------------------------ Rafi

def rafi(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head'][0], P['head'][1] + 5
    tx, ty = P['torso']
    sp = Sprite()
    far_side(sp, P, 'skin2', 'skin2', 'skin2', 'orange', arm_r=3.0, leg_r=2.8, foot_kw=dict(sole='white'))
    T = sp.layer(); body = T.ellipse(tx, ty, 11, 9.5, 'sky'); T.outline()
    V = sp.layer()
    V.arc(tx, ty - 9, 5, 3, 0.2, 2.9, 'white')                           # neck trim
    for (x, y) in [(tx - 2, ty - 4), (tx - 2, ty - 3), (tx - 2, ty - 2), (tx - 2, ty - 1), (tx - 2, ty), (tx - 3, ty - 3),
                   (tx + 2, ty - 4), (tx + 2, ty - 3), (tx + 2, ty - 2), (tx + 2, ty - 1), (tx + 2, ty), (tx + 1, ty - 3)]:
        V.px(x, y, 'white')                                              # number 11
    Sh = sp.layer(); Sh.ellipse(tx, ty + 7.5, 10.5, 4, 'white')
    for y in range(int(ty + 4), int(ty + 12)):
        Sh.px(tx - 9, y, 'sky'); Sh.px(tx + 9, y, 'sky')
    Sh.px(tx, ty + 10, 'ink'); Sh.px(tx, ty + 11, 'ink'); Sh.outline()
    near_side_legs(sp, P, 'skin2', 'orange', leg_r=2.8, foot_kw=dict(sole='white'), sock=('white', 'sky'))
    ball(sp, P['ball'])
    near_arm(sp, P, 'skin2', 'skin2', 3.2)
    W = sp.layer(); nh = P['near_hand']; W.rect(nh[0] - 3, nh[1] - 5, nh[0] + 3, nh[1] - 4, 'yellow')
    Hd = sp.layer()
    Hd.ellipse(hx, hy, 13.5, 12.5, 'skin2')
    Hd.ellipse(hx - 12.5, hy + 2, 2.4, 3, 'skin2')
    Hd.outline()
    Hr = sp.layer()                                                      # big curly hair
    for (dx, dy, r) in [(-9, -9, 6), (-3, -13, 6.5), (4, -13, 6.5), (10, -9, 5.5), (-12, -3, 4.5), (13, -4, 4), (0, -7, 6)]:
        Hr.ellipse(hx + dx, hy + dy, r, r * 0.9, 'hair')
    for (dx, dy) in [(-10, -11), (-4, -16), (3, -16), (9, -12), (-13, -5), (-6, -10), (1, -11), (7, -9)]:
        Hr.px(hx + dx, hy + dy, 'hair_l'); Hr.px(hx + dx + 1, hy + dy, 'hair_l')
    Hr.outline()
    kid_face(sp, hx, hy, iris='hair', mouth='smile')
    return sp


# ------------------------------------------------------------------ Tess

def tess(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head'][0], P['head'][1] + 5
    tx, ty = P['torso']
    sp = Sprite()
    Bn = sp.layer()                                                      # space buns behind the head
    for (dx, dy) in ((-11, -12), (11, -13)):
        Bn.ellipse(hx + dx, hy + dy, 6, 5.5, 'hair')
        Bn.arc(hx + dx, hy + dy, 3, 2.6, 3.5, 5.8, 'hair_d')
    Bn.outline()
    far_side(sp, P, 'red', 'skin', 'skin', 'yellow', arm_r=3.4, leg_r=2.8, foot_kw=dict(sole='white'))
    T = sp.layer(); body = T.ellipse(tx, ty, 11.5, 9.5, 'red'); T.outline()
    St = sp.layer(); St.poly([(tx + 1, ty - 6), (tx + 2.6, ty - 2), (tx + 6, ty - 1.6), (tx + 3.2, ty + 0.6), (tx + 4, ty + 4.2), (tx + 1, ty + 2),
                              (tx - 2, ty + 4.2), (tx - 1.2, ty + 0.6), (tx - 4, ty - 1.6), (tx - 0.6, ty - 2)], 'yellow'); St.outline()
    Sh = sp.layer(); Sh.ellipse(tx, ty + 7.5, 10, 3.8, 'purple'); Sh.px(tx, ty + 9.5, 'ink'); Sh.px(tx, ty + 10.5, 'ink'); Sh.outline()
    near_side_legs(sp, P, 'skin', 'yellow', leg_r=2.9, foot_kw=dict(sole='white'))
    Kp = sp.layer(); nl = P['near_leg']; Kp.ellipse(nl[1][0], nl[1][1] - 0.5, 3, 1.8, 'sky'); Kp.outline()   # knee pad
    ball(sp, P['ball'])
    near_arm(sp, P, 'red', 'skin', 3.6)
    Pl = sp.layer(); na = P['near_arm']; Pl.rect(na[1][0] - 1, na[1][1] + 2, na[1][0] + 1, na[1][1] + 3, 'white')   # plaster
    Hd = sp.layer()
    Hd.ellipse(hx, hy, 13.5, 12.5, 'skin')
    Hd.ellipse(hx - 12.5, hy + 2, 2.4, 3, 'skin')
    Hd.outline()
    Hr = sp.layer()                                                      # hair cap + fringe
    Hr.ellipse(hx + 0.5, hy - 6, 14, 8, 'hair')
    Hr.capsule([(hx - 13, hy - 5), (hx - 13.5, hy + 4)], 2.6, 'hair', 2)
    for x0 in range(int(hx - 9), int(hx + 12), 4):
        Hr.poly([(x0, hy - 4), (x0 + 4, hy - 4), (x0 + 1.5, hy + 0)], 'hair')
    for (dx, dy) in [(-6, -10), (-1, -12), (4, -11), (9, -8)]:
        Hr.px(hx + dx, hy + dy, 'hair_l'); Hr.px(hx + dx + 1, hy + dy, 'hair_l')
    Hr.outline()
    Ti = sp.layer()
    for (dx, dy) in ((-7, -11), (7, -12)):
        Ti.rect(hx + dx - 1, hy + dy - 1, hx + dx + 1, hy + dy + 1, 'green')
    Ti.outline()
    Fe = kid_face(sp, hx, hy, iris='hair', mouth='open')
    for (dx, dy) in [(-9, 6), (-7, 7), (-8, 8.5), (10, 6), (12, 7), (11, 8.5)]:
        Fe.px(hx + dx, hy + dy, 'skin_d')                                # freckles
    return sp


# ------------------------------------------------------------------ Fen (hidden, Burrow Bunch)

def fen(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head']
    tx, ty = P['torso']
    sp = Sprite()
    Tl = sp.layer()                                                     # big bushy tail behind
    tail = Tl.capsule([(tx - 6, ty + 5), (tx - 15, ty + 1), (tx - 20, ty - 10)], 6.5, 'orange', 4)
    Tl.outline()
    Tt = sp.layer(); Tt.ellipse(tx - 21, ty - 13, 5, 5, 'white', flat=True); Tt.clip(tail)
    far_side(sp, P, 'orange', 'black', 'orange', 'black', foot_kw=dict(sole='white'))
    T = sp.layer(); body = T.ellipse(tx, ty, 11, 9.5, 'green'); T.outline()
    V = sp.layer()                                                      # vest number 3
    for (x, y) in [(tx - 1, ty - 4), (tx, ty - 4), (tx + 1, ty - 4), (tx + 2, ty - 3), (tx + 1, ty - 2), (tx, ty - 2),
                   (tx + 2, ty - 1), (tx + 2, ty), (tx + 1, ty + 1), (tx, ty + 1), (tx - 1, ty + 1)]:
        V.px(x, y, 'yellow')
    V.arc(tx, ty - 9, 5, 3, 0.2, 2.9, 'yellow')
    Sh = sp.layer(); Sh.ellipse(tx, ty + 7.5, 10, 3.6, 'blue'); Sh.px(tx, ty + 9.5, 'ink'); Sh.px(tx, ty + 10.5, 'ink'); Sh.outline()
    near_side_legs(sp, P, 'orange', 'black', foot_kw=dict(sole='white'))
    ball(sp, P['ball'])
    near_arm(sp, P, 'orange', 'black', 3.4)
    Hd = sp.layer()                                                     # head, snout, tall pointy ears
    a = Hd.ellipse(hx + 1, hy + 1, 13.5, 12, 'orange')
    b = Hd.ellipse(hx + 11, hy + 7, 6.5, 3.8, 'orange')
    Hd.poly([(hx + 2, hy - 8), (hx + 11, hy - 9), (hx + 9, hy - 22)], 'orange')
    Hd.poly([(hx - 11, hy - 5), (hx - 2, hy - 10), (hx - 10, hy - 21)], 'orange')
    Hd.outline()
    In = sp.layer()
    In.poly([(hx + 5, hy - 10), (hx + 9, hy - 10), (hx + 8.5, hy - 17)], 'black', flat=True)
    In.poly([(hx - 8, hy - 8), (hx - 4, hy - 10), (hx - 8.5, hy - 16)], 'black', flat=True)
    Mz = sp.layer()                                                     # cream cheeks and muzzle
    Mz.ellipse(hx + 9, hy + 9, 8, 4, 'cream', flat=True); Mz.ellipse(hx - 5, hy + 9, 5.5, 3.6, 'cream', flat=True)
    Mz.clip(lambda x, y: a(x, y) or b(x, y))
    Fe = sp.layer()
    eye(Fe, hx - 2.5, hy + 0.5, 3.4, 4.4, look=(0.8, 0.7), pr=(2.1, 2.8), iris='green_d')
    eye(Fe, hx + 6.5, hy + 0.5, 3.0, 4.2, look=(0.6, 0.7), pr=(1.9, 2.7), iris='green_d')
    Fe.ellipse(hx + 16.5, hy + 6, 2, 1.7, 'black', flat=True); Fe.px(hx + 16, hy + 5.2, 'grey')
    mouth_grid(Fe, int(hx + 9), int(hy + 9), ["I...I", ".III."])
    for (x, y) in ((hx - 7, hy + 6.5), (hx + 12.5, hy + 3.5)):
        Fe.ellipse(x, y, 1.6, 0.9, 'pink', flat=True)
    return sp


# ------------------------------------------------------------------ Ziggy (hidden, Chalk Gang)

def ziggy(pose='stand'):
    P = POSES[pose] if isinstance(pose, str) else pose
    hx, hy = P['head'][0], P['head'][1] + 5
    tx, ty = P['torso']
    sp = Sprite()
    far_side(sp, P, 'orange', 'skin', 'skin', 'purple', arm_r=3.2, leg_r=2.8, foot_kw=dict(sole='white'))
    T = sp.layer(); body = T.ellipse(tx, ty, 11.5, 9.5, 'orange'); T.outline()
    St = sp.layer()                                                     # lightning bolt on the tee
    St.poly([(tx + 1, ty - 7), (tx - 4, ty + 0), (tx - 0.5, ty + 0), (tx - 2, ty + 5), (tx + 4, ty - 2), (tx + 0.5, ty - 2), (tx + 2.5, ty - 7)], 'yellow')
    St.outline()
    Sh = sp.layer(); Sh.ellipse(tx, ty + 7.5, 10, 3.8, 'black'); Sh.px(tx, ty + 9.5, 'grey_d'); Sh.outline()
    near_side_legs(sp, P, 'skin', 'purple', leg_r=2.9, foot_kw=dict(sole='white'), sock=('white', 'white'))
    ball(sp, P['ball'])
    near_arm(sp, P, 'orange', 'skin', 3.6)
    Hd = sp.layer()
    Hd.ellipse(hx, hy, 13.5, 12.5, 'skin')
    Hd.ellipse(hx - 12.5, hy + 2, 2.4, 3, 'skin')
    Hd.outline()
    Hr = sp.layer()                                                     # short hair poking out
    for x0 in range(int(hx - 2), int(hx + 12), 4):
        Hr.poly([(x0, hy - 6), (x0 + 4, hy - 6), (x0 + 2.5, hy - 1.5)], 'hair')
    Hr.capsule([(hx - 11, hy - 5), (hx - 12, hy - 1)], 2.0, 'hair', 1.6)
    Hr.outline()
    Cp = sp.layer()                                                     # backwards cap, brim to the back
    Cp.ellipse(hx + 0.5, hy - 8, 14.5, 8, 'red')
    Cp.capsule([(hx - 12, hy - 7), (hx - 21, hy - 5)], 3, 'red', 2.2)
    Cp.outline()
    Cb = sp.layer(); Cb.rect(hx - 1, hy - 16, hx + 1, hy - 15, 'white'); Cb.line(hx - 13, hy - 5, hx - 20, hy - 3, 'red_d')
    Hp = sp.layer()                                                     # headphones round the neck
    Hp.arc(tx + 0.5, ty - 10, 7.5, 3.5, 0.1, 3.0, 'black')
    Hp.ellipse(tx - 7, ty - 9, 2.8, 3, 'purple'); Hp.ellipse(tx + 8, ty - 9, 2.8, 3, 'purple')
    Hp.outline()
    Fe = kid_face(sp, hx, hy, iris='hair', mouth='open')
    return sp


CHARACTERS = [('Pip', pip), ('Juno', juno)]
CAST = [('Pip', pip), ('Bramble', bramble), ('Moss', moss), ('Juno', juno), ('Rafi', rafi), ('Tess', tess), ('Fen', fen), ('Ziggy', ziggy)]
