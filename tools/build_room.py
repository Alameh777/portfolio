#!/usr/bin/env python3
"""
Procedural low-poly room around the desk, with BAKED LIGHTING -> GLB.

    python tools/build_room.py            ->  public/models/room.glb
    python tools/build_room.py --preview  ->  also previews/room_bake.png

Same style and pipeline as build_avatar.py (numpy only). The desk sits at the origin;
the room is built around it: floor y = 0, back wall z = -0.9, window on the left wall x = -1.6.

Spec §9 asks for a Cycles bake. Without Blender in the pipeline we bake here instead, per vertex:
  * ambient occlusion (cosine-weighted rays against box occluders: walls, desk, bed, you, ...)
  * the desk lamp (cone with a little leak), with shadows
  * moonlight through the window opening, with shadows (the patch on the floor)
  * diffuse sky light from the window
  * the monitor's glow
  * the warm string lights along the back wall
The result goes into COLOR_0 on one unlit material (KHR_materials_unlit), so at runtime the room
costs nothing to light. Only the avatar and desk (mohammad_desk.glb) use real-time lights.

Tweak ALBEDO / LIGHTS / EXPOSURE below and re-run.
"""
import math, os, sys, json, struct
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_avatar as B  # geometry helpers + GLB buffer utils

OUT_GLB = os.path.join(B.ROOT, "public", "models", "room.glb")
lin = lambda h: np.array(B.srgb_to_lin(h))

# ----------------------------------------------------------------------------
# ROOM LAYOUT (meters)
# ----------------------------------------------------------------------------
X0, X1 = -1.6, 2.45          # left wall .. right edge (camera side, open)
Z0, Z1 = -0.9, 2.9           # back wall .. front edge (open)
H = 2.75                     # ceiling
WIN = dict(z0=-0.35, z1=0.75, y0=1.05, y1=1.95)   # window opening in the left wall
WALL_T = 0.14                # wall thickness (window reveal depth)

# ----------------------------------------------------------------------------
# ALBEDO (sRGB) -- the lighting is baked on top
# ----------------------------------------------------------------------------
ALBEDO = {
    "wall": "#6A7398", "wall_trim": "#262B44", "floor_a": "#7A5236", "floor_b": "#6B4630", "floor_c": "#845A3B",
    "frame": "#D9D4C7", "curtain": "#30506A", "rod": "#2A2A2E",
    "shelf": "#9A6640", "book1": "#B23A48", "book2": "#2F5D8C", "book3": "#E8E2D0", "book4": "#3F7F5A", "book5": "#C98B2E",
    "cedar": "#2F7A45", "cedar_dark": "#24603A", "trunk": "#5A3A24", "base": "#3A2A20",
    "flag_red": "#E0262B", "flag_white": "#F4F1EA", "pole": "#C9A24A", "gold": "#E6B640",
    "cactus": "#4E9A5A", "pot": "#C2693E",
    "poster_frame": "#1E1F28",
    "bed_frame": "#4A3426", "mattress": "#E9E4DA", "blanket": "#2B3F6E", "blanket_fold": "#E9E4DA", "pillow": "#D7D3CC",
    "wire": "#1A1A1A",
}

# ----------------------------------------------------------------------------
# LIGHTS (linear rgb * intensity)
# ----------------------------------------------------------------------------
LAMP_POS = np.array([-0.49, 1.17, -0.48])
LAMP_DIR = B.nrm([0.25, -1.0, 0.05])           # the shade aims down at the desk
LAMP = lin("#FFC27A") * 1.25
MON_POS = np.array([0.0, 1.10, -0.46])
MON = lin("#5B7CFF") * 0.35
MOON_DIR = B.nrm([1.0, -0.72, 0.22])           # direction the moonlight travels (into the room)
MOON = lin("#9DB4FF") * 0.9
SKY = lin("#5C77C8") * 0.16                    # diffuse light from the window opening
AMBIENT = lin("#323B60") * 0.7
BOUNCE_POS = np.array([-0.25, 0.95, -0.15])   # warm light bouncing off the lamp-lit desk
BOUNCE = lin("#FFB878") * 0.11
STRING = lin("#FFC76E") * 0.035                # per bulb
EXPOSURE = 1.0

