#!/usr/bin/env python3
"""
Procedural low-poly "Mohammad at his desk" scene -> GLB (glTF 2.0 binary).

Only needs numpy. Run:  python3 tools/build_avatar.py
Output:                 public/models/mohammad_desk.glb

Everything is built from simple primitives (boxes, cylinders, ellipsoids) and
arranged in a node hierarchy with proper pivots, so the character can be posed
and animated without a skeleton (rotate the Shoulder_R / Elbow_R / Head ... nodes).

Tweak the PALETTE and the DIMENSIONS sections and re-run to regenerate.
Units: meters. Y is up. The character faces -Z (toward the monitor).
"""
import json, math, os, struct, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_GLB = os.path.join(ROOT, "public", "models", "mohammad_desk.glb")

# ----------------------------------------------------------------------------
# PALETTE  (sRGB hex)  -- taken from the reference photo where it applies
# ----------------------------------------------------------------------------
MATERIALS = {
    #  name          color      rough metal emissive   strength doubleSided
    "Skin":        ("#D9A98A", 0.65, 0.0, None, 0, False),
    "SkinShade":   ("#C8957A", 0.65, 0.0, None, 0, False),
    "Lip":         ("#A9685A", 0.6, 0.0, None, 0, False),
    "Hair":        ("#1E1511", 0.55, 0.0, None, 0, True),
    "Beard":       ("#231914", 0.8, 0.0, None, 0, True),
    "Brow":        ("#1A120E", 0.8, 0.0, None, 0, False),
    "Eye":         ("#120C09", 0.2, 0.0, None, 0, False),
    "EyeGlint":    ("#FFFFFF", 0.2, 0.0, "#FFFFFF", 0.6, False),
    "Shirt":       ("#17171B", 0.85, 0.0, None, 0, True),
    "ShirtTrim":   ("#26262C", 0.85, 0.0, None, 0, True),
    "Button":      ("#EDEDE6", 0.4, 0.0, None, 0, False),
    "Pants":       ("#CDB896", 0.8, 0.0, None, 0, False),
    "Shoe":        ("#3A2C22", 0.6, 0.0, None, 0, False),
    "Watch":       ("#C9A24A", 0.3, 0.9, None, 0, False),
    "DeskTop":     ("#F4C20D", 0.45, 0.0, None, 0, False),
    "DeskLeg":     ("#2B2B2E", 0.5, 0.3, None, 0, False),
    "Chair":       ("#2E3038", 0.7, 0.0, None, 0, False),
    "ChairMetal":  ("#8A8D94", 0.35, 0.8, None, 0, False),
    "Monitor":     ("#121214", 0.4, 0.2, None, 0, False),
    "Screen":      ("#0B1020", 0.2, 0.0, "#2B4CC9", 1.6, False),
    "KeyboardBody":("#1C1C20", 0.5, 0.1, None, 0, False),
    "Key":         ("#2C2C33", 0.6, 0.0, None, 0, False),
    "RGB_Purple":  ("#B44CFF", 0.3, 0.0, "#B44CFF", 3.0, False),
    "RGB_Cyan":    ("#22D3EE", 0.3, 0.0, "#22D3EE", 3.0, False),
    "PCBody":      ("#18181B", 0.5, 0.2, None, 0, False),
    "PCGlass":     ("#2A2A38", 0.1, 0.0, None, 0, False),
    "Mug":         ("#F2EFE9", 0.35, 0.0, None, 0, False),
    "Coffee":      ("#3B2416", 0.2, 0.0, None, 0, False),
    "Lamp":        ("#2B2B2E", 0.4, 0.6, None, 0, False),
    "LampBulb":    ("#FFE2B0", 0.3, 0.0, "#FFD48A", 4.0, False),
    "Pot":         ("#C2693E", 0.8, 0.0, None, 0, False),
    "Leaf":        ("#3F8F4E", 0.7, 0.0, None, 0, True),
    "BookA":       ("#2F5D8C", 0.8, 0.0, None, 0, False),
    "BookB":       ("#B23A48", 0.8, 0.0, None, 0, False),
    "BookC":       ("#E8E2D0", 0.8, 0.0, None, 0, False),
    "Rug":         ("#2C3A57", 0.95, 0.0, None, 0, False),
}

# ----------------------------------------------------------------------------
# small math helpers  (quaternions are [x, y, z, w], like glTF)
# ----------------------------------------------------------------------------
def nrm(v):
    v = np.asarray(v, float); n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v

def q_axis(axis, deg):
    a = nrm(axis); h = math.radians(deg) / 2
    return np.array([*(a * math.sin(h)), math.cos(h)])

def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw*bx + ax*bw + ay*bz - az*by,
                     aw*by - ax*bz + ay*bw + az*bx,
                     aw*bz + ax*by - ay*bx + az*bw,
                     aw*bw - ax*bx - ay*by - az*bz])

def q_conj(q): return np.array([-q[0], -q[1], -q[2], q[3]])

def q_rot(q, v): return q_mul(q_mul(q, np.array([*v, 0.0])), q_conj(q))[:3]

def q_from_to(u, v):
    u, v = nrm(u), nrm(v); d = float(np.dot(u, v))
    if d < -0.999999:
        axis = np.cross([1, 0, 0], u)
        if np.linalg.norm(axis) < 1e-6: axis = np.cross([0, 1, 0], u)
        return q_axis(axis, 180)
    c = np.cross(u, v)
    return nrm(np.array([*c, 1 + d]))

def q_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                     [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])

