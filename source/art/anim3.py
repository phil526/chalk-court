"""Chalk Court animation poses. Every frame is a joint dict built from a few
targets (body offset, hand and foot positions); elbows and knees are solved
so the rubber-hose limbs bend naturally. Same character code draws them all."""
import math
from chars3 import POSES, CAST, ball

def bend(a, b, amt, side=1):
    """Middle joint between a and b, pushed sideways by amt (side=+1 bends forward/right)."""
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L          # perpendicular
    if nx * side < 0:
        nx, ny = -nx, -ny
    return (mx + nx * amt, my + ny * amt)

def pose(bx=0, by=0, hd=(0, 0), nh=(20, 59), fh=(44.5, 58), nf=(28, 72), ff=(40, 71),
         knee=1.0, elbow=1.5, arm_side=(-1, 1), ball_at=None, ball_front=None):
    tx, ty = 31 + bx, 53 + by
    P = dict(head=(31 + bx + hd[0], 25 + by + hd[1]), torso=(tx, ty))
    for key, sh, hand, side in (('near', (tx - 8, ty - 5), nh, arm_side[0]), ('far', (tx + 8, ty - 5), fh, arm_side[1])):
        wrist = (hand[0], hand[1] - 2)
        P[key + '_arm'] = [sh, bend(sh, wrist, elbow, side), wrist]
        P[key + '_hand'] = hand
    for key, hip, f, off in (('near', (tx - 4, ty + 7), nf, (-2, -4)), ('far', (tx + 4, ty + 7), ff, (-3, -3))):
        ank = (f[0] + off[0], f[1] + off[1])
        if ank[1] - hip[1] < 3:
            ank = (ank[0], hip[1] + 3)
        P[key + '_leg'] = [hip, bend(hip, ank, knee, 1), ank]
        P[key + '_foot'] = f
    P['ball'] = ball_at
    P['_front'] = ball_front
    return P

def run_frames(n=8, dribble=False):
    out = []
    for i in range(n):
        t = i / n * 2 * math.pi
        s, c = math.sin(t), math.cos(t)
        bob = -1.5 * abs(math.sin(t))                   # up on the passing positions
        nf = (32 + 9 * s, 72 - max(0, 5 * c))           # near foot forward/back, lifts on the way through
        ff = (35 - 9 * s, 71 - max(0, -5 * c))
        nh = (27 - 8 * s, 58 + bob - 2 * abs(s))         # arms swing opposite the legs
        fh = (37 + 8 * s, 57 + bob - 2 * abs(s))
        if dribble:
            # two bounces per stride: hand pats the ball out in front
            k = i % 4
            by_ = [52, 61, 66, 60][k]
            nh = (40, min(60, by_ - 7) + bob)
            out.append(pose(bx=2, by=bob, hd=(3, 1), nh=nh, fh=fh, nf=nf, ff=ff, knee=2.6, elbow=1.5,
                            arm_side=(1, -1 if s < 0 else 1), ball_at=(44, by_)))
        else:
            out.append(pose(bx=2, by=bob, hd=(3, 1), nh=nh, fh=fh, nf=nf, ff=ff, knee=2.6, elbow=2.5,
                            arm_side=(1 if s < 0 else -1, -1 if s < 0 else 1)))
    return out

def skid_frames():
    return [L(pose(bx=-3, by=2, hd=(-3, 0), nh=(16, 48), fh=(30, 44), nf=(42, 72), ff=(30, 71), knee=1.5, elbow=-1.5), 0)]

def catch_frames():
    return [
        L(pose(bx=1, hd=(1, 0), nh=(47, 50), fh=(51, 47), nf=(26, 72), ff=(40, 71), knee=1.5, elbow=0.5), 0),
        L(pose(by=1, hd=(1, 1), nh=(38, 55), fh=(43, 53), nf=(26, 72), ff=(40, 71), knee=2, elbow=1, ball_at=(41, 51)), 0),
    ]

def taunt_frames():
    # spin the ball on one finger, other hand on the hip, little hop
    out = []
    for i, (by, lift) in enumerate([(0, 0), (1, 0), (-1, 3), (0, 0)]):
        out.append(L(pose(by=by, hd=(0, 0), nh=(21, 52), fh=(45, 22 + by), nf=(27, 72), ff=(38, 71), knee=1, elbow=-4 if True else 0,
                          arm_side=(-1, 1), ball_at=(45, 11 + by)), lift))
    return out

