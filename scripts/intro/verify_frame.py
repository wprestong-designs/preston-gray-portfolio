"""
Pixel diff: rendered final frame vs the DOM reference (and token sampling).

    blender -b -P scripts/intro/verify_frame.py -- <render.png> <dom.png> [geometry.json orientation]

Prints max / mean channel difference (0-255), the number of pixels whose max
channel difference exceeds 2/255 EXCLUDING anti-aliased edges (any pixel whose
3x3 neighbourhood in the DOM reference is not one flat colour, dilated by 1 px),
and, with the JSON (whose `bleed` sets the frame margin), the rendered colour at each shape's visible interior vs
its token hex.
"""
import bpy
import json
import sys
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]


def load(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = "Non-Color"
    w, h = im.size
    a = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(a)
    a = np.round(a.reshape(h, w, 4)[::-1, :, :3] * 255).astype(np.int16)  # top-left origin
    return a


def nonflat(img):
    """True where the 3x3 neighbourhood is not a single colour."""
    p = np.pad(img, ((1, 1), (1, 1), (0, 0)), mode="edge")
    h, w = img.shape[:2]
    m = np.zeros((h, w), bool)
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            m |= np.any(p[dy:dy + h, dx:dx + w] != img, axis=2)
    return m


def dilate(m):
    p = np.pad(m, 1)
    h, w = m.shape
    out = np.zeros_like(m)
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            out |= p[dy:dy + h, dx:dx + w]
    return out


a = load(argv[0])
b = load(argv[1])
assert a.shape == b.shape, (a.shape, b.shape)
d = np.abs(a - b)
dm = d.max(axis=2)
# AA edges come from the DOM reference only, so render noise cannot hide itself
edge = dilate(nonflat(b))
flat_bad = (dm > 2) & ~edge
print(f"size {a.shape[1]}x{a.shape[0]}  max {int(d.max())}  mean {d.mean():.4f}")
print(f"pixels > 2/255: all {int((dm > 2).sum())}  excluding AA edges {int(flat_bad.sum())}"
      f"  (edge mask {int(edge.sum())} px)")
print(f"edge pixels max diff {int(dm[edge].max()) if edge.any() else 0}"
      f"  edge mean {d[edge].mean():.3f}")
if flat_bad.any():
    ys, xs = np.nonzero(flat_bad)
    print("  first bad px (x,y):", list(zip(xs[:8].tolist(), ys[:8].tolist())),
          "render", a[ys[0], xs[0]].tolist(), "dom", b[ys[0], xs[0]].tolist())

if len(argv) >= 4:
    G = json.load(open(argv[2]))
    O = G["orientations"][argv[3]]
    W, H = O["stage"]["w"], O["stage"]["h"]
    B = O.get("bleed", 0)                 # frame = stage + B on every side
    S = a.shape[1] / (W + 2 * B)
    hexrgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    # sample a point owned by each shape: its pixels that differ from every
    # shape above it is hard to know without a rasteriser, so sample the
    # modal colour of the render inside the shape's (clipped) box
    for sh in O["shapes"]:
        x0, y0 = max(-B, sh["x"]) + B, max(-B, sh["y"]) + B
        x1, y1 = min(W + B, sh["x"] + sh["w"]) + B, min(H + B, sh["y"] + sh["h"]) + B
        reg = a[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)].reshape(-1, 3)
        want = np.array(hexrgb(sh["color"]))
        hit = np.all(reg == want, axis=1).sum()
        print(f"  {sh['id']:10s} token {sh['color']}  exact-token px in box: {int(hit)}")
    white = np.array(hexrgb(G["ground"]))
    print(f"  ground {G['ground']} exact px: {int(np.all(a.reshape(-1, 3) == white, axis=1).sum())}")