def q_euler(x=0, y=0, z=0):  # degrees, applied X then Y then Z (intrinsic ZYX-ish, fine for small poses)
    return q_mul(q_axis([0, 0, 1], z), q_mul(q_axis([0, 1, 0], y), q_axis([1, 0, 0], x)))

QI = np.array([0.0, 0.0, 0.0, 1.0])

# ----------------------------------------------------------------------------
# geometry primitives
# ----------------------------------------------------------------------------
class Geo:
    def __init__(self, V, F, smooth=False, uv=None):
        self.V = np.asarray(V, float); self.F = np.asarray(F, np.int64)
        self.smooth = smooth; self.uv = uv

    def moved(self, t=(0, 0, 0), q=None, s=None):
        V = self.V.copy()
        if s is not None: V = V * np.asarray(s, float)
        if q is not None: V = V @ q_mat(q).T
        V = V + np.asarray(t, float)
        F = self.F
        if s is not None and np.prod(np.sign(s)) < 0: F = F[:, ::-1]
        return Geo(V, F, self.smooth, self.uv)

def _fix_winding(V, F, center):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    n = np.cross(b - a, c - a)
    out = (a + b + c) / 3 - center
    flip = np.einsum("ij,ij->i", n, out) < 0
    F = F.copy(); F[flip] = F[flip][:, ::-1]
    area = np.linalg.norm(n, axis=1)
    return F[area > 1e-12]

def box(sx, sy, sz, center=(0, 0, 0)):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    V = np.array([[x, y, z] for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)])
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                  [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    F = _fix_winding(V, F, np.zeros(3))
    return Geo(V + np.asarray(center, float), F)

def frustum(bw, bd, tw, td, h, center=(0, 0, 0)):
    """box whose bottom is bw x bd and top tw x td, height h (centered)."""
    V = []
    for (w, d, y) in ((bw, bd, -h / 2), (tw, td, h / 2)):
        for x in (-w / 2, w / 2):
            for z in (-d / 2, d / 2):
                V.append([x, y, z])
    V = np.array(V)
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 5, 7], [4, 7, 6], [0, 4, 6], [0, 6, 2],
                  [1, 3, 7], [1, 7, 5], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3]])
    F = _fix_winding(V, F, np.zeros(3))
    return Geo(V + np.asarray(center, float), F)

def cylinder(r0, r1, y0, y1, seg=12, caps=True, rz_scale=1.0, smooth=True):
    """Along Y from y0 (radius r0) to y1 (radius r1). Elliptical if rz_scale != 1."""
    ang = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    ring = lambda r, y: np.stack([r * np.cos(ang), np.full(seg, y), r * rz_scale * np.sin(ang)], 1)
    V = [ring(r0, y0), ring(r1, y1)]
    F = []
    for i in range(seg):
        j = (i + 1) % seg
        F += [[i, j, seg + j], [i, seg + j, seg + i]]
    V = np.concatenate(V); F = np.array(F)
    center = np.array([0, (y0 + y1) / 2, 0])
    side = Geo(V, _fix_winding(V, F, center), smooth=smooth)
    if not caps:
        return side
    parts = [side]
    for r, y in ((r0, y0), (r1, y1)):
        if r <= 1e-6: continue
        cv = np.concatenate([ring(r, y), [[0, y, 0]]])
        cf = np.array([[i, (i + 1) % seg, seg] for i in range(seg)])
        cf = _fix_winding(cv, cf, center)
        parts.append(Geo(cv, cf))
    return parts

def ellipsoid(rx, ry, rz, seg=16, rings=12, pmin=0, pmax=180, amin=-180, amax=180, center=(0, 0, 0)):
    """Polar angle p measured from +Y. Azimuth a=0 points to -Z (the face side)."""
    ps = np.radians(np.linspace(pmin, pmax, rings + 1))
    full = (amax - amin) >= 360
    na = seg if full else seg + 1
    as_ = np.radians(np.linspace(amin, amax, seg + 1))[:na]
    V = []
    for p in ps:
        for a in as_:
            V.append([rx * math.sin(p) * math.sin(a), ry * math.cos(p), -rz * math.sin(p) * math.cos(a)])
    V = np.array(V); F = []
    for i in range(rings):
        for j in range(seg):
            j2 = (j + 1) % na if full else j + 1
            a, b, c, d = i * na + j, i * na + j2, (i + 1) * na + j2, (i + 1) * na + j
            F += [[a, b, c], [a, c, d]]
    F = _fix_winding(V, np.array(F), np.zeros(3))
    return Geo(V + np.asarray(center, float), F, smooth=True)

def hair_shell(center, rx, ry, rz, seg=40, rings=16):
    """Swept-back hair: one shell over the head with a real hairline.
    Hairline height varies with azimuth (front high, ears clear, nape low),
    extra volume on top-front (quiff) and soft front-to-back strand ridges."""
    knots_a = [0, 35, 70, 95, 130, 180]
    knots_p = [52, 60, 76, 80, 112, 124]      # max polar angle (deg) per azimuth
    as_ = np.linspace(-180, 180, seg, endpoint=False)
    V = []
    for i in range(rings + 1):
        t = i / rings
        for a in as_:
            pmax = np.interp(abs(a), knots_a, knots_p)
            p = math.radians(t * pmax); ar = math.radians(a)
            front = max(0.0, math.cos(ar))
            vol = 0.03 * max(0.0, math.cos(p)) ** 0.55 * (0.7 + 0.3 * front)    # volume on top
            vol += 0.004 * (1 - t)                                                # shell thickness
            ridge = 0.0045 * math.sin(a * math.pi / 180 * 9) * math.sin(p) * (1 - t * 0.6)
            r = 1.0
            x = (rx + vol + ridge) * math.sin(p) * math.sin(ar)
            y = (ry + vol) * math.cos(p) + 0.022 * front * math.sin(p) ** 0.8 * (1 - t) ** 0.3 * max(0, math.cos(p))
            z = -(rz + vol + ridge) * math.sin(p) * math.cos(ar)
            V.append([x, y, z])
    V = np.array(V); F = []
    for i in range(rings):
        for j in range(seg):
            j2 = (j + 1) % seg
            a, b, c, d = i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j
            F += [[a, b, c], [a, c, d]]
    F = _fix_winding(V, np.array(F), np.zeros(3))
    return Geo(V + np.asarray(center, float), F, smooth=True)

