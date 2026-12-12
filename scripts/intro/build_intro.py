"""
Blender intro — "paste-up": the six poster shapes come down from near the
camera as cut-paper pieces, hinge onto the board from their leading edge and
settle FLAT into the poster's opening state (registration × memphis).

    blender -b -P scripts/intro/build_intro.py -- \
        --json <geometry.json> --out <framesDir> [--orient landscape|portrait|both]
        [--frames 1-60] [--samples 16] [--blend <file.blend>] [--no-render]
        [--colour raw|standard] [--filter 1.0] [--lens 40]

Reads ONLY the JSON written by export-geometry.mjs (stage, shapes, radii,
z order, colours, crop marks). No geometry or colour lives here; the CHOREO
table below holds motion only.

Units: 1 Blender unit = 100 design px. Design space is top-left origin, y
down; Blender is y up, so y is negated.

Camera: PERSPECTIVE, straight down, height chosen so the z=0 board exactly
fills the frame (1 design px = 2 render px there). Anything lifted is larger
and moves with parallax. Resting pieces sit a hair above the board in z order;
their xy and scale are pulled toward the camera axis by (Hc - z) / Hc so they
project exactly as if they lay on z=0 (the settled frame equals the DOM).

Colour: every surface is an Emission shader. Default (--colour raw): view
transform Raw, display sRGB, emission value = hex/255, so a lit, level surface
writes exactly the token hex AND anti-aliasing blends in sRGB-encoded space
like the browser does (--colour standard: linearised hex under Standard; flat
fills equally exact, edges read heavier). No look, no dither, filter 1.0 px.

Look: flat cut paper. "Lighting" is computed, not rendered:
  - shadow : a point lamp above the board's upper-left (radius 0 -> hard
             edges). Diffuse BSDF -> Shader to RGB -> hard threshold ->
             multiply by SHADOW_K, so a shadow darkens whatever it falls on
             (white -> neutral grey, a colour -> a deeper version of itself).
             A piece near the lamp throws a larger, offset shadow that shrinks
             and closes up under it as it lands.
  - tilt   : one flat tone per piece, 1 - TILT_K * (1 - N.z): constant across
             a planar face (two-tone, never a gradient), exactly 1 when level.
Landed pieces stop casting shadows, so the settled frame is exact.
"""
import bpy
import bmesh
import json
import math
import os
import sys
import time
from mathutils import Matrix, Quaternion, Vector

# ---------------------------------------------------------------- args
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in argv:
        return argv[argv.index(name) + 1]
    return default


JSON_PATH = arg("--json")
OUT_DIR = arg("--out")
ORIENTS = arg("--orient", "both")
FRAMES = arg("--frames")
SAMPLES = int(arg("--samples", "16"))
BLEND = arg("--blend")
NO_RENDER = "--no-render" in argv
LENS = float(arg("--lens", "40"))       # mm on a 36 mm sensor (long side)
if not JSON_PATH or not (OUT_DIR or NO_RENDER):
    raise SystemExit("need --json <geometry.json> and --out <dir>")

G = json.load(open(JSON_PATH))

# ---------------------------------------------------------------- look
FPS = 30
FRAME_END = 60          # 2.0 s
RENDER_SCALE = 2        # 1 design px = 2 render px
U = 0.01                # Blender units per design px
REST_GAP = 0.002        # units between resting layers (z order)

LAMP = (0.53, 0.44, 1.02)   # lamp xy (fraction of stage w/h), z (× camera height): just up-right of the lens
SHADOW_K = 0.80         # shadow multiplier: white board -> #CCCCCC, colours deepen
TILT_K = 0.9            # tilted face: tone = 1 - TILT_K * (1 - N.z)