def dribble_frames():
    out = []
    for i, (bh, hand) in enumerate([(52, 58), (60, 61), (70, 61), (60, 59)]):
        out.append(pose(bx=1, by=-1 + (i == 2), hd=(2, 1), nh=(22, hand), fh=(48, 49), nf=(24, 72), ff=(43, 71),
                        knee=2.2, elbow=2, ball_at=(21, bh)))
    return out

def L(P, lift):
    P['_lift'] = lift          # jump height in pixels: the game lifts the sprite, the shadow stays on the floor
    return P

# Air poses keep the body in the frame and tuck the feet up; the jump itself is the lift.
def shoot_frames():
    return [
        L(pose(by=3, hd=(1, 1), nh=(31, 52), fh=(38, 51), nf=(25, 72), ff=(40, 71), knee=3.2, ball_front=(35, 48)), 0),   # crouch
        L(pose(by=-1, hd=(1, 0), nh=(40, 36), fh=(46, 34), nf=(29, 70), ff=(38, 70), knee=1.5, ball_front=(44, 30)), 4),  # rise
        L(pose(by=-1, hd=(1, -1), nh=(44, 24), fh=(51, 22), nf=(28, 68), ff=(37, 68), knee=2.5, elbow=-1, ball_front=(50, 15)), 12),  # set at the top
        L(pose(by=-1, hd=(2, -1), nh=(47, 22), fh=(55, 21), nf=(28, 68), ff=(37, 68), knee=2.5, elbow=-1, ball_front=(58, 9)), 14),  # release
        L(pose(by=0, hd=(2, 0), nh=(48, 27), fh=(55, 28), nf=(28, 70), ff=(38, 70), knee=1.5, elbow=-1), 6),     # follow-through
    ]

def pass_frames():
    return [
        L(pose(bx=-1, hd=(-1, 0), nh=(31, 53), fh=(38, 52), nf=(24, 72), ff=(41, 71), knee=2, ball_front=(35, 50)), 0),
        L(pose(bx=2, hd=(2, 0), nh=(47, 49), fh=(50, 50), nf=(26, 72), ff=(44, 71), knee=2, elbow=0.5, ball_front=(53, 48)), 0),
        L(pose(bx=3, hd=(3, 1), nh=(49, 52), fh=(51, 53), nf=(27, 72), ff=(45, 71), knee=2, elbow=0.5), 0),
    ]

def block_frames():
    return [
        L(pose(by=2, nh=(16, 46), fh=(47, 45), nf=(24, 72), ff=(42, 71), knee=3, elbow=-2), 0),
        L(pose(by=-1, nh=(11, 26), fh=(52, 24), nf=(28, 68), ff=(37, 68), knee=2.5, elbow=-2), 10),
        L(pose(by=-1, hd=(0, -1), nh=(12, 17), fh=(51, 15), nf=(28, 67), ff=(37, 67), knee=2.5, elbow=-1), 16),
    ]

def celebrate_frames():
    return [
        L(pose(by=2, nh=(17, 44), fh=(46, 43), nf=(26, 72), ff=(38, 71), knee=3, elbow=-2), 0),
        L(pose(by=-1, hd=(0, -1), nh=(10, 22), fh=(53, 21), nf=(27, 68), ff=(37, 68), knee=2, elbow=-2), 9),
        L(pose(by=-1, hd=(0, -2), nh=(9, 16), fh=(54, 15), nf=(24, 66), ff=(40, 67), knee=3, elbow=-2), 13),
        L(pose(by=0, nh=(11, 24), fh=(52, 23), nf=(27, 71), ff=(38, 71), knee=1.5, elbow=-2), 2),
    ]

def steal_frames():
    return [
        L(pose(bx=-2, hd=(-1, 0), nh=(22, 52), fh=(44, 50), nf=(24, 72), ff=(40, 71), knee=2.5), 0),
        L(pose(bx=4, by=3, hd=(5, 2), nh=(56, 62), fh=(50, 52), nf=(30, 72), ff=(48, 71), knee=3, elbow=0.5), 0),
        L(pose(bx=2, by=1, hd=(3, 1), nh=(46, 58), fh=(48, 52), nf=(28, 72), ff=(44, 71), knee=2.5), 0),
    ]