def plane_uv(w, h):
    V = np.array([[-w/2, -h/2, 0], [w/2, -h/2, 0], [w/2, h/2, 0], [-w/2, h/2, 0]])
    F = np.array([[0, 1, 2], [0, 2, 3]])            # faces +Z
    uv = np.array([[0, 1], [1, 1], [1, 0], [0, 0]])  # glTF uv: v down
    return Geo(V, F, uv=uv)

def flat(x):  # flatten nested lists of Geo
    if isinstance(x, Geo): return [x]
    out = []
    for i in x: out += flat(i)
    return out

def mv(geos, t=(0, 0, 0), q=None):
    """move a list of geos (e.g. a capped cylinder) together."""
    return [g.moved(t, q) for g in flat(geos)]

def limb(length, r0, r1, seg=10):
    """A limb hanging down from its pivot (along -Y)."""
    return cylinder(r0, r1, 0, -length, seg) + [ellipsoid(r0, r0, r0, 10, 6, center=(0, 0, 0)),
                                                  ellipsoid(r1, r1, r1, 10, 6, center=(0, -length, 0))]

# ----------------------------------------------------------------------------
# node graph
# ----------------------------------------------------------------------------
class Node:
    def __init__(self, name, t=(0, 0, 0), r=None, s=None):
        self.name = name; self.t = np.asarray(t, float)
        self.r = QI.copy() if r is None else np.asarray(r, float)
        self.s = None if s is None else np.asarray(s, float)
        self.geos = {}; self.children = []; self.extras = None

    def add(self, mat, *geos):
        self.geos.setdefault(mat, []).extend(flat(list(geos))); return self

    def child(self, node):
        self.children.append(node); return node

    def find(self, name):
        if self.name == name: return self
        for c in self.children:
            f = c.find(name)
            if f: return f
        return None

    def walk(self):
        yield self
        for c in self.children: yield from c.walk()

def world_of(root, target, pose=None):
    """world (pos, quat) of node `target`, optionally with rotation overrides."""
    pose = pose or {}
    def rec(n, P, Q):
        q = pose.get(n.name, n.r)
        P2 = P + q_rot(Q, n.t); Q2 = q_mul(Q, q)
        if n.name == target: return P2, Q2
        for c in n.children:
            r = rec(c, P2, Q2)
            if r: return r
        return None
    return rec(root, np.zeros(3), QI.copy())

# ----------------------------------------------------------------------------
# DIMENSIONS / LAYOUT
# ----------------------------------------------------------------------------
DESK_H = 0.74            # desk top surface height
DESK_FRONT_Z = 0.0       # edge closest to the character
DESK_DEPTH = 0.72
DESK_W = 1.5
HIP = np.array([0.0, 0.52, 0.38])   # pelvis center (seated)
SPINE_LEAN = -10.0       # deg, negative = leaning toward the desk
MON_Z = -0.50            # monitor panel center z
MON_Y = 1.10             # screen center height
SCREEN_W, SCREEN_H = 0.56, 0.315

UPPER_ARM, FOREARM, HAND = 0.27, 0.25, 0.09
THIGH, SHIN = 0.42, 0.43