# ---------------------------------------------------------------- motion
# Per piece, in landing order (back to front == z order). Each piece is
# LOWERED from near the lens onto its own resting place: it starts high (so
# perspective pushes it out past the frame edge and it is out of view on
# frame 1), a little to the side it comes from, tilted and turned; it then
# descends into view, shrinks into place, squares up and hinges flat while
# its shadow closes underneath.
#   start : first frame of motion     dur  : frames until perfectly still
#   rot   : in-plane start rotation (poster snaps ±8 / ±15)
#   tilt  : start tilt about the leading edge (deg), lays down to 0
#   off   : start lateral offset, as a fraction of the piece's own size
#           (its longer side), outward from the stage centre
#   lift  : minimum start height (fraction of camera height); the build
#           raises it until piece and shadow are out of the bled frame
#   dir   : optional entry direction (design coords); default radial
CHOREO = {
    "fieldintel": dict(start=1, dur=38, rot=-8, tilt=20, off=0.15, lift=0.30),
    "bristol":    dict(start=6, dur=34, rot=8, tilt=28, off=0.20, lift=0.30),
    "summit":     dict(start=3, dur=34, rot=-15, tilt=30, off=0.20, lift=0.30),
    "ourco":      dict(start=7, dur=37, rot=15, tilt=22, off=0.20, lift=0.30),
    "pinnacle":   dict(start=13, dur=34, rot=-8, tilt=32, off=0.25, lift=0.30),
    "prosource":  dict(start=16, dur=34, rot=15, tilt=36, off=0.25, lift=0.30),
}
LIFT_MAX = 0.90         # never start closer to the lens than this
OFF_STEPS = 3           # the build may widen `off` by up to 3 × 0.05 ...
OFF_PENALTY = 2.0       # ... when that lowers the start enough to be worth it
# channel windows inside a piece's normalised time t in [0, 1]. The last
# ~6 frames are the hinge-flat and the shadow closing only.
TRAVEL = (0.00, 0.80)   # the small lateral offset closes
DROP = (0.00, 0.86)     # leading edge descends to the board
SPIN = (0.05, 0.85)     # squares up
LAY = (0.30, 1.00)      # hinges flat onto the board about the leading edge
CROP_START, CROP_DUR = 47, 7        # crop marks draw in, done by frame 54
# eases. MOVE is a trapezoid in speed: gentle ease-in over the first
# MOVE_IN of the time, a steady stretch, then a long linear slow-down to a
# dead stop from MOVE_OUT (no overshoot). Peak speed is only ~1.4x the
# average, which is what keeps the shrink under ~45 px/frame on screen.
# LAY is an ease-in-out: paper is lowered, not dropped.
MOVE_IN, MOVE_OUT = 0.10, 0.50
LAY_EASE = (0.45, 0.0, 0.15, 1.0)


def bezier_ease(p1x, p1y, p2x, p2y):
    """CSS cubic-bezier(p1x, p1y, p2x, p2y) as f(x) -> y."""
    def bx(t):
        return 3 * (1 - t) ** 2 * t * p1x + 3 * (1 - t) * t ** 2 * p2x + t ** 3

    def by(t):
        return 3 * (1 - t) ** 2 * t * p1y + 3 * (1 - t) * t ** 2 * p2y + t ** 3

    def f(x):
        if x <= 0:
            return 0.0
        if x >= 1:
            return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(60):
            mid = (lo + hi) / 2
            if bx(mid) < x:
                lo = mid
            else:
                hi = mid
        return by((lo + hi) / 2)
    return f


def MOVE(x):
    x = min(1.0, max(0.0, x))
    a, b = MOVE_IN, MOVE_OUT
    v = 1.0 / (a / 2 + (b - a) + (1 - b) / 2)          # peak speed
    if x < a:
        return v * x * x / (2 * a)
    if x < b:
        return v * (a / 2 + (x - a))
    u = x - b
    return v * (a / 2 + (b - a) + u - u * u / (2 * (1 - b)))
LAYE = bezier_ease(*LAY_EASE)
OPEN = bezier_ease(*G["ease"])     # the site's open curve (crop marks)


def seg(t, win):
    a, b = win
    return min(1.0, max(0.0, (t - a) / (b - a)))


