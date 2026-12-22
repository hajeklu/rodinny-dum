"""STL for 3D printing from the rodinny-dum 3D model (index.html): the house shell on a flat terrain plate.

Input: JSON dump of the model parts from extract.mjs (the same build() the web model runs, after the
as-built mapping and the mirror). Output: one closed, manifold STL at 1:SCALE in millimetres:

  dum-cely.stl   base slab, walls with openings, partitions, stairs, fireplace, ceiling slab, knee walls,
                 gables, attic partitions, roof with closed eaves and the chimney, standing on a terrain plate
                 (lawn, driveway with kerb, passage paving with ramp and steps, terrace deck)

Model space: x across the house, y up, z along the house (metres). Print space: X = x, Y = -z, Z = y.
"""
import json
import sys

import numpy as np
from manifold3d import Manifold, OpType

SRC, OUT = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 100.0  # 1 : SCALE
MM = 1000.0 / SCALE  # model metres -> print millimetres
EPS = 0.002  # 2 mm real: every part grows a little, so parts that only touch fuse into one solid

# Terrain plate: a rounded rectangle around the house, roof and driveway (20 x 23.5 m, 200 x 235 mm at 1:100).
G0 = -0.16  # lawn top in the model
PLATE = dict(x0=-5.5, x1=14.5, z0=-2.5, z1=21.0, r=1.0, thick=0.30)
ANCHOR = G0 - 0.10  # parts standing on the lawn reach down to here, inside the plate

data = json.load(open(SRC))
parts = data["parts"]


def pick(*patterns):
    import re
    rx = re.compile("^(" + "|".join(patterns) + ")$")
    return [p for p in parts if rx.match(p["name"])]


def solid(p, grow=EPS):
    """Convex part -> hull of its vertices, Minkowski-grown by a tiny cube."""
    v = np.array(p["vertices"], dtype=float)
    if grow:
        d = np.array([[sx, sy, sz] for sx in (-grow, grow) for sy in (-grow, grow) for sz in (-grow, grow)])
        v = (v[:, None, :] + d[None, :, :]).reshape(-1, 3)
    return Manifold.hull_points(v)


def union(ms):
    ms = [m for m in ms if not m.is_empty()]
    return Manifold.batch_boolean(ms, OpType.Add) if len(ms) > 1 else ms[0]


def stair(p):
    """Solid steps: the floating top steps are filled down to the floor, so they print without support."""
    v = [list(q) for q in p["vertices"]]
    lo = min(q[1] for q in v)
    if lo > 0.25:
        for q in v:
            if abs(q[1] - lo) < 1e-6:
                q[1] = 0.24
    return dict(p, vertices=v)


def anchored(p):
    """A part standing on the lawn (its bottom at or just above G0) gets its bottom face moved into the plate."""
    v = [list(q) for q in p["vertices"]]
    lo = min(q[1] for q in v)
    if lo <= G0 + 0.011:
        for q in v:
            if abs(q[1] - lo) < 1e-6:
                q[1] = ANCHOR
    return dict(p, vertices=v)


def merged(name):
    """Many small parts (deck boards) as one box over their extent, so the gaps between them do not print."""
    v = [q for p in pick(name) for q in p["vertices"]]
    return {"name": name, "vertices": v}


def rounded_prism(x0, x1, z0, z1, r, y0, y1, seg=12):
    pts = []
    for cx, cz, a0 in [(x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)]:
        for k in range(seg + 1):
            a = np.radians(a0 + 90 * k / seg)
            for y in (y0, y1):
                pts.append((cx + r * np.cos(a), y, cz + r * np.sin(a)))
    return Manifold.hull_points(np.array(pts))


# ---------------------------------------------------------------- part lists
WALLS_G = r"(Left|Right|Front|Entrance)_ground_\d+_\d+|Technical_(left|right|back|entry)_\d+_\d+"
ground = [anchored(p) for p in pick("Base_main", "Base_technical")] + \
    pick("Floor_main", "Floor_technical", WALLS_G, "Partition", "Partition_lintel", "Stair_core_wall",
         "Stair_wall_fireplace", "Chimney_stair_wall", "Fireplace_surround", "Fireplace_flue")
steps = [stair(p) for p in pick("Stair_step")]
upper = pick("Upper_slab", "Upper_floor", r"Upper_(left|right)_\d+_\d+", r"(Front|Back)_gable_\d+_\d+",
             "Attic_partition", "Attic_partition_lintel", "Chimney_attic")
roof = pick(r"Roof_[01]", r"Flush_eaves_closure_[01]", "Chimney_roof", "Chimney_cap")
# Terrain from the model's site group, without furniture, planters, lights, drains and stepping stones.
site = [anchored(p) for p in pick("Cobble_driveway", "Driveway_kerb", "Driveway_kerb_end", "Cobble_passage_ramp",
                                  "Cobble_passage", "Passage_step_base", "Passage_step", "Terrace_shadow", "Terrace",
                                  "Deck_fascia", "Deck_step_base", "Deck_step_board")] + [merged("Deck_board")]

for name, lst in [("ground", ground), ("steps", steps), ("upper", upper), ("roof", roof), ("site", site)]:
    print(f"{name:8s} {len(lst):4d} parts")

P = PLATE
plate = rounded_prism(P["x0"], P["x1"], P["z0"], P["z1"], P["r"], G0 - P["thick"], G0)
footprint = rounded_prism(P["x0"], P["x1"], P["z0"], P["z1"], P["r"], -5.0, 20.0)
house = union([solid(p) for p in ground + steps + upper + roof])
terrain = union([plate, union([solid(p) for p in site]) ^ footprint])
whole = union([house, terrain])

# ---------------------------------------------------------------- export
ROT = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], dtype=float)  # model (x, y, z) -> print (x, -z, y), proper rotation


def to_print(m):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3] @ ROT.T * MM
    t = np.asarray(mesh.tri_verts)
    return v, t


def weld(v, t, grid=1e-4):
    """Weld vertices on a 0.1 µm grid (what an STL reader does by position) and drop the sliver triangles that
    collapse, so the file stays watertight after welding."""
    q = np.round(v / grid).astype(np.int64)
    uq, ids = np.unique(q, axis=0, return_inverse=True)
    t = ids.ravel()[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return uq * grid, t


def write_stl(path, v, t, title):
    tri = v[t]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.divide(n, ln, out=np.zeros_like(n), where=ln > 0)
    rec = np.zeros(len(t), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["n"], rec["v"] = n, tri
    with open(path, "wb") as f:
        f.write(title.encode("ascii", "replace")[:80].ljust(80, b" "))
        f.write(np.uint32(len(t)).tobytes())
        f.write(rec.tobytes())


v, t = to_print(whole)
v[:, 0] -= (v[:, 0].min() + v[:, 0].max()) / 2
v[:, 1] -= (v[:, 1].min() + v[:, 1].max()) / 2
v[:, 2] -= v[:, 2].min()
v, t = weld(v, t)
write_stl(f"{OUT}/dum-cely.stl", v, t, f"Rodinny dum Hajek - dum s terenem 1:{SCALE:g} mm")
size = v.max(0) - v.min(0)
print(f"dum-cely.stl {whole.status()}  bodies {len(whole.decompose())}  genus {whole.genus()}  triangles {len(t):5d}  "
      f"volume {whole.volume() * MM ** 3 / 1000:6.1f} cm3  size {size[0]:.0f} x {size[1]:.0f} x {size[2]:.0f} mm  "
      f"plate {P['thick'] * MM:.1f} mm")