# ----------------------------------------------------------------------------
# the character
# ----------------------------------------------------------------------------
def build_head():
    head = Node("Head", t=(0, 0.07, 0), r=q_euler(x=-2))
    C = (0, 0.13, 0)
    head.add("Skin", ellipsoid(0.104, 0.125, 0.11, 20, 14, center=C))
    # jaw/cheeks: slightly wider lower face (he has a full face)
    head.add("Skin", ellipsoid(0.098, 0.07, 0.1, 16, 8, center=(0, 0.075, -0.01)))
    # ears
    for sx in (-1, 1):
        head.add("SkinShade", ellipsoid(0.014, 0.03, 0.022, 8, 6, center=(sx * 0.103, 0.13, 0.008)))
    # nose
    head.add("SkinShade", ellipsoid(0.014, 0.027, 0.018, 10, 8, center=(0, 0.118, -0.108)))
    head.add("SkinShade", ellipsoid(0.019, 0.011, 0.014, 10, 6, center=(0, 0.1, -0.11)))
    # eyes (warm, slightly narrowed smile-eyes)
    for sx in (-1, 1):
        head.add("Eye", ellipsoid(0.0135, 0.0072, 0.007, 12, 6, center=(sx * 0.039, 0.141, -0.104)).moved(q=q_euler(z=-sx * 4)))
        head.add("EyeGlint", ellipsoid(0.0028, 0.0028, 0.0015, 6, 4, center=(sx * 0.039 + 0.004, 0.1435, -0.1105)))
        # lower-lid "smile" crease
        head.add("SkinShade", box(0.024, 0.004, 0.006).moved((sx * 0.039, 0.1325, -0.105), q_euler(z=sx * 6)))
        # thick dark brows, slightly arched
        head.add("Brow", box(0.042, 0.011, 0.012).moved((sx * 0.041, 0.161, -0.104), q_euler(z=-sx * 6, x=-10)))
    # beard: full, short, covers jaw + chin + cheeks up to sideburns
    head.add("Beard", ellipsoid(0.112, 0.133, 0.118, 22, 12, pmin=101, pmax=180, amin=-118, amax=118, center=(0, 0.128, 0.0)))
    head.add("Beard", ellipsoid(0.104, 0.074, 0.108, 18, 8, pmin=40, pmax=180, amin=-125, amax=125, center=(0, 0.072, -0.008)))
    head.add("Beard", ellipsoid(0.055, 0.04, 0.05, 12, 8, center=(0, 0.022, -0.068)))   # chin
    for sx in (-1, 1):  # sideburns
        head.add("Beard", box(0.012, 0.07, 0.03).moved((sx * 0.104, 0.13, -0.004)))
    # mustache + lips (subtle smirk)
    head.add("Beard", ellipsoid(0.034, 0.011, 0.012, 10, 6, center=(0, 0.091, -0.118)))
    head.add("Lip", box(0.018, 0.006, 0.008).moved((-0.008, 0.0775, -0.119), q_euler(z=-4)))
    head.add("Lip", box(0.02, 0.006, 0.008).moved((0.009, 0.0795, -0.1185), q_euler(z=16)))
    # hair: swept back, voluminous on top, short on the sides
    head.add("Hair", hair_shell((0, 0.13, 0.004), 0.108, 0.129, 0.114))
    # a small loose strand at the front-left
    head.add("Hair", ellipsoid(0.011, 0.03, 0.011, 6, 6).moved((-0.05, 0.215, -0.112), q_euler(z=-25, x=-25)))
    # chin-to-neck beard
    head.add("Beard", ellipsoid(0.075, 0.045, 0.075, 14, 8, center=(0, 0.035, -0.025)))
    return head

def build_arm(side):
    """side = +1 right (+X), -1 left (-X)."""
    S = "R" if side > 0 else "L"
    sh = Node(f"Shoulder_{S}", t=(side * 0.205, 0.375, 0.0))
    sh.add("Shirt", cylinder(0.06, 0.055, 0.0, -0.15, 12), ellipsoid(0.058, 0.05, 0.058, 12, 8))
    sh.add("ShirtTrim", cylinder(0.058, 0.058, -0.145, -0.16, 12))           # sleeve rib
    sh.add("Skin", limb(UPPER_ARM, 0.044, 0.04))
    el = sh.child(Node(f"Elbow_{S}", t=(0, -UPPER_ARM, 0)))
    el.add("Skin", limb(FOREARM, 0.04, 0.032))
    if side < 0:
        el.add("Watch", cylinder(0.037, 0.037, -0.2, -0.225, 12))
    wr = el.child(Node(f"Wrist_{S}", t=(0, -FOREARM, 0)))
    wr.add("Skin", frustum(0.06, 0.028, 0.072, 0.03, HAND, center=(0, -HAND / 2, 0)))
    wr.add("Skin", ellipsoid(0.036, 0.022, 0.016, 10, 6, center=(0, -HAND, 0)))
    wr.add("Skin", box(0.018, 0.05, 0.02).moved((-side * 0.038, -0.03, -0.006), q_euler(z=side * 25)))  # thumb
    return sh

def build_character():
    av = Node("Avatar", t=tuple(HIP))
    av.extras = {"description": "Stylized low-poly Mohammad Alameh. Faces -Z."}
    hips = av.child(Node("Hips"))
    hips.add("Pants", ellipsoid(0.17, 0.085, 0.125, 16, 10))
    hips.add("ShirtTrim", cylinder(0.168, 0.168, 0.035, 0.05, 16, rz_scale=0.74))   # belt line
    # legs: rest pose hangs down (-Y); thigh rotated 90deg forward
    for side in (1, -1):
        S = "R" if side > 0 else "L"
        th = hips.child(Node(f"Thigh_{S}", t=(side * 0.095, -0.01, 0), r=q_euler(x=88, z=side * 4)))
        th.add("Pants", limb(THIGH, 0.08, 0.062))
        kn = th.child(Node(f"Knee_{S}", t=(0, -THIGH, 0), r=q_euler(x=-92)))
        kn.add("Pants", limb(SHIN - 0.04, 0.058, 0.05))
        ft = kn.child(Node(f"Foot_{S}", t=(0, -SHIN, 0), r=q_euler(x=4)))
        ft.add("Shoe", frustum(0.1, 0.24, 0.09, 0.2, 0.065, center=(0, -0.01, -0.06)))
        ft.add("Shoe", ellipsoid(0.05, 0.035, 0.06, 10, 6, center=(0, 0.0, -0.17)))
    spine = av.child(Node("Spine", t=(0, 0.04, 0), r=q_euler(x=SPINE_LEAN)))
    # torso: black knit polo, slightly broad
    spine.add("Shirt", cylinder(0.17, 0.198, 0.0, 0.36, 18, caps=False, rz_scale=0.66))
    spine.add("Shirt", ellipsoid(0.2, 0.075, 0.13, 18, 10, center=(0, 0.36, 0)))
    spine.add("Shirt", ellipsoid(0.172, 0.05, 0.113, 16, 6, center=(0, 0.0, 0)))
    # open collar
    for sx in (-1, 1):
        spine.add("ShirtTrim", box(0.075, 0.012, 0.07).moved((sx * 0.055, 0.425, -0.07), q_euler(x=-25, y=sx * 30, z=-sx * 18)))
    spine.add("ShirtTrim", box(0.016, 0.38, 0.006, center=(0, 0.2, -0.126)))  # placket
    for i, y in enumerate((0.375, 0.3, 0.22, 0.14, 0.06)):
        spine.add("Button", mv(cylinder(0.0085, 0.0085, 0, 0.004, 10), (0, y, -0.126 - 0.003 * (i == 0)), q_euler(x=-90)))
    # skin V at the open collar
    spine.add("Skin", frustum(0.01, 0.02, 0.07, 0.02, 0.07, center=(0, 0.405, -0.108)))
    neck = spine.child(Node("Neck", t=(0, 0.43, 0.0), r=q_euler(x=2)))
    neck.add("Skin", cylinder(0.052, 0.048, -0.02, 0.09, 12))
    neck.child(build_head())
    spine.child(build_arm(1)); spine.child(build_arm(-1))
    return av