# ---------------------------------------------------------------- colour
COLOUR = arg("--colour", "raw")


def hex_to_value(h):
    h = h.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        if COLOUR == "standard":
            c = c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        out.append(c)
    return (*out, 1.0)


# ---------------------------------------------------------------- scene
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"
    s.render.fps = FPS
    s.frame_start, s.frame_end = 1, FRAME_END
    s.render.dither_intensity = 0.0
    s.render.film_transparent = False
    s.render.filter_size = float(arg("--filter", "1.0"))
    s.render.use_motion_blur = False
    s.display_settings.display_device = "sRGB"
    s.view_settings.view_transform = "Raw" if COLOUR == "raw" else "Standard"
    s.view_settings.look = "None"
    s.view_settings.exposure = 0.0
    s.view_settings.gamma = 1.0
    s.view_settings.use_curve_mapping = False
    s.sequencer_colorspace_settings.name = "sRGB"
    e = s.eevee
    e.taa_render_samples = SAMPLES
    e.use_raytracing = False
    e.use_shadows = True
    e.shadow_resolution_scale = 1.0
    e.use_shadow_jitter_viewport = False
    e.clamp_surface_indirect = 0.0
    e.shadow_pool_size = "1024"
    # default shadow tracing speckled flat receivers (1/16 samples dark)
    e.shadow_ray_count = 1
    e.shadow_step_count = 16
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0, 0, 0, 1)
    bg.inputs["Strength"].default_value = 0.0
    s.world = world
    im = s.render.image_settings
    im.file_format = "PNG"
    im.color_mode = "RGB"
    im.color_depth = "8"
    im.compression = 15
    return s