def dunk_frames():
    return [
        L(pose(by=3, hd=(2, 1), nh=(32, 52), fh=(40, 51), nf=(24, 72), ff=(42, 71), knee=3.2, ball_front=(36, 48)), 0),
        L(pose(by=-1, hd=(2, 0), nh=(36, 22), fh=(44, 21), nf=(26, 70), ff=(36, 66), knee=3, elbow=-1, ball_front=(40, 14)), 12),
        L(pose(by=-1, hd=(3, 0), nh=(50, 18), fh=(56, 18), nf=(24, 68), ff=(34, 66), knee=3, elbow=-1, ball_front=(58, 12)), 22),
        L(pose(by=0, hd=(3, 1), nh=(54, 34), fh=(58, 34), nf=(26, 68), ff=(36, 67), knee=2.5, elbow=1), 22),
        L(pose(by=-1, hd=(1, 0), nh=(46, 12), fh=(52, 12), nf=(29, 70), ff=(37, 70), knee=1, elbow=-1), 18),
    ]

def fall_frames():
    return [
        L(pose(bx=-2, hd=(-4, 0), nh=(12, 34), fh=(48, 30), nf=(34, 71), ff=(44, 69), knee=1, elbow=-2), 2),
        L(pose(by=10, hd=(-2, 0), nh=(16, 70), fh=(46, 64), nf=(48, 75), ff=(54, 74), knee=0.5, elbow=1), 0),
        L(pose(by=10, hd=(-1, 1), nh=(17, 70), fh=(47, 66), nf=(47, 75), ff=(53, 74), knee=0.5, elbow=1), 0),
        L(pose(by=5, hd=(1, 1), nh=(24, 64), fh=(42, 62), nf=(26, 72), ff=(40, 72), knee=4), 0),
    ]

def special_frames():
    return [
        L(pose(by=4, hd=(1, 1), nh=(30, 56), fh=(38, 55), nf=(22, 72), ff=(44, 71), knee=3.5, ball_front=(34, 52)), 0),
        L(pose(by=-1, hd=(0, -1), nh=(26, 16), fh=(38, 14), nf=(28, 67), ff=(37, 66), knee=3, elbow=-2, ball_front=(32, 6)), 14),
        L(pose(by=-1, hd=(-1, -1), nh=(20, 22), fh=(30, 18), nf=(26, 67), ff=(36, 66), knee=3, elbow=-2, ball_front=(20, 12)), 20),
        L(pose(by=-1, hd=(3, 0), nh=(54, 26), fh=(58, 28), nf=(26, 68), ff=(36, 67), knee=2.5, elbow=0.5, ball_front=(62, 22)), 18),
    ]

def guard_frames():
    # low defensive stance: knees bent and wide, arms spread out and up; three-step shuffle
    return [
        L(pose(by=4, hd=(1, 1), nh=(8, 45), fh=(53, 38), nf=(21, 72), ff=(45, 71), knee=3.5, elbow=-2.5), 0),
        L(pose(by=5, hd=(1, 2), nh=(7, 47), fh=(54, 41), nf=(23, 72), ff=(43, 70), knee=3.8, elbow=-2.5), 0),
        L(pose(by=4, hd=(1, 1), nh=(9, 43), fh=(52, 36), nf=(21, 71), ff=(46, 72), knee=3.5, elbow=-2.5), 0),
    ]

def shove_frames():
    return [
        L(pose(bx=-2, by=2, hd=(-1, 1), nh=(26, 50), fh=(36, 50), nf=(24, 72), ff=(40, 71), knee=3), 0),
        L(pose(bx=4, by=2, hd=(5, 2), nh=(54, 48), fh=(58, 46), nf=(26, 72), ff=(48, 71), knee=3, elbow=0.3), 0),
        L(pose(bx=3, by=1, hd=(3, 1), nh=(50, 50), fh=(54, 49), nf=(26, 72), ff=(45, 71), knee=2.5, elbow=0.5), 0),
    ]

ANIMS = [('idle', [POSES['stand'], pose(by=1, nh=(20, 60), fh=(44.5, 59), knee=1.3)]), ('run', run_frames()), ('dribble', dribble_frames()), ('shoot', shoot_frames()),
         ('pass', pass_frames()), ('block', block_frames()), ('celebrate', celebrate_frames()), ('steal', steal_frames()), ('dunk', dunk_frames()), ('fall', fall_frames()), ('special', special_frames()), ('guard', guard_frames()), ('shove', shove_frames()), ('dribblerun', run_frames(8, True)), ('skid', skid_frames()), ('catch', catch_frames()), ('taunt', taunt_frames())]

def draw(fn, P):
    sp = fn(P)
    if P.get('_front'):
        ball(sp, P['_front'])
    return sp