# ----------------------------------------------------------------------------
# props
# ----------------------------------------------------------------------------
def build_chair():
    ch = Node("Chair", t=(0, 0, HIP[2] + 0.02))
    ch.add("Chair", box(0.5, 0.07, 0.48, center=(0, 0.405, 0)))
    ch.add("Chair", box(0.46, 0.52, 0.06).moved((0, 0.76, 0.27), q_euler(x=8)))
    ch.add("ChairMetal", cylinder(0.025, 0.025, 0.1, 0.37, 10))
    ch.add("ChairMetal", box(0.04, 0.3, 0.03).moved((0, 0.5, 0.23), q_euler(x=-20)))
    for i in range(5):
        a = i * 72
        q = q_euler(y=a)
        ch.add("ChairMetal", box(0.035, 0.03, 0.3).moved(q_rot(q, [0, 0.09, 0.15]), q))
        ch.add("Chair", mv(cylinder(0.028, 0.028, -0.015, 0.015, 10), q_rot(q, [0, 0.035, 0.29]), q_mul(q, q_euler(z=90))))
    for sx in (-1, 1):   # armrests
        ch.add("ChairMetal", box(0.03, 0.2, 0.03, center=(sx * 0.24, 0.53, 0.05)))
        ch.add("Chair", box(0.06, 0.03, 0.26, center=(sx * 0.24, 0.64, 0.02)))
    return ch