def paper_material(name, hex_color):
    """Emission( colour * tone * shadow )."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new
    out = N("ShaderNodeOutputMaterial")
    emit = N("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0
    rgb = N("ShaderNodeRGB")
    rgb.outputs[0].default_value = hex_to_value(hex_color)
    rgb.label = "token"
    # hard shadow term
    diff = N("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1, 1, 1, 1)
    s2r = N("ShaderNodeShaderToRGB")
    L(diff.outputs[0], s2r.inputs[0])
    bw = N("ShaderNodeRGBToBW")
    L(s2r.outputs["Color"], bw.inputs[0])
    lit = N("ShaderNodeMath")
    lit.operation = "GREATER_THAN"
    lit.inputs[1].default_value = 1e-5
    L(bw.outputs[0], lit.inputs[0])
    shadow = N("ShaderNodeMapRange")       # 0 -> SHADOW_K, 1 -> 1
    shadow.inputs["To Min"].default_value = SHADOW_K
    shadow.inputs["To Max"].default_value = 1.0
    L(lit.outputs[0], shadow.inputs["Value"])
    # flat tilt tone: 1 - K (1 - N.z), == 1 exactly when level
    geo = N("ShaderNodeNewGeometry")
    sep = N("ShaderNodeSeparateXYZ")
    L(geo.outputs["Normal"], sep.inputs[0])
    nz = N("ShaderNodeMath")
    nz.operation = "ABSOLUTE"
    L(sep.outputs["Z"], nz.inputs[0])
    tone = N("ShaderNodeMapRange")
    tone.inputs["From Min"].default_value = 0.0
    tone.inputs["From Max"].default_value = 1.0
    tone.inputs["To Min"].default_value = 1.0 - TILT_K
    tone.inputs["To Max"].default_value = 1.0
    tone.clamp = True
    L(nz.outputs[0], tone.inputs["Value"])
    k = N("ShaderNodeMath")
    k.operation = "MULTIPLY"
    L(shadow.outputs["Result"], k.inputs[0])
    L(tone.outputs["Result"], k.inputs[1])
    mix = N("ShaderNodeVectorMath")
    mix.operation = "SCALE"
    L(rgb.outputs[0], mix.inputs[0])
    L(k.outputs[0], mix.inputs["Scale"])
    L(mix.outputs[0], emit.inputs["Color"])
    L(emit.outputs[0], out.inputs["Surface"])
    return m


def rounded_rect_mesh(name, w, h, r):
    """Outline of a CSS box w×h (design px) with corner radii r{tl,tr,br,bl},
    centred on the origin, in Blender units (y up)."""
    pts = []
    corners = [
        ("tr", (w / 2, h / 2), 0.0),
        ("tl", (-w / 2, h / 2), 90.0),
        ("bl", (-w / 2, -h / 2), 180.0),
        ("br", (w / 2, -h / 2), 270.0),
    ]  # walked counter-clockwise
    for key, (cx, cy), a0 in corners:
        rad = r[key]
        if rad <= 0.01:
            pts.append((cx, cy))
            continue
        ox = cx - math.copysign(rad, cx)
        oy = cy - math.copysign(rad, cy)
        n = max(12, int(math.ceil(rad * RENDER_SCALE / 3)))
        for i in range(n + 1):
            a = math.radians(a0 + 90.0 * i / n)
            pts.append((ox + rad * math.cos(a), oy + rad * math.sin(a)))
    clean = []
    for p in pts:
        if not clean or (abs(p[0] - clean[-1][0]) > 1e-6 or abs(p[1] - clean[-1][1]) > 1e-6):
            clean.append(p)
    if abs(clean[0][0] - clean[-1][0]) < 1e-6 and abs(clean[0][1] - clean[-1][1]) < 1e-6:
        clean.pop()
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new((x * U, y * U, 0.0)) for x, y in clean]
    bm.faces.new(verts)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.to_mesh(me)
    bm.free()
    return me


def box_mesh(name, w, h):
    return rounded_rect_mesh(name, w, h, dict(tl=0, tr=0, br=0, bl=0))


def build(orientation):
    s = reset_scene()
    O = G["orientations"][orientation]
    W, H = O["stage"]["w"], O["stage"]["h"]
    B = O.get("bleed", 0)       # frame = stage + B design px on every side
    s.render.resolution_x = (W + 2 * B) * RENDER_SCALE
    s.render.resolution_y = (H + 2 * B) * RENDER_SCALE
    s.render.resolution_percentage = 100
    s.render.pixel_aspect_x = s.render.pixel_aspect_y = 1

    def to_bl(x, y, z=0.0):  # design px (y down) -> Blender units
        return Vector((x * U, -y * U, z))

    # camera: perspective, straight down. Its height is set by the stage
    # (LENS framing the stage alone), so the perspective seen over the stage
    # is the same with or without bleed; the lens is then widened so the
    # z=0 board fills the bled frame exactly.
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "PERSP"
    cam_data.sensor_fit = "AUTO"       # sensor spans the long side
    cam_data.sensor_width = 36.0
    HC = max(W, H) * U * LENS / 36.0   # camera height (units)
    cam_data.lens = LENS * max(W, H) / (max(W, H) + 2 * B)
    cam_data.clip_start = 0.2
    cam_data.clip_end = HC + 5
    cam = bpy.data.objects.new("cam", cam_data)
    CAM = to_bl(W / 2, H / 2)
    cam.location = (CAM.x, CAM.y, HC)
    s.collection.objects.link(cam)
    s.camera = cam

    def comp(loc, zref):
        """pull an object resting at height zref toward the camera axis (xy and
        scale × (HC - zref) / HC) so it projects exactly as if it lay on z=0"""
        k = (HC - zref) / HC
        return Vector((CAM.x + (loc.x - CAM.x) * k, CAM.y + (loc.y - CAM.y) * k, loc.z)), k

    def project(p):
        """world point -> design px on screen"""
        f = HC / (HC - p.z)
        return ((CAM.x + (p.x - CAM.x) * f) / U, -(CAM.y + (p.y - CAM.y) * f) / U)

    # lamp: point light, radius 0 -> hard shadows
    lamp_pos = to_bl(LAMP[0] * W, LAMP[1] * H, LAMP[2] * HC)
    ld = bpy.data.lights.new("lamp", "POINT")
    ld.energy = 5.0e6
    ld.shadow_soft_size = 0.0
    ld.use_shadow = True
    ld.shadow_filter_radius = float(arg("--shadow-filter", "1.0"))  # smooths shadow-map stair steps; edge stays hard after the threshold
    ld.use_shadow_jitter = False
    ld.shadow_maximum_resolution = 0.0001
    lamp = bpy.data.objects.new("lamp", ld)
    lamp.location = lamp_pos
    s.collection.objects.link(lamp)

    def shadow_on_board(p):
        f = lamp_pos.z / (lamp_pos.z - p.z)
        q = lamp_pos + (p - lamp_pos) * f
        return (q.x / U, -q.y / U)

    # board
    g = bpy.data.objects.new("ground", box_mesh("ground", W * 8, H * 8))
    g.location = to_bl(W / 2, H / 2)
    g.data.materials.append(paper_material("ground", G["ground"]))
    g.visible_shadow = False
    s.collection.objects.link(g)

    # crop marks: on the board, beneath every shape; drawn in from the centre
    cm = G["cropMark"]
    ink = paper_material("ink", G["ink"])
    marks = []
    for i, (cx, cy) in enumerate(O["cropMarks"]):
        for axis in ("h", "v"):
            ww, hh = (2 * cm["arm"], cm["stroke"]) if axis == "h" else (cm["stroke"], 2 * cm["arm"])
            ob = bpy.data.objects.new(f"crop{i}{axis}", box_mesh(f"crop{i}{axis}", ww, hh))
            ob.location, k = comp(to_bl(cx, cy, REST_GAP * 0.5), REST_GAP * 0.5)
            ob["k"] = k
            ob.data.materials.append(ink)
            ob.visible_shadow = False
            s.collection.objects.link(ob)
            marks.append((ob, axis))

    # "stage" below means the whole bled frame: [-B, W+B] x [-B, H+B]
    def off_stage(pts):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        e = B + 2      # + 2 px so no anti-aliased sliver shows on frame 1
        return max(xs) < -e or min(xs) > W + e or max(ys) < -e or min(ys) > H + e

    def inside(q):
        return -B <= q[0] <= W + B and -B <= q[1] <= H + B

    pieces = []
    scx, scy = W / 2, H / 2
    for sh in O["shapes"]:
        c = CHOREO[sh["id"]]
        me = rounded_rect_mesh(sh["id"], sh["w"], sh["h"], sh["radii"])
        ob = bpy.data.objects.new(sh["id"], me)
        me.materials.append(paper_material(sh["id"], sh["color"]))
        s.collection.objects.link(ob)
        cx, cy = sh["x"] + sh["w"] / 2, sh["y"] + sh["h"] / 2
        rest_z = REST_GAP * sh["z"]
        size = max(sh["w"], sh["h"])
        corners = [Vector((ux * sh["w"] / 2 * U, uy * sh["h"] / 2 * U, 0))
                   for ux, uy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

        def setup(d, off):
            dl = math.hypot(*d)
            d = (d[0] / dl, d[1] / dl)
            # it hinges on a LONG side (a short lift of the free edge, so it
            # clears what it lands on): the long side facing inwards (-d)
            if sh["h"] > sh["w"] or (sh["h"] == sh["w"] and abs(d[0]) >= abs(d[1])):
                piv = (-math.copysign(sh["w"] / 2, d[0] or 1.0), 0.0)     # design, local
                axis = Vector((0, 1, 0))
            else:
                piv = (0.0, -math.copysign(sh["h"] / 2, d[1] or 1.0))
                axis = Vector((1, 0, 0))
            piv_bl = Vector((piv[0] * U, -piv[1] * U, 0))
            # tilt sign: the trailing side (towards the centre) goes UP
            sign = 1.0 if (Quaternion(axis, 0.3) @ (-piv_bl)).z > 0 else -1.0
            p = dict(ob=ob, sh=sh, c=c, cx=cx, cy=cy, d=d, piv=piv, piv_bl=piv_bl,
                     axis=axis, sign=sign, rest_z=rest_z, corners=corners,
                     dist=off * size, lift=c["lift"])
            # small lateral offset toward the side it comes from, then start
            # high enough that perspective puts piece AND shadow outside the
            # frame (widen the offset only if height alone cannot)
            lift = c["lift"]
            while True:
                p["lift"] = lift
                M = matrix_at(p, 0.0, HC)
                pts = [M @ v for v in corners]
                if off_stage([project(q) for q in pts]) and off_stage([shadow_on_board(q) for q in pts]):
                    return p
                lift += 0.005
                if lift > LIFT_MAX:
                    lift = c["lift"]
                    p["dist"] += 0.05 * size

        # entry side: the given dir, else whichever of radial / the eight
        # compass directions hides the piece from the LOWEST start (the
        # lower it starts, the slower it shrinks into place)
        if c.get("dir"):
            cands = [c["dir"]]
        else:
            rad = (cx - scx, cy - scy) if math.hypot(cx - scx, cy - scy) >= 1 else (1, 1)
            cands = [rad] + [(math.cos(a * math.pi / 4), math.sin(a * math.pi / 4)) for a in range(8)]
        # score: start zoom (log of the apparent start size, which sets the
        # shrink speed) plus a penalty on lateral offset (a slide, not a drop)
        best = [setup(dd, c["off"] + k * 0.05) for dd in cands for k in range(OFF_STEPS + 1)]
        score = lambda q: -math.log(1 - q["lift"]) + OFF_PENALTY * q["dist"] / size
        p = min(best, key=score)
        if os.environ.get("INTRO_DEBUG") == sh["id"]:
            for q in sorted(best, key=score)[:6]:
                print("  cand", sh["id"], [round(v, 2) for v in q["d"]], round(q["dist"] / size, 2), q["lift"], round(score(q), 2))
        # outline samples for the speed and pass-through checks
        p["outline"] = [v.co.copy() for v in me.vertices][::max(1, len(me.vertices) // 48)]
        p["start_lift"] = round(p["lift"], 3)
        p["start_off"] = round(p["dist"] / size, 2)
        p["start_dir"] = tuple(round(v, 2) for v in p["d"])
        pieces.append(p)

    # paper does not pass through paper: a piece that lands later (on top)
    # must stay above every piece under it while both are in the air. Where
    # it would dip into one, start it a little higher and re-check.
    def world(p, f):
        c = p["c"]
        t = min(1.0, max(0.0, (f - c["start"]) / c["dur"]))
        if t >= 1:
            loc, rot = to_bl(p["cx"], p["cy"], p["rest_z"]), Quaternion()
        else:
            loc, rot, _ = matrix_at(p, t, HC).decompose()
        loc, k = comp(loc, p["rest_z"])
        return Matrix.LocRotScale(loc, rot, Vector((k, k, k)))

    def crosses(a, b):
        """two pieces cut through each other: one's edge has points over the
        other's face on BOTH sides of it in the same frame"""
        for f in range(1, FRAME_END + 1):
            Ma, Mb = world(a, f), world(b, f)
            for P, Q, M1, M2 in ((a, b, Ma, Mb), (b, a, Mb, Ma)):
                hw, hh = Q["sh"]["w"] / 2 * U, Q["sh"]["h"] / 2 * U
                inv = M2.inverted()
                zs = [q.z for q in (inv @ (M1 @ v) for v in P["outline"])
                      if abs(q.x) < hw and abs(q.y) < hh]
                if zs and min(zs) < 0 < max(zs):
                    return True
        return False

    def dips(top, under):
        hw, hh = under["sh"]["w"] / 2 * U, under["sh"]["h"] / 2 * U
        hw2, hh2 = top["sh"]["w"] / 2 * U, top["sh"]["h"] / 2 * U
        for f in range(1, FRAME_END + 1):
            Mt, Mu = world(top, f), world(under, f)
            iu, it = Mu.inverted(), Mt.inverted()
            for v in top["outline"]:            # top's edge below under's face
                q = iu @ (Mt @ v)
                if abs(q.x) < hw and abs(q.y) < hh and q.z < 0:
                    return True
            for v in under["outline"]:          # under's edge above top's face
                q = it @ (Mu @ v)
                if abs(q.x) < hw2 and abs(q.y) < hh2 and q.z > 0:
                    return True
        return False

    def overlap_at_rest(a, b):
        A, B_ = a["sh"], b["sh"]
        return (A["x"] < B_["x"] + B_["w"] and B_["x"] < A["x"] + A["w"]
                and A["y"] < B_["y"] + B_["h"] and B_["y"] < A["y"] + A["h"])

    for i, top in enumerate(pieces):
        for under in pieces[:i]:
            if not overlap_at_rest(top, under):
                # never stacked: in the air either may pass over the other,
                # but not through it
                while crosses(top, under) and top["lift"] < LIFT_MAX:
                    top["lift"] = round(top["lift"] + 0.01, 3)
                if crosses(top, under):
                    print(f"[intro] {orientation}: WARNING {top['sh']['id']} cuts through {under['sh']['id']}")
                continue
            while dips(top, under) and top["lift"] < LIFT_MAX:
                top["lift"] = round(top["lift"] + 0.01, 3)
            if dips(top, under):
                print(f"[intro] {orientation}: WARNING {top['sh']['id']} still passes through {under['sh']['id']}")

    for p in pieces:
        p["start_lift"] = p["lift"]
    max_speed = {}
    for p in pieces:
        ob, c = p["ob"], p["c"]
        settled_at = None
        prev_pts = prev_c = None
        vmax = cmax = 0.0
        vat = None
        ob.rotation_mode = "QUATERNION"
        for f in range(1, FRAME_END + 1):
            t = min(1.0, max(0.0, (f - c["start"]) / c["dur"]))
            M = matrix_at(p, t, HC)
            loc, rot, _ = M.decompose()
            if t >= 1:   # exact rest pose
                loc, rot = to_bl(p["cx"], p["cy"], p["rest_z"]), Quaternion()
            loc, k = comp(loc, p["rest_z"])
            ob.location = loc
            ob.rotation_quaternion = rot
            ob.scale = (k, k, k)
            for path in ("location", "rotation_quaternion", "scale"):
                ob.keyframe_insert(path, frame=f)
            if t >= 1 and settled_at is None:
                settled_at = f
            Mw = Matrix.LocRotScale(loc, rot, Vector((k, k, k)))
            pts = [project(Mw @ v) for v in p["outline"]]
            cen = project(Mw @ Vector((0, 0, 0)))
            if prev_pts:
                # only points that are actually in frame count (what is seen)
                vis = [math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(pts, prev_pts)
                       if inside(a) or inside(b)]
                if vis and max(vis) > vmax:
                    vmax, vat = max(vis), f
                if inside(cen) or inside(prev_c):
                    cmax = max(cmax, math.hypot(cen[0] - prev_c[0], cen[1] - prev_c[1]))
            prev_pts, prev_c = pts, cen
        max_speed[p["sh"]["id"]] = (round(cmax), round(vmax), vat)
        ob.visible_shadow = True
        ob.keyframe_insert("visible_shadow", frame=1)
        ob.visible_shadow = False
        ob.keyframe_insert("visible_shadow", frame=settled_at)
        p["settled_at"] = settled_at
        set_interp(ob.animation_data.action)

    for ob, axis in marks:
        k0 = ob["k"]
        for f in range(1, FRAME_END + 1):
            k = OPEN(seg(f, (CROP_START, CROP_START + CROP_DUR)))
            k = 0.0 if k < 1e-3 else (1.0 if k > 0.999 else k)
            ob.scale = (k * k0, k0, k0) if axis == "h" else (k0, k * k0, k0)
            ob.hide_render = k == 0.0
            ob.keyframe_insert("scale", frame=f)
            ob.keyframe_insert("hide_render", frame=f)
        set_interp(ob.animation_data.action)

    return s, pieces, max_speed


