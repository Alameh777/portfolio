#!/usr/bin/env python3
"""Tiny numpy software renderer to preview mohammad_desk without a browser.
python3 tools/preview.py  ->  previews/*.png
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_avatar as B

OUT = os.path.join(B.ROOT, "previews")

def slerp(a, b, t):
    a, b = B.nrm(a), B.nrm(b); d = np.dot(a, b)
    if d < 0: b, d = -b, -d
    if d > 0.9995: return B.nrm(a + t * (b - a))
    th = math.acos(d); return (math.sin((1 - t) * th) * a + math.sin(t * th) * b) / math.sin(th)

def sample(anims, name, t):
    tracks = dict(anims)[name]; pose = {}
    for node, (T, Q) in tracks.items():
        T = np.asarray(T)
        if t <= T[0]: pose[node] = Q[0]; continue
        if t >= T[-1]: pose[node] = Q[-1]; continue
        i = np.searchsorted(T, t) - 1; f = (t - T[i]) / (T[i + 1] - T[i])
        pose[node] = slerp(np.asarray(Q[i]), np.asarray(Q[i + 1]), f)
    return pose

def gather(root, pose=None, hide=()):
    pose = pose or {}; tris, cols, emis = [], [], []
    def rec(n, P, Q):
        if n.name in hide: return
        q = pose.get(n.name, n.r)
        P2 = P + B.q_rot(Q, n.t); Q2 = B.q_mul(Q, q); M = B.q_mat(Q2)
        for m, geos in n.geos.items():
            col, _, _, em, strength, _ = B.MATERIALS[m]
            c = np.array([int(col[i:i+2], 16) for i in (1, 3, 5)]) / 255
            e = (np.array([int(em[i:i+2], 16) for i in (1, 3, 5)]) / 255 * min(1, strength * 0.5)) if em else np.zeros(3)
            for g in geos:
                W = g.V @ M.T + P2
                tris.append(W[g.F]); cols.append(np.repeat(c[None], len(g.F), 0)); emis.append(np.repeat(e[None], len(g.F), 0))
        for c in n.children: rec(c, P2, Q2)
    rec(root, np.zeros(3), B.QI.copy())
    return np.concatenate(tris), np.concatenate(cols), np.concatenate(emis)

def render(root, eye, target, fov=35, size=(900, 900), pose=None, hide=(), ss=2, bg=(18, 20, 30)):
    W, H = size[0] * ss, size[1] * ss
    T, C, E = gather(root, pose, hide)
    eye, target = np.asarray(eye, float), np.asarray(target, float)
    f = B.nrm(target - eye); r = B.nrm(np.cross(f, [0, 1, 0])); u = np.cross(r, f)
    V = T - eye
    x, y, z = V @ r, V @ u, V @ f          # z = depth (forward)
    keep = (z > 0.02).all(1); x, y, z, T, C, E = x[keep], y[keep], z[keep], T[keep], C[keep], E[keep]
    k = (H / 2) / math.tan(math.radians(fov) / 2)
    sx = W / 2 + k * x / z; sy = H / 2 - k * y / z
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    cen = T.mean(1); vd = B.nrm(eye) if False else (eye - cen)
    flip = np.einsum("ij,ij->i", n, vd) < 0; n[flip] *= -1
    key = B.nrm([-0.45, 0.8, 0.55]); fill = B.nrm([0.6, 0.3, -0.7]); scr = B.nrm([0, 0.1, 1])
    lam = 0.32 + 0.6 * np.clip(n @ key, 0, 1) + 0.18 * np.clip(n @ fill, 0, 1)
    rim = 0.18 * np.clip(n @ B.nrm([0, 0.0, 1.0]), 0, 1) * (cen[:, 2] > -0.45)
    shade = C * lam[:, None] + rim[:, None] * np.array([0.35, 0.5, 1.0]) + E
    shade = np.clip(shade, 0, 1)
    img = np.zeros((H, W, 3)); img[:] = np.array(bg) / 255
    zb = np.full((H, W), np.inf)
    for i in range(len(T)):
        xs, ys, zs = sx[i], sy[i], z[i]
        x0, x1 = max(int(xs.min()), 0), min(int(xs.max()) + 1, W - 1)
        y0, y1 = max(int(ys.min()), 0), min(int(ys.max()) + 1, H - 1)
        if x0 > x1 or y0 > y1: continue
        px, py = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, bx, cx), (ay, by, cy) = xs, ys
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den
        w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den
        w2 = 1 - w0 - w1
        m = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        if not m.any(): continue
        iz = w0 / zs[0] + w1 / zs[1] + w2 / zs[2]; d = 1 / np.maximum(iz, 1e-9)
        sub = zb[y0:y1 + 1, x0:x1 + 1]
        m &= d < sub
        sub[m] = d[m]; img[y0:y1 + 1, x0:x1 + 1][m] = shade[i]
    im = Image.fromarray((img * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    return im

def label(im, text):
    d = ImageDraw.Draw(im); d.rectangle([0, 0, im.width, 28], fill=(0, 0, 0)); d.text((10, 8), text, fill=(230, 230, 230)); return im

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    root, anims = B.build()
    views = [
        ("01_title_shot", dict(eye=(2.2, 1.7, 2.6), target=(0, 0.85, -0.1), fov=38), {}, ()),
        ("02_front_three_quarter", dict(eye=(-1.25, 1.55, -1.05), target=(0, 0.95, 0.2), fov=40), {}, ()),
        ("03_face_closeup", dict(eye=(0.12, 1.25, -0.42), target=(0, 1.2, 0.29), fov=32), {}, ("Monitor",)),
        ("04_wave", dict(eye=(2.0, 1.5, 2.2), target=(0, 1.0, 0.1), fov=34), sample(anims, "Wave", 1.05), ()),
        ("05_side", dict(eye=(-2.4, 1.2, 0.1), target=(0, 0.85, -0.05), fov=40), {}, ()),
        ("06_look_at_camera", dict(eye=(1.3, 1.35, 1.5), target=(0, 1.15, 0.25), fov=30), sample(anims, "LookAtCamera", 1.2), ()),
    ]
    which = sys.argv[1:] or [v[0] for v in views]
    for name, cam, pose, hide in views:
        if name not in which: continue
        im = render(root, pose=pose, hide=hide, **cam)
        im.save(os.path.join(OUT, name + ".png")); print("saved", name)