def build_desk():
    d = Node("Desk")
    zc = DESK_FRONT_Z - DESK_DEPTH / 2
    d.add("DeskTop", box(DESK_W, 0.035, DESK_DEPTH, center=(0, DESK_H - 0.0175, zc)))
    for sx in (-1, 1):
        for sz in (-1, 1):
            d.add("DeskLeg", box(0.045, DESK_H - 0.035, 0.045,
                                 center=(sx * (DESK_W / 2 - 0.06), (DESK_H - 0.035) / 2, zc + sz * (DESK_DEPTH / 2 - 0.06))))
    d.add("DeskLeg", box(DESK_W - 0.15, 0.05, 0.02, center=(0, DESK_H - 0.06, zc + DESK_DEPTH / 2 - 0.08)))

    top = DESK_H
    # --- monitor
    mon = d.child(Node("Monitor", t=(0, MON_Y, MON_Z)))
    mon.add("Monitor", box(SCREEN_W + 0.03, SCREEN_H + 0.03, 0.025))
    mon.add("Monitor", frustum(0.3, 0.17, 0.18, 0.1, 0.08).moved((0, 0, -0.054), q_euler(x=-90)))
    mon.add("Monitor", box(0.05, MON_Y - top - 0.06, 0.03, center=(0, -(MON_Y - top) / 2 - 0.03, -0.05)))
    mon.add("Monitor", box(0.26, 0.012, 0.18, center=(0, top - MON_Y + 0.006, -0.03)))
    mon.add("Monitor", box(0.12, 0.004, 0.003, center=(0, -SCREEN_H / 2 - 0.009, 0.0128)))  # logo bar
    scr = mon.child(Node("Screen", t=(0, 0, 0.0135)))
    scr.add("Screen", plane_uv(SCREEN_W, SCREEN_H))
    scr.extras = {"width": SCREEN_W, "height": SCREEN_H, "note": "Plane facing +Z with UVs 0..1. Mount the HTML OS here."}
    # --- keyboard
    kb = d.child(Node("Keyboard", t=(0.0, top, -0.2)))
    kb.add("KeyboardBody", frustum(0.44, 0.15, 0.44, 0.14, 0.022, center=(0, 0.011, 0)))
    kb.add("RGB_Purple", box(0.445, 0.004, 0.155, center=(0, 0.002, 0)))
    for r in range(5):
        for c in range(14):
            w = 0.024
            kb.add("Key", box(w, 0.01, 0.022, center=(-0.195 + c * 0.03, 0.026, -0.052 + r * 0.026)))
    # --- mouse + pad
    ms = d.child(Node("Mouse", t=(0.33, top, -0.2)))
    ms.add("KeyboardBody", box(0.24, 0.003, 0.2, center=(0, 0.0015, 0)))
    ms.add("Monitor", ellipsoid(0.032, 0.02, 0.055, 12, 8, center=(0, 0.017, 0)))
    ms.add("RGB_Cyan", box(0.006, 0.004, 0.02, center=(0, 0.036, -0.03)))
    # --- mug (steam can be added in code at Mug position)
    mug = d.child(Node("Mug", t=(0.3, top, -0.38)))   # right of the monitor: visible from the title camera
    mug.add("Mug", cylinder(0.04, 0.042, 0, 0.1, 14))
    mug.add("Coffee", cylinder(0.036, 0.036, 0.08, 0.0905, 14))
    mug.add("Mug", box(0.012, 0.06, 0.04, center=(-0.05, 0.05, 0)))
    # --- PC tower with RGB
    pc = d.child(Node("PC_Tower", t=(0.58, top, -0.4)))
    pc.add("PCBody", box(0.2, 0.44, 0.42, center=(0, 0.22, 0)))
    pc.add("PCGlass", box(0.004, 0.4, 0.38, center=(-0.101, 0.22, 0)))
    pc.add("PCGlass", box(0.17, 0.4, 0.004, center=(0, 0.22, 0.211)))
    pc.add("RGB_Cyan", box(0.006, 0.38, 0.006, center=(-0.07, 0.22, 0.214)))
    for fy in (0.33, 0.2):   # front fans with glowing rings
        pc.add("RGB_Purple", mv(cylinder(0.05, 0.05, 0, 0.004, 18, caps=False), (0.015, fy, 0.214), q_euler(x=90)))
        pc.add("RGB_Purple", mv(cylinder(0.044, 0.044, 0, 0.004, 18, caps=False), (0.015, fy, 0.214), q_euler(x=90)))
        pc.add("PCBody", mv(cylinder(0.012, 0.012, 0, 0.004, 8), (0.015, fy, 0.213), q_euler(x=90)))
    pc.add("RGB_Cyan", box(0.012, 0.004, 0.004, center=(0.06, 0.42, 0.214)))
    # --- desk lamp (left of the monitor, shade points at the desk)
    lamp = d.child(Node("DeskLamp", t=(-0.64, top, -0.48)))
    lamp.add("Lamp", cylinder(0.07, 0.07, 0, 0.015, 14))
    lamp.add("Lamp", cylinder(0.01, 0.01, 0.015, 0.42, 8))
    lamp.add("Lamp", box(0.16, 0.016, 0.016, center=(0.07, 0.42, 0)))
    shade_q = q_euler(z=-25)
    lamp.add("Lamp", mv(cylinder(0.03, 0.07, 0, -0.08, 14, caps=False), (0.15, 0.43, 0.0), shade_q))
    bulb = lamp.child(Node("LampBulb", t=(0.15, 0.43, 0.0)))
    bulb.add("LampBulb", ellipsoid(0.026, 0.026, 0.026, 10, 8).moved(q_rot(shade_q, [0, -0.055, 0])))
    # --- books + plant (left back corner)
    bk = d.child(Node("Books", t=(-0.42, top, -0.55)))
    for i, (m, h, w) in enumerate((("BookA", 0.24, 0.035), ("BookB", 0.21, 0.03), ("BookC", 0.23, 0.04))):
        bk.add(m, box(w, h, 0.17).moved((i * 0.042, h / 2, 0), q_euler(z=-6 if i == 2 else 0)))
    pl = d.child(Node("Plant", t=(0.38, top, -0.55)))
    pl.add("Pot", cylinder(0.05, 0.065, 0, 0.1, 12))
    for i in range(7):
        q = q_euler(y=i * 51, x=25 + (i % 3) * 12)
        pl.add("Leaf", ellipsoid(0.02, 0.09, 0.008, 8, 6).moved(q_rot(q, [0, 0.08, 0]) + [0, 0.1, 0], q))
    return d

def build_scene():
    root = Node("PortfolioSetup")
    root.extras = {"generator": "tools/build_avatar.py", "units": "meters", "up": "+Y", "characterFaces": "-Z"}
    rug = root.child(Node("Rug"))
    rug.add("Rug", cylinder(1.25, 1.25, 0.0, 0.008, 40, smooth=False))
    root.child(build_desk())
    root.child(build_chair())
    root.child(build_character())
    return root

# ----------------------------------------------------------------------------
# posing (simple 2-bone IK -> local quaternions)
# ----------------------------------------------------------------------------
DOWN = np.array([0, -1.0, 0])

def two_bone(S, T, L1, L2, pole):
    D = T - S; dist = min(np.linalg.norm(D), L1 + L2 - 1e-4); d = nrm(D)
    a = (L1**2 - L2**2 + dist**2) / (2 * dist); h = math.sqrt(max(L1**2 - a**2, 0))
    p = nrm(pole - d * np.dot(pole, d))
    E = S + d * a + p * h
    return nrm(E - S), nrm(T - E)

def arm_local(root, side, d1, d2, d3, pose):
    """world directions of upper arm / forearm / hand -> local quats (given current pose of parents)."""
    S = "R" if side > 0 else "L"
    _, qP = world_of(root, "Spine", pose)
    q1 = q_from_to(DOWN, q_rot(q_conj(qP), d1))
    qw1 = q_mul(qP, q1)
    q2 = q_from_to(DOWN, q_rot(q_conj(qw1), d2))
    qw2 = q_mul(qw1, q2)
    q3 = q_from_to(DOWN, q_rot(q_conj(qw2), d3))
    return {f"Shoulder_{S}": q1, f"Elbow_{S}": q2, f"Wrist_{S}": q3}

