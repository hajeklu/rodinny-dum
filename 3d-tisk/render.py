"""Preview of the house STL: two flat-shaded orthographic views with a z-buffer, saved as one PNG.

Usage: python render.py <file.stl> <out.png>
Colours are only for the preview: lawn = up-facing faces at the lowest top level, roof = 45° slopes facing up.
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

STL, OUT = sys.argv[1], sys.argv[2]


def load(path):
    raw = open(path, "rb").read()
    n = int(np.frombuffer(raw[80:84], "<u4")[0])
    rec = np.frombuffer(raw[84:84 + n * 50], dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    return rec["v"].astype(float)


def colours(tris):
    nrm = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    zmax = tris[..., 2].max(1)
    up = nrm[:, 2] > 0.99
    lawn_top = tris[up][..., 2].min()
    col = np.tile([0.93, 0.91, 0.86], (len(tris), 1))  # walls, paving, deck
    col[(nrm[:, 2] > 0.5) & (nrm[:, 2] < 0.9)] = [0.55, 0.60, 0.64]  # roof slopes
    col[zmax <= lawn_top + 0.01] = [0.62, 0.55, 0.45]  # plate edge
    col[up & (zmax <= lawn_top + 0.01)] = [0.62, 0.74, 0.55]  # lawn
    return col


def view(tris, col, az, el, W, H, pad=0.05):
    a, e = np.radians(az), np.radians(el)
    # camera basis: looking from direction (cos e cos a, cos e sin a, sin e) toward the origin, Z up
    d = np.array([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)])
    r = np.cross([0, 0, 1], d)
    r /= np.linalg.norm(r)
    u = np.cross(d, r)
    P = tris @ np.stack([r, u, d], 1)  # (n, 3, 3): screen x, screen y, depth (toward camera)
    lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0)
    s = min(W * (1 - 2 * pad) / (hi[0] - lo[0]), H * (1 - 2 * pad) / (hi[1] - lo[1]))
    ox, oy = (W - s * (hi[0] - lo[0])) / 2, (H - s * (hi[1] - lo[1])) / 2
    X = (P[..., 0] - lo[0]) * s + ox
    Y = H - ((P[..., 1] - lo[1]) * s + oy)
    Z = P[..., 2]
    nrm = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    light = np.array([-0.35, 0.55, 0.76])
    light /= np.linalg.norm(light)
    shade = 0.38 + 0.62 * np.clip(nrm @ light, 0, 1) * 0.85 + 0.15 * np.clip(nrm @ d, 0, 1)
    zbuf = np.full((H, W), -np.inf)
    img = np.ones((H, W, 3)) * np.array([0.965, 0.968, 0.96])
    facing = nrm @ d > -1e-9
    for i in np.nonzero(facing)[0]:
        xs, ys, zs = X[i], Y[i], Z[i]
        x0, x1 = int(max(0, np.floor(xs.min()))), int(min(W - 1, np.ceil(xs.max())))
        y0, y1 = int(max(0, np.floor(ys.min()))), int(min(H - 1, np.ceil(ys.max())))
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = zip(xs, ys)
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-12:
            continue
        w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        z = w0 * zs[0] + w1 * zs[1] + w2 * zs[2]
        sub = zbuf[y0:y1 + 1, x0:x1 + 1]
        m = inside & (z > sub)
        sub[m] = z[m]
        img[y0:y1 + 1, x0:x1 + 1][m] = col[i] * shade[i]
    # outline: depth jumps bigger than a sloped surface makes over a few pixels
    zb = np.where(np.isfinite(zbuf), zbuf, -1e9)
    jump = 4.0 / s
    edge = (np.abs(np.diff(zb, axis=0, prepend=zb[:1])) > jump) | (np.abs(np.diff(zb, axis=1, prepend=zb[:, :1])) > jump)
    img[edge] = img[edge] * 0.45
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))


tris = load(STL)
col = colours(tris)
W, H = 1000, 760
views = [("Od příjezdové cesty", 330, 30), ("Od terasy", 150, 30)]
sheet = Image.new("RGB", (W * len(views), H + 56), (246, 247, 245))
try:
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 26)
except OSError:
    font = ImageFont.load_default()
for k, (title, az, el) in enumerate(views):
    sheet.paste(view(tris, col, az, el, W, H), (k * W, 56))
    ImageDraw.Draw(sheet).text((k * W + 24, 16), title, fill=(34, 49, 42), font=font)
sheet.save(OUT)
print("saved", OUT)