# ----------------------------------------------------------------------------
# geometry helpers
# ----------------------------------------------------------------------------
def grid(origin, u, v, nu, nv):
    """Subdivided quad (shared verts, smooth) from origin spanning vectors u, v."""
    origin, u, v = (np.asarray(a, float) for a in (origin, u, v))
    V = np.array([origin + u * (i / nu) + v * (j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    F = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            F += [[a, a + 1, a + nu + 2], [a, a + nu + 2, a + nu + 1]]
    F = np.array(F)
    # wind so the normal is u x v
    n = np.cross(u, v)
    a_, b_, c_ = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if np.dot(np.cross(b_[0] - a_[0], c_[0] - a_[0]), n) < 0: F = F[:, ::-1]
    return B.Geo(V, F, smooth=True)

def cells(length, size):
    return max(1, int(math.ceil(abs(length) / size)))

def gbox(sx, sy, sz, center=(0, 0, 0), cell=0.12):
    """Box with each face subdivided (for smooth baked gradients on big pieces)."""
    cx, cy, cz = center; hx, hy, hz = sx / 2, sy / 2, sz / 2
    nx, ny, nz = cells(sx, cell), cells(sy, cell), cells(sz, cell)
    return [
        grid((cx - hx, cy + hy, cz + hz), (sx, 0, 0), (0, 0, -sz), nx, nz),   # top (+Y)
        grid((cx - hx, cy - hy, cz - hz), (sx, 0, 0), (0, 0, sz), nx, nz),    # bottom
        grid((cx - hx, cy - hy, cz + hz), (sx, 0, 0), (0, sy, 0), nx, ny),    # front (+Z)
        grid((cx + hx, cy - hy, cz - hz), (-sx, 0, 0), (0, sy, 0), nx, ny),   # back
        grid((cx + hx, cy - hy, cz + hz), (0, 0, -sz), (0, sy, 0), nz, ny),   # right (+X)
        grid((cx - hx, cy - hy, cz - hz), (0, 0, sz), (0, sy, 0), nz, ny),    # left
    ]

# A piece = (node name, albedo key, list of Geo). Built pieces are baked together.
PIECES = []
def piece(node, key, *geos):
    PIECES.append((node, key, B.flat(list(geos))))

# Occluders for the bake: axis-aligned boxes (min, max)
OCC = []
def occ(mn, mx):
    OCC.append((np.array(mn, float), np.array(mx, float)))

# ----------------------------------------------------------------------------
# the room
# ----------------------------------------------------------------------------
def build_shell():
    rng = np.random.default_rng(3)
    # floor planks along X
    w = 0.16; z = Z0; k = 0
    while z < Z1 - 1e-6:
        z2 = min(z + w, Z1)
        key = ("floor_a", "floor_b", "floor_c")[rng.integers(0, 3)]
        piece("Floor", key, grid((X0, 0, z2), (X1 - X0, 0, 0), (0, 0, -(z2 - z)), cells(X1 - X0, 0.12), 1))
        z = z2; k += 1
    occ((X0 - 1, -0.2, Z0 - 1), (X1 + 1, 0.0, Z1 + 1))                       # floor slab

    # back wall (faces +Z)
    piece("Walls", "wall", grid((X0, 0, Z0), (X1 - X0, 0, 0), (0, H, 0), cells(X1 - X0, 0.09), cells(H, 0.09)))
    occ((X0 - 1, 0, Z0 - 0.3), (X1 + 1, H + 1, Z0))
    # left wall (faces +X) around the window opening
    def left(z0, z1, y0, y1):
        piece("Walls", "wall", grid((X0, y0, z1), (0, 0, -(z1 - z0)), (0, y1 - y0, 0), cells(z1 - z0, 0.09), cells(y1 - y0, 0.09)))
        occ((X0 - WALL_T, y0, z0), (X0, y1, z1))
    left(Z0, Z1, 0, WIN["y0"])
    left(Z0, Z1, WIN["y1"], H)
    left(Z0, WIN["z0"], WIN["y0"], WIN["y1"])
    left(WIN["z1"], Z1, WIN["y0"], WIN["y1"])
    # window reveal (the wall's thickness inside the opening)
    zc = (WIN["z0"] + WIN["z1"]) / 2; yc = (WIN["y0"] + WIN["y1"]) / 2
    wz = WIN["z1"] - WIN["z0"]; wy = WIN["y1"] - WIN["y0"]
    piece("Window", "wall", grid((X0 - WALL_T, WIN["y0"], WIN["z0"]), (WALL_T, 0, 0), (0, 0, wz), 2, cells(wz, 0.1)))         # sill face (up)
    piece("Window", "wall", grid((X0 - WALL_T, WIN["y1"], WIN["z1"]), (WALL_T, 0, 0), (0, 0, -wz), 2, cells(wz, 0.1)))        # head (down)
    piece("Window", "wall", grid((X0 - WALL_T, WIN["y0"], WIN["z0"]), (0, wy, 0), (WALL_T, 0, 0), cells(wy, 0.1), 2))         # jamb (+Z)
    piece("Window", "wall", grid((X0, WIN["y0"], WIN["z1"]), (0, wy, 0), (-WALL_T, 0, 0), cells(wy, 0.1), 2))                 # jamb (-Z)
    occ((X0 - 1, H, Z0 - 1), (X1 + 1, H + 0.3, Z1 + 1))                        # ceiling (occluder only)

    # baseboards
    piece("Walls", "wall_trim", gbox(X1 - X0, 0.09, 0.016, (X0 + (X1 - X0) / 2, 0.045, Z0 + 0.008), 0.2))
    piece("Walls", "wall_trim", gbox(0.016, 0.09, Z1 - Z0, (X0 + 0.008, 0.045, Z0 + (Z1 - Z0) / 2), 0.2))

def build_window():
    zc = (WIN["z0"] + WIN["z1"]) / 2; yc = (WIN["y0"] + WIN["y1"]) / 2
    wz = WIN["z1"] - WIN["z0"]; wy = WIN["y1"] - WIN["y0"]
    fx = X0 - WALL_T + 0.05
    for (sx, sy, sz, c) in [
        (0.05, 0.05, wz, (fx, WIN["y1"] - 0.025, zc)), (0.05, 0.05, wz, (fx, WIN["y0"] + 0.025, zc)),
        (0.05, wy, 0.05, (fx, yc, WIN["z0"] + 0.025)), (0.05, wy, 0.05, (fx, yc, WIN["z1"] - 0.025)),
        (0.035, wy, 0.03, (fx, yc, zc)), (0.035, 0.03, wz, (fx, yc + 0.1, zc)),
    ]:
        piece("Window", "frame", B.box(sx, sy, sz, c))
    piece("Window", "frame", gbox(0.12, 0.035, wz + 0.14, (X0 + 0.04, WIN["y0"] - 0.015, zc), 0.1))   # sill board

    # curtain rod + two folded curtains
    piece("Window", "rod", B.mv(B.cylinder(0.012, 0.012, 0, wz + 0.9, 8), (X0 + 0.09, WIN["y1"] + 0.22, WIN["z0"] - 0.45), B.q_euler(x=90)))
    for z_start, z_end in ((WIN["z0"] - 0.42, WIN["z0"] + 0.05), (WIN["z1"] - 0.05, WIN["z1"] + 0.42)):
        folds = 7; top = WIN["y1"] + 0.2; bottom = 0.55
        V = []; F = []
        nz = folds * 2; ny = 8
        for j in range(ny + 1):
            y = top - (top - bottom) * j / ny
            for i in range(nz + 1):
                z = z_start + (z_end - z_start) * i / nz
                x = X0 + 0.07 + (0.035 if i % 2 else 0.0) + 0.01 * j / ny
                V.append([x, y, z])
        for j in range(ny):
            for i in range(nz):
                a = j * (nz + 1) + i
                F += [[a, a + nz + 2, a + 1], [a, a + nz + 1, a + nz + 2]]
        g = B.Geo(np.array(V), np.array(F), smooth=False)
        piece("Curtains", "curtain", g)
        # make both sides visible: a back copy facing the wall
        piece("Curtains", "curtain", B.Geo(np.array(V) - [0.004, 0, 0], np.array(F)[:, ::-1], smooth=False))

def build_shelf():
    # two floating shelves on the back wall, left of the desk
    x0, x1 = -1.48, -0.82; xc = (x0 + x1) / 2
    for y in (1.42, 1.84):
        piece("Shelf", "shelf", gbox(x1 - x0, 0.03, 0.22, (xc, y, Z0 + 0.11), 0.1))
        occ((x0, y - 0.015, Z0), (x1, y + 0.015, Z0 + 0.22))
        for bx in (x0 + 0.06, x1 - 0.06):
            piece("Shelf", "rod", B.box(0.02, 0.06, 0.16, (bx, y - 0.045, Z0 + 0.08)))
    # lower shelf: books + cedar figurine
    y = 1.435; bx = x0 + 0.03
    for key, h, w, tilt in (("book1", 0.24, 0.035, 0), ("book2", 0.21, 0.03, 0), ("book3", 0.25, 0.04, 0),
                            ("book4", 0.19, 0.032, 0), ("book5", 0.22, 0.036, -14)):
        piece("Shelf", key, B.box(w, h, 0.16).moved((bx + w / 2, y + h / 2, Z0 + 0.1), B.q_euler(z=tilt)))
        bx += w + (0.03 if tilt else 0.004)
    occ((x0, y, Z0 + 0.02), (x0 + 0.22, y + 0.25, Z0 + 0.18))
    # the cedar (Lebanon's tree): layered flat tiers on a trunk, on a little plinth
    cx, cz = -0.98, Z0 + 0.11
    piece("Cedar", "base", B.box(0.13, 0.025, 0.1, (cx, y + 0.0125, cz)))
    piece("Cedar", "trunk", B.mv(B.cylinder(0.012, 0.009, 0, 0.2, 8), (cx, y + 0.025, cz)))
    for i, (r, hy) in enumerate(((0.085, 0.06), (0.07, 0.105), (0.052, 0.145), (0.032, 0.18))):
        key = "cedar" if i % 2 == 0 else "cedar_dark"
        piece("Cedar", key, B.mv(B.cylinder(r, r * 0.35, 0, 0.03, 10, smooth=False), (cx, y + hy, cz), B.q_euler(y=i * 17)))
    # upper shelf: Lebanese flag on a stand, a small trophy, a cactus
    y = 1.855
    fx, fz = -1.38, Z0 + 0.11
    piece("Flag", "base", B.box(0.06, 0.015, 0.05, (fx, y + 0.0075, fz)))
    piece("Flag", "pole", B.mv(B.cylinder(0.004, 0.004, 0, 0.22, 6), (fx, y + 0.015, fz)))
    fw, fh = 0.15, 0.1; top = y + 0.225; left = fx + 0.004
    piece("Flag", "flag_red", B.box(fw, fh / 4, 0.003, (left + fw / 2, top - fh / 8, fz)))
    piece("Flag", "flag_white", B.box(fw, fh / 2, 0.003, (left + fw / 2, top - fh / 2, fz)))
    piece("Flag", "flag_red", B.box(fw, fh / 4, 0.003, (left + fw / 2, top - fh * 7 / 8, fz)))
    for i, (r, dy) in enumerate(((0.022, -0.016), (0.016, -0.004), (0.010, 0.007))):   # tiny cedar on the flag
        tri = np.array([[-r, 0, 0], [r, 0, 0], [0, 0.014, 0]]) + [left + fw / 2, top - fh / 2 + dy, fz + 0.0022]
        piece("Flag", "cedar", B.Geo(tri, np.array([[0, 1, 2]])), B.Geo(tri - [0, 0, 0.0044], np.array([[0, 2, 1]])))
    tx = -1.08
    piece("Shelf", "gold", B.box(0.05, 0.015, 0.04, (tx, y + 0.0075, fz)))
    piece("Shelf", "gold", B.mv(B.cylinder(0.008, 0.008, 0, 0.03, 6), (tx, y + 0.015, fz)))
    piece("Shelf", "gold", B.mv(B.cylinder(0.012, 0.032, 0, 0.05, 10), (tx, y + 0.045, fz)))
    piece("Shelf", "pot", B.mv(B.cylinder(0.03, 0.035, 0, 0.05, 10), (-0.9, y, fz)))
    piece("Shelf", "cactus", B.ellipsoid(0.022, 0.05, 0.022, 8, 6, center=(-0.9, y + 0.09, fz)))
    piece("Shelf", "cactus", B.ellipsoid(0.012, 0.025, 0.012, 6, 4, center=(-0.875, y + 0.1, fz)).moved(q=None))

def build_poster():
    # framed "sunset over the sea" on the back wall, right of the monitor (colors baked per vertex below)
    x0, x1, y0, y1 = 0.95, 1.55, 1.22, 1.92
    piece("Poster", "poster_frame", B.box(x1 - x0 + 0.05, y1 - y0 + 0.05, 0.02, ((x0 + x1) / 2, (y0 + y1) / 2, Z0 + 0.01)))
    g = grid((x0, y0, Z0 + 0.021), (x1 - x0, 0, 0), (0, y1 - y0, 0), 30, 36)
    POSTER.append((g, (x0, x1, y0, y1)))
    piece("Poster", "POSTER", g)

POSTER = []
def poster_albedo(P):
    """Pixel-art-ish sunset over the Mediterranean, by position."""
    x0, x1, y0, y1 = POSTER[0][1]
    u = (P[:, 0] - x0) / (x1 - x0); v = (P[:, 1] - y0) / (y1 - y0)
    sky = np.stack([np.interp(v, [0.35, 0.6, 1.0], [1.0, 0.95, 0.35]),
                    np.interp(v, [0.35, 0.6, 1.0], [0.55, 0.35, 0.18]),
                    np.interp(v, [0.35, 0.6, 1.0], [0.25, 0.45, 0.55])], 1)
    sea = np.stack([np.full_like(v, 0.08), np.interp(v, [0, 0.35], [0.12, 0.3]), np.interp(v, [0, 0.35], [0.3, 0.55])], 1)
    col = np.where((v > 0.35)[:, None], sky, sea)
    # sun half-sunk on the horizon, a few short glints under it
    sun = ((u - 0.5) ** 2 + ((v - 0.35) * 0.85) ** 2) < 0.012
    col[sun & (v >= 0.35)] = [1.0, 0.82, 0.4]
    rows = np.round(v * 36)
    glint = (v < 0.33) & (rows % 3 == 0) & (np.abs(u - 0.5) < 0.05 + 0.25 * v)
    col[glint] = [0.95, 0.6, 0.35]
    return np.clip(col, 0, 1)

def build_bed():
    x0, x1, z0, z1 = 1.25, 2.4, Z0 + 0.02, 1.15
    xc, zc = (x0 + x1) / 2, (z0 + z1) / 2
    piece("Bed", "bed_frame", gbox(x1 - x0, 0.28, z1 - z0, (xc, 0.14, zc), 0.15))
    piece("Bed", "bed_frame", gbox(x1 - x0, 0.95, 0.06, (xc, 0.475, z0 + 0.03), 0.12))      # headboard
    piece("Bed", "mattress", gbox(x1 - x0 - 0.06, 0.18, z1 - z0 - 0.1, (xc, 0.37, zc + 0.02), 0.12))
    piece("Bed", "blanket", gbox(x1 - x0 - 0.02, 0.05, (z1 - z0) * 0.62, (xc, 0.475, z1 - (z1 - z0) * 0.31 - 0.03), 0.1))
    piece("Bed", "blanket_fold", gbox(x1 - x0 - 0.02, 0.06, 0.08, (xc, 0.48, z1 - (z1 - z0) * 0.62 - 0.05), 0.1))
    for px in (xc - 0.27, xc + 0.27):
        piece("Bed", "pillow", B.ellipsoid(0.24, 0.06, 0.13, 12, 6, center=(px, 0.5, z0 + 0.22)))
    occ((x0, 0, z0), (x1, 0.46, z1))
    occ((x0, 0, z0), (x1, 0.95, z0 + 0.06))

STRING_BULBS = []
def build_string_lights():
    # warm fairy lights hanging in scallops along the top of the back wall
    xs = np.linspace(X0 + 0.15, X1 - 0.2, 5)
    pts = []
    for a, b in zip(xs[:-1], xs[1:]):
        for t in np.linspace(0, 1, 16, endpoint=False):
            x = a + (b - a) * t
            y = 2.3 - 0.13 * math.sin(math.pi * t)
            pts.append([x, y, Z0 + 0.04])
    pts.append([xs[-1], 2.3, Z0 + 0.04])
    pts = np.array(pts)
    for p, q in zip(pts[:-1], pts[1:]):
        d = q - p; L = np.linalg.norm(d)
        piece("StringLights", "wire", B.mv(B.cylinder(0.003, 0.003, 0, L, 4, caps=False, smooth=False), p, B.q_from_to([0, 1, 0], d / L)))
    for i, p in enumerate(pts[::2]):
        STRING_BULBS.append(p - [0, 0.025, -0.01])

# desk + character occluders (approximate boxes of mohammad_desk.glb)
def desk_occluders():
    occ((-0.75, 0.705, -0.72), (0.75, 0.74, 0.0))      # desk top
    occ((0.48, 0.74, -0.61), (0.68, 1.18, -0.19))      # PC tower
    occ((-0.3, 0.93, -0.53), (0.3, 1.27, -0.47))       # monitor
    occ((-0.13, 0.74, -0.62), (0.13, 0.76, -0.44))     # monitor foot
    occ((-0.27, 0.40, 0.20), (0.27, 0.55, 0.72))       # chair seat
    occ((-0.25, 0.55, 0.62), (0.25, 1.08, 0.72))       # chair back
    occ((-0.2, 0.45, 0.05), (0.2, 1.35, 0.48))         # me
    occ((-0.17, 0.05, -0.2), (0.17, 0.52, 0.45))       # my legs
    occ((-0.46, 0.74, -0.65), (-0.33, 0.99, -0.46))    # books on the desk
    for sx in (-1, 1):
        for sz in (-0.66, -0.06):
            occ((sx * 0.69 - 0.025, 0, sz - 0.025), (sx * 0.69 + 0.025, 0.705, sz + 0.025))  # desk legs

# ----------------------------------------------------------------------------
# the bake
# ----------------------------------------------------------------------------
def ray_hits(O, D, maxd):
    """Distance to the nearest occluder box along each ray (inf if none within maxd). O, D: (R,3)."""
    mn = np.stack([b[0] for b in OCC]); mx = np.stack([b[1] for b in OCC])
    out = np.full(len(O), np.inf)
    for s in range(0, len(O), 8000):
        o = O[s:s + 8000, None, :]; d = D[s:s + 8000, None, :]
        inv = 1.0 / np.where(np.abs(d) < 1e-9, 1e-9, d)
        t1 = (mn[None] - o) * inv; t2 = (mx[None] - o) * inv
        tmin = np.minimum(t1, t2).max(2); tmax = np.maximum(t1, t2).min(2)
        hit = (tmax >= np.maximum(tmin, 1e-4)) & (tmin < maxd[s:s + 8000, None] if np.ndim(maxd) else tmin < maxd)
        t = np.where(hit, np.maximum(tmin, 0), np.inf).min(1)
        out[s:s + 8000] = t
    return out

def visible(P, L):
    """1 where the segment from P to L (points or per-row) is unblocked."""
    D = L - P; dist = np.linalg.norm(D, axis=1); D = D / dist[:, None]
    return (ray_hits(P, D, dist - 0.02) == np.inf).astype(float)

def hemisphere(n_rays, rng):
    u = rng.random((n_rays, 2))
    r = np.sqrt(u[:, 0]); th = 2 * np.pi * u[:, 1]
    return np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(1 - u[:, 0])], 1)   # cosine-weighted, +Z up

def bake(P, N):
    rng = np.random.default_rng(7)
    P0 = P + N * 0.012
    # --- ambient occlusion (cosine-weighted, distance-attenuated)
    samples = hemisphere(40, rng)
    up = np.where(np.abs(N[:, 1:2]) < 0.9, [[0, 1, 0]], [[1, 0, 0]])
    T = np.cross(up, N); T /= np.linalg.norm(T, axis=1, keepdims=True); Bt = np.cross(N, T)
    occl = np.zeros(len(P)); MAXD = 0.9
    for s in samples:
        D = T * s[0] + Bt * s[1] + N * s[2]
        t = ray_hits(P0, D, MAXD)
        occl += np.where(np.isfinite(t), 1 - t / MAXD, 0) ** 0.7
    ao = 1 - 0.9 * occl / len(samples)

    light = AMBIENT[None] * ao[:, None]

    # --- desk lamp: cone + leak, shadowed
    d = LAMP_POS - P0; dist = np.linalg.norm(d, axis=1); L = d / dist[:, None]
    ndl = np.clip((N * L).sum(1), 0, 1)
    cone = np.clip(((-L * LAMP_DIR).sum(1) - 0.35) / 0.65, 0, 1) ** 0.8 + 0.12
    light += LAMP[None] * (ndl * cone / (dist ** 2 + 0.05) * visible(P0, np.broadcast_to(LAMP_POS, P0.shape)))[:, None]

    # --- monitor glow (one-sided, faces +Z)
    d = MON_POS - P0; dist = np.linalg.norm(d, axis=1); L = d / dist[:, None]
    emit = np.clip(-L[:, 2], 0, 1)
    light += MON[None] * (np.clip((N * L).sum(1), 0, 1) * emit / (dist ** 2 + 0.1) * visible(P0, np.broadcast_to(MON_POS, P0.shape)))[:, None]

    # --- moonlight through the window opening
    L = -MOON_DIR
    t = (X0 - WALL_T / 2 - P0[:, 0]) / L[0]
    hitp = P0 + L[None] * t[:, None]
    through = (t > 0) & (hitp[:, 2] > WIN["z0"]) & (hitp[:, 2] < WIN["z1"]) & (hitp[:, 1] > WIN["y0"]) & (hitp[:, 1] < WIN["y1"])
    vis = np.zeros(len(P))
    if through.any():
        idx = np.where(through)[0]
        vis[idx] = visible(P0[idx], hitp[idx] + L[None] * 0.05)
    light += MOON[None] * (np.clip((N @ L), 0, 1) * vis)[:, None]

    # --- diffuse sky light from the window (a few samples over the opening)
    sky = np.zeros(len(P))
    for zz in np.linspace(WIN["z0"] + 0.1, WIN["z1"] - 0.1, 3):
        for yy in np.linspace(WIN["y0"] + 0.1, WIN["y1"] - 0.1, 3):
            S = np.array([X0 + 0.02, yy, zz])
            d = S - P0; dist = np.linalg.norm(d, axis=1); L = d / dist[:, None]
            cos_r = np.clip((N * L).sum(1), 0, 1); cos_e = np.clip(-L[:, 0], 0, 1)
            sky += cos_r * cos_e / (dist ** 2 + 0.3) * visible(P0, np.broadcast_to(S, P0.shape))
    light += SKY[None] * (sky / 9)[:, None]

    # --- warm bounce from the desk (soft, unshadowed: indirect light gets around corners)
    d = BOUNCE_POS - P0; dist = np.linalg.norm(d, axis=1); L = d / dist[:, None]
    light += BOUNCE[None] * ((np.clip((N * L).sum(1), 0, 1) * 0.8 + 0.2) / (dist ** 2 + 0.6) * ao)[:, None]

    # --- string lights
    for b in STRING_BULBS:
        d = b - P0; dist = np.linalg.norm(d, axis=1); L = d / dist[:, None]
        light += STRING[None] * (np.clip((N * L).sum(1), 0, 1) / (dist ** 2 + 0.02))[:, None]

    return light * EXPOSURE

# ----------------------------------------------------------------------------
# GLB with vertex colors + unlit material
# ----------------------------------------------------------------------------
def write_room(path):
    g = B.GLB()
    materials = [
        {"name": "RoomBaked", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0, "roughnessFactor": 1},
         "extensions": {"KHR_materials_unlit": {}}},
        {"name": "StringBulb", "pbrMetallicRoughness": {"baseColorFactor": B.srgb_to_lin("#FFD27A") + [1], "metallicFactor": 0, "roughnessFactor": 1},
         "emissiveFactor": B.srgb_to_lin("#FFC76E"), "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 5.0}}},
    ]
    # gather everything per node, bake all vertices in one pass
    by_node = {}
    for node, key, geos in PIECES:
        by_node.setdefault(node, []).append((key, geos))
    allP, allN, spans = [], [], []
    for node, parts in by_node.items():
        for key, geos in parts:
            p, n, _, idx = B.mesh_arrays(geos)
            if key == "POSTER":
                alb = poster_albedo(p)
            else:
                alb = np.broadcast_to(lin(ALBEDO[key]), p.shape).copy()
            spans.append((node, p, n, idx, alb))
            allP.append(p); allN.append(n)
    P = np.concatenate(allP).astype(float); N = np.concatenate(allN).astype(float)
    print(f"baking {len(P)} vertices against {len(OCC)} occluders...")
    light = bake(P, N)

    nodes, meshes = [], []
    off = 0; tris = 0
    node_prims = {}
    for node, p, n, idx, alb in spans:
        c = np.clip(alb * light[off:off + len(p)], 0, 1).astype(np.float32); off += len(p)
        attrs = {"POSITION": g.accessor(p, "VEC3", 34962, True), "NORMAL": g.accessor(n, "VEC3", 34962),
                 "COLOR_0": g.accessor(c, "VEC3", 34962)}
        ii = idx.astype(np.uint16) if idx.max() < 65535 else idx
        node_prims.setdefault(node, []).append({"attributes": attrs, "indices": g.accessor(ii.reshape(-1), "SCALAR", 34963), "material": 0})
        tris += len(idx)
    # emissive bulbs (not baked)
    bulbs = B.flat([B.ellipsoid(0.014, 0.02, 0.014, 6, 4, center=tuple(b)) for b in STRING_BULBS])
    p, n, _, idx = B.mesh_arrays(bulbs)
    node_prims.setdefault("StringLights", []).append({"attributes": {"POSITION": g.accessor(p, "VEC3", 34962, True), "NORMAL": g.accessor(n, "VEC3", 34962)},
                                                      "indices": g.accessor(idx.astype(np.uint16).reshape(-1), "SCALAR", 34963), "material": 1})
    tris += len(idx)

    children = []
    for name, prims in node_prims.items():
        meshes.append({"name": name + "_mesh", "primitives": prims})
        nodes.append({"name": name, "mesh": len(meshes) - 1})
        children.append(len(nodes) - 1)
    nodes.append({"name": "Room", "children": children,
                  "extras": {"generator": "tools/build_room.py", "bakedLighting": "COLOR_0 on an unlit material"}})
    gltf = {"asset": {"version": "2.0", "generator": "build_room.py (procedural + baked)"},
            "scene": 0, "scenes": [{"name": "Room", "nodes": [len(nodes) - 1]}],
            "nodes": nodes, "meshes": meshes, "materials": materials,
            "accessors": g.acc, "bufferViews": g.views, "buffers": [{"byteLength": 0}],
            "extensionsUsed": ["KHR_materials_unlit", "KHR_materials_emissive_strength"]}
    while len(g.bin) % 4: g.bin += b"\0"
    gltf["buffers"][0]["byteLength"] = len(g.bin)
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(g.bin))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(g.bin), 0x004E4942) + bytes(g.bin)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(out)
    return tris, len(out), P, light

def build():
    PIECES.clear(); OCC.clear(); STRING_BULBS.clear(); POSTER.clear()
    build_shell(); build_window(); build_shelf(); build_poster(); build_bed(); build_string_lights(); desk_occluders()

if __name__ == "__main__":
    build()
    tris, size, P, light = write_room(OUT_GLB)
    print(f"wrote {OUT_GLB}: {size / 1024:.0f} KB, {tris} triangles, light range {light.min():.3f}..{light.max():.3f}")