def typing_pose(root, pose=None):
    pose = dict(pose or {})
    out = {}
    for side in (1, -1):
        S = "R" if side > 0 else "L"
        Sp, _ = world_of(root, f"Shoulder_{S}", pose)
        T = np.array([side * 0.115, DESK_H + 0.065, -0.115])
        d1, d2 = two_bone(Sp, T, UPPER_ARM, FOREARM, np.array([side * 0.6, -1.0, 0.5]))
        d3 = nrm([-side * 0.05, -0.32, -1.0])
        out.update(arm_local(root, side, d1, d2, d3, pose))
    return out

def apply_pose(root, pose):
    for n in root.walk():
        if n.name in pose: n.r = np.asarray(pose[n.name], float)

# ----------------------------------------------------------------------------
# animations
# ----------------------------------------------------------------------------
def build_animations(root):
    base = {n.name: n.r.copy() for n in root.walk()}
    anims = []

    # 1) Typing (loop, 2.4s)
    T = np.round(np.arange(0, 2.4001, 0.12), 4)
    rng = np.random.default_rng(7)
    tracks = {}
    for side, phase in ((1, 0), (-1, 1)):
        S = "R" if side > 0 else "L"
        w, e = [], []
        for i, t in enumerate(T):
            last = i == len(T) - 1
            k = 0 if last or i == 0 else ((i + phase) % 2) * (6 + rng.uniform(0, 7))
            w.append(q_mul(base[f"Wrist_{S}"], q_axis([1, 0, 0], k)))
            yaw = 0 if last or i == 0 else rng.uniform(-3, 3)
            e.append(q_mul(base[f"Elbow_{S}"], q_axis([0, 0, 1], yaw)))
        tracks[f"Wrist_{S}"] = (T, w); tracks[f"Elbow_{S}"] = (T, e)
    TH = np.array([0, 0.6, 1.2, 1.8, 2.4])
    tracks["Head"] = (TH, [q_mul(base["Head"], q_euler(x=a, z=b)) for a, b in ((0, 0), (-2, 1), (0.5, 0), (-1.5, -1), (0, 0))])
    tracks["Spine"] = (TH[[0, 2, 4]], [q_mul(base["Spine"], q_euler(x=a)) for a in (0, 1.0, 0)])
    anims.append(("Typing", tracks))

    # 2) LookAtCamera (turn over the right shoulder, smile at the viewer, return) 3.0s
    look_neck = q_mul(base["Neck"], q_euler(y=-30, x=4))
    look_head = q_mul(base["Head"], q_euler(y=-42, x=6, z=-4))
    look_spine = q_mul(base["Spine"], q_euler(y=-10))
    T = np.array([0, 0.5, 2.4, 3.0])
    tracks = {
        "Spine": (T, [base["Spine"], look_spine, look_spine, base["Spine"]]),
        "Neck": (T, [base["Neck"], look_neck, look_neck, base["Neck"]]),
        "Head": (T, [base["Head"], look_head, look_head, base["Head"]]),
    }
    anims.append(("LookAtCamera", tracks))

    # 3) Wave (turn to camera + wave right hand) 2.8s
    T = np.array([0, 0.45, 0.75, 1.05, 1.35, 1.65, 1.95, 2.3, 2.8])
    tw_pose = {"Spine": look_spine, "Neck": look_neck}
    toward_cam = nrm([0.6, 0.0, 0.8])
    r_tracks = {k: [] for k in ("Shoulder_R", "Elbow_R", "Wrist_R")}
    for t in T:
        if t in (0, 2.8):
            for k in r_tracks: r_tracks[k].append(base[k])
            continue
        if t == 2.3:   # on the way down
            loc = arm_local(root, 1, nrm([0.6, -0.6, 0.2]), nrm([0.2, -0.2, -1]), nrm([0.1, -0.3, -1]), tw_pose)
        else:
            ang = {0.45: 0, 0.75: 22, 1.05: -18, 1.35: 22, 1.65: -18, 1.95: 0}[float(t)]
            fore = q_rot(q_axis(toward_cam, ang), nrm([0.15, 1.0, 0.05]))
            loc = arm_local(root, 1, nrm([0.85, 0.2, 0.25]), fore, fore, tw_pose)
        for k in r_tracks: r_tracks[k].append(loc[k])
    tracks = {k: (T, v) for k, v in r_tracks.items()}
    Tb = np.array([0, 0.45, 2.3, 2.8])
    tracks["Spine"] = (Tb, [base["Spine"], look_spine, look_spine, base["Spine"]])
    tracks["Neck"] = (Tb, [base["Neck"], look_neck, look_neck, base["Neck"]])
    tracks["Head"] = (Tb, [base["Head"], look_head, look_head, base["Head"]])
    anims.append(("Wave", tracks))
    return anims

# ----------------------------------------------------------------------------
# GLB writer
# ----------------------------------------------------------------------------
def srgb_to_lin(h):
    out = []
    for i in (1, 3, 5):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out

def mesh_arrays(geos):
    """merge geos -> (pos, nrm, uv|None, idx). smooth geos keep shared verts, flat ones are split."""
    P, N, U, I = [], [], [], []; off = 0
    has_uv = all(g.uv is not None for g in geos)
    for g in geos:
        V, F = g.V, g.F
        if g.smooth:
            fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
            vn = np.zeros_like(V)
            for k in range(3): np.add.at(vn, F[:, k], fn)
            ln = np.linalg.norm(vn, axis=1, keepdims=True)
            vn = np.where(ln > 1e-12, vn / np.maximum(ln, 1e-12), [0.0, 1.0, 0.0])
            P.append(V); N.append(vn); I.append(F + off); off += len(V)
            if has_uv: U.append(g.uv)
        else:
            tri = V[F].reshape(-1, 3)
            fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
            fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
            P.append(tri); N.append(np.repeat(fn, 3, 0))
            I.append(np.arange(len(tri)).reshape(-1, 3) + off); off += len(tri)
            if has_uv: U.append(g.uv[F].reshape(-1, 2))
    return (np.concatenate(P).astype(np.float32), np.concatenate(N).astype(np.float32),
            np.concatenate(U).astype(np.float32) if has_uv else None, np.concatenate(I).astype(np.uint32))