def matrix_at(p, t, HC):
    """World matrix (before rest compensation) of a piece at normalised time t.
    The piece hangs from its leading edge (pivot): pivot travels in and down,
    the face spins square and lays flat about that edge."""
    c = p["c"]
    travel = 1 - MOVE(seg(t, TRAVEL))
    drop = 1 - MOVE(seg(t, DROP))
    spin = 1 - MOVE(seg(t, SPIN))
    lay = 1 - LAYE(seg(t, LAY))
    px = p["cx"] + p["piv"][0] + p["d"][0] * p["dist"] * travel
    py = p["cy"] + p["piv"][1] + p["d"][1] * p["dist"] * travel
    # height eases in PROJECTED SCALE, not in z: apparent size s = HC/(HC-z)
    # shrinks from its start value to 1 at an even zoom rate along the ease,
    # instead of rushing while the piece is near the lens
    s0 = 1.0 / (1.0 - p["lift"])
    sc = s0 ** drop                     # even zoom rate: eased in log scale
    pz = p["rest_z"] + HC * (1.0 - 1.0 / sc)
    rot = c["rot"] * spin
    tilt = c["tilt"] * lay
    T = Matrix.Translation(Vector((px * U, -py * U, pz)))
    Rz = Quaternion((0, 0, 1), math.radians(-rot)).to_matrix().to_4x4()  # CSS rotate is clockwise
    Rt = Quaternion(p["axis"], p["sign"] * math.radians(tilt)).to_matrix().to_4x4()
    return T @ Rz @ Rt @ Matrix.Translation(-p["piv_bl"])