class GLB:
    def __init__(self):
        self.bin = bytearray(); self.views = []; self.acc = []

    def _view(self, data, target=None):
        while len(self.bin) % 4: self.bin += b"\0"
        v = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(data)}
        if target: v["target"] = target
        self.bin += data; self.views.append(v); return len(self.views) - 1

    def accessor(self, arr, kind, target=None, minmax=False):
        arr = np.ascontiguousarray(arr)
        comp = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123}[arr.dtype.type]
        a = {"bufferView": self._view(arr.tobytes(), target), "componentType": comp,
             "count": int(arr.shape[0]) if kind != "SCALAR" or arr.ndim > 0 else 1, "type": kind}
        if kind == "SCALAR": a["count"] = int(arr.size)
        if minmax:
            a["min"] = np.atleast_1d(arr.min(0)).tolist(); a["max"] = np.atleast_1d(arr.max(0)).tolist()
        self.acc.append(a); return len(self.acc) - 1

def write_glb(root, anims, path):
    g = GLB()
    mat_names = list(MATERIALS.keys()); mat_idx = {m: i for i, m in enumerate(mat_names)}
    used_ext = set()
    materials = []
    for m in mat_names:
        col, rough, metal, em, strength, ds = MATERIALS[m]
        md = {"name": m, "pbrMetallicRoughness": {"baseColorFactor": srgb_to_lin(col) + [1.0],
                                                   "metallicFactor": metal, "roughnessFactor": rough}}
        if em:
            md["emissiveFactor"] = srgb_to_lin(em)
            if strength and strength != 1:
                md["extensions"] = {"KHR_materials_emissive_strength": {"emissiveStrength": strength}}
                used_ext.add("KHR_materials_emissive_strength")
        if ds: md["doubleSided"] = True
        materials.append(md)

    nodes, meshes = [], []
    order = list(root.walk()); index = {id(n): i for i, n in enumerate(order)}
    tris = 0
    for n in order:
        nd = {"name": n.name}
        if np.any(n.t != 0): nd["translation"] = [float(x) for x in n.t]
        if not np.allclose(n.r, QI): nd["rotation"] = [float(x) for x in nrm(n.r)]
        if n.s is not None: nd["scale"] = n.s.tolist()
        if n.children: nd["children"] = [index[id(c)] for c in n.children]
        if n.extras: nd["extras"] = n.extras
        if n.geos:
            prims = []
            for m, geos in n.geos.items():
                p, nr, uv, idx = mesh_arrays(geos); tris += len(idx)
                attrs = {"POSITION": g.accessor(p, "VEC3", 34962, True), "NORMAL": g.accessor(nr, "VEC3", 34962)}
                if uv is not None: attrs["TEXCOORD_0"] = g.accessor(uv, "VEC2", 34962)
                ii = idx.astype(np.uint16) if idx.max() < 65535 else idx
                prims.append({"attributes": attrs, "indices": g.accessor(ii.reshape(-1), "SCALAR", 34963), "material": mat_idx[m]})
            meshes.append({"name": n.name + "_mesh", "primitives": prims})
            nd["mesh"] = len(meshes) - 1
        nodes.append(nd)

    animations = []
    for name, tracks in anims:
        samplers, channels = [], []
        for node_name, (times, quats) in tracks.items():
            node = root.find(node_name)
            ti = g.accessor(np.asarray(times, np.float32), "SCALAR", None, True)
            q = np.array([nrm(x) for x in quats], np.float32)
            for i in range(1, len(q)):           # keep quaternion continuity
                if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
            qo = g.accessor(q, "VEC4")
            samplers.append({"input": ti, "output": qo, "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": {"node": index[id(node)], "path": "rotation"}})
        animations.append({"name": name, "samplers": samplers, "channels": channels})

    gltf = {"asset": {"version": "2.0", "generator": "build_avatar.py (procedural)"},
            "scene": 0, "scenes": [{"name": "Scene", "nodes": [0]}],
            "nodes": nodes, "meshes": meshes, "materials": materials,
            "accessors": g.acc, "bufferViews": g.views, "animations": animations,
            "buffers": [{"byteLength": 0}]}
    if used_ext: gltf["extensionsUsed"] = sorted(used_ext)
    while len(g.bin) % 4: g.bin += b"\0"
    gltf["buffers"][0]["byteLength"] = len(g.bin)
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(g.bin))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(g.bin), 0x004E4942) + bytes(g.bin)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(out)
    return tris, len(out)

# ----------------------------------------------------------------------------
def build():
    root = build_scene()
    apply_pose(root, typing_pose(root))
    anims = build_animations(root)
    return root, anims

if __name__ == "__main__":
    root, anims = build()
    tris, size = write_glb(root, anims, OUT_GLB)
    sp, _ = world_of(root, "Screen")
    hp, _ = world_of(root, "Head")
    print(f"wrote {OUT_GLB}: {size/1024:.0f} KB, {tris} triangles, {len(anims)} animations")
    print("screen center:", np.round(sp, 4).tolist(), " head pivot:", np.round(hp, 4).tolist())