def set_interp(action):
    """Every frame is baked. Transforms interpolate LINEARLY between baked
    frames; toggles stay CONSTANT."""
    def curves(a):
        if hasattr(a, "fcurves"):
            try:
                return list(a.fcurves)
            except Exception:
                pass
        out = []
        for layer in getattr(a, "layers", []):
            for strip in layer.strips:
                for bag in strip.channelbags:
                    out.extend(bag.fcurves)
        return out
    for fc in curves(action):
        mode = "CONSTANT" if fc.data_path in ("visible_shadow", "hide_render") else "LINEAR"
        for kp in fc.keyframe_points:
            kp.interpolation = mode


def main():
    orients = ["landscape", "portrait"] if ORIENTS == "both" else [ORIENTS]
    for o in orients:
        s, pieces, speed = build(o)
        print(f"[intro] {o}: lens {LENS}mm; settled frames",
              {p['sh']['id']: p['settled_at'] for p in pieces})
        print(f"[intro] {o}: start (lift × camera height, offset × size)",
              {p['sh']['id']: (p['start_lift'], p['start_off'], p['start_dir']) for p in pieces})
        print(f"[intro] {o}: max on-screen speed, design px/frame (centre, fastest outline point, at frame)", speed)
        print(f"[intro] colour: display={s.display_settings.display_device} "
              f"view={s.view_settings.view_transform} look={s.view_settings.look}")
        if BLEND:
            bpy.ops.wm.save_as_mainfile(filepath=BLEND.replace(".blend", f"-{o}.blend"))
        if NO_RENDER:
            continue
        out = os.path.join(OUT_DIR, o)
        os.makedirs(out, exist_ok=True)
        s.render.filepath = os.path.join(out, "f_####")
        if FRAMES:
            a, b = (int(v) for v in FRAMES.split("-"))
            s.frame_start, s.frame_end = a, b
        t0 = time.time()
        bpy.ops.render.render(animation=True)
        n = s.frame_end - s.frame_start + 1
        dt = time.time() - t0
        print(f"[intro] {o}: rendered {n} frames in {dt:.1f}s ({dt / n:.2f} s/frame)")


main()
