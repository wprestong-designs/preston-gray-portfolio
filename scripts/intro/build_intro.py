"""
Blender intro — "paste-up": the six poster shapes arrive as cut-paper pieces
and settle FLAT into the poster's opening state (registration × memphis).

    blender -b -P scripts/intro/build_intro.py -- \
        --json <geometry.json> --out <framesDir> [--orient landscape|portrait|both]
        [--frames 1-60] [--samples 16] [--blend <file.blend>] [--no-render]
        [--colour raw|standard] [--filter 1.0] [--blur 0]

Reads ONLY the JSON written by export-geometry.mjs (stage, shapes, radii,
z order, colours, crop marks, easing). No geometry or colour lives here; the
CHOREO table below holds motion only (timing, entry angles, lift, tilt).

Units: 1 Blender unit = 100 design px (keeps EEVEE's sun shadow maps fine).
Design space is top-left origin, y down; Blender is y up, so y is negated.

Colour: every surface is an Emission shader. Default (--colour raw): view
transform Raw, display sRGB, emission value = hex/255, so a lit-and-flat
surface writes exactly the token hex AND anti-aliasing blends in sRGB-encoded
space like the browser does (Standard + linearised hex is equally exact on
flat fills, but its linear-light edges read heavier than the DOM's; available
as --colour standard). No look, no dither, filter 1.0 px.

Look: flat cut paper. "Lighting" is computed, not rendered:
  - shadow  : Diffuse BSDF -> Shader to RGB -> hard threshold (sun angle 0)
              -> multiply by SHADOW_K. Hard-edged, no blur, no AO.
  - tilt    : flat Lambert ratio dot(N, L) / L.z per face (constant across a
              planar piece -> two-tone, never a gradient), == 1.0 when flat.
Landed pieces stop casting shadows, so the settled frame is exact.
"""
import bpy
import bmesh
import json
import math
import os
import sys
import time
from mathutils import Quaternion, Vector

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
if not JSON_PATH or not (OUT_DIR or NO_RENDER):
    raise SystemExit("need --json <geometry.json> and --out <dir>")

G = json.load(open(JSON_PATH))

# ---------------------------------------------------------------- motion
FPS = 30
FRAME_END = 60          # 2.0 s; frames 55-60 are the held final state
RENDER_SCALE = 2        # 1 design px = 2 render px
U = 0.01                # Blender units per design px

SUN_ZENITH = 40.0       # deg from vertical; shadow offset = lift * tan(40)
SUN_AZIMUTH = 135.0     # light comes from the upper-left of the screen
SHADOW_K = 0.86         # multiplier in shadow (white board -> #DBDBDB)
TILT_K = 0.6            # exaggeration of the Lambert ratio on tilted pieces
MOTION_BLUR = float(arg("--blur", "0"))  # shutter (frames); 0 = crisp stop-motion
LIFT_SCALE = 0.0006     # fake-perspective: scale += lift_px * LIFT_SCALE

# Per piece, in landing order (back to front == z order). start = first frame
# of motion; dur = frames until perfectly still. rot = start spin (poster
# rotation snaps); tilt = max 3D tilt; lift = start height in design px.
# Entry direction is radial (stage centre -> piece centre) unless 'dir' given.
CHOREO = {
    "fieldintel": dict(start=1, dur=26, rot=-8, tilt=7, lift=110),
    "bristol":    dict(start=7, dur=25, rot=8, tilt=8, lift=110),
    "summit":     dict(start=13, dur=24, rot=-15, tilt=9, lift=110),
    "ourco":      dict(start=19, dur=24, rot=15, tilt=9, lift=110),
    "pinnacle":   dict(start=25, dur=24, rot=-8, tilt=10, lift=110),
    "prosource":  dict(start=31, dur=23, rot=15, tilt=12, lift=120),
}
# channel phases within a piece's normalised time t in [0, 1]
TRAVEL_END = 0.80       # translation completes here
SPIN_END = 0.92         # squaring-up completes here
LIFT_START, LIFT_END = 0.22, 0.90   # descent window (touch-down at LIFT_END)
CROP_START, CROP_DUR = 46, 8        # crop marks draw in, done by frame 54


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


EASE = bezier_ease(*G["ease"])


def seg(t, a, b):
    return min(1.0, max(0.0, (t - a) / (b - a)))


# ---------------------------------------------------------------- colour
COLOUR = arg("--colour", "raw")


def hex_to_linear(h):
    """Shader value that renders as exactly this hex.
    raw      : view transform Raw, value == encoded sRGB/255. Anti-aliasing and
               the shadow multiply then blend in sRGB-encoded space, exactly as
               the browser composites the DOM poster (edges match the DOM).
    standard : view transform Standard, value == sRGB-decoded (linear) colour.
               Flat fills are equally exact, but edges blend in linear light and
               read ~0.3 px heavier than the DOM."""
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
    # shutter-length blur only while pieces move; settled frames are static
    s.render.use_motion_blur = MOTION_BLUR > 0
    s.render.motion_blur_shutter = MOTION_BLUR
    e.motion_blur_steps = int(arg("--blur-steps", "6"))  # accumulation: shadows blur too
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


def paper_material(name, hex_color, light_dir):
    """Emission( colour * shade * shadow ). light_dir: unit vector to the sun."""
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
    rgb.outputs[0].default_value = hex_to_linear(hex_color)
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
    lit.inputs[1].default_value = 1e-4
    L(bw.outputs[0], lit.inputs[0])
    shadow = N("ShaderNodeMapRange")       # 0 -> SHADOW_K, 1 -> 1
    shadow.inputs["To Min"].default_value = SHADOW_K
    shadow.inputs["To Max"].default_value = 1.0
    L(lit.outputs[0], shadow.inputs["Value"])
    # flat tilt tone: dot(N, Lsun) / Lsun.z  (== 1 exactly when flat)
    geo = N("ShaderNodeNewGeometry")
    sun = N("ShaderNodeCombineXYZ")
    for i, k in enumerate("XYZ"):
        sun.inputs[k].default_value = light_dir[i]
    dot = N("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    L(geo.outputs["Normal"], dot.inputs[0])
    L(sun.outputs[0], dot.inputs[1])
    ratio = N("ShaderNodeMath")
    ratio.operation = "DIVIDE"
    ratio.inputs[1].default_value = light_dir[2]
    L(dot.outputs["Value"], ratio.inputs[0])
    tone = N("ShaderNodeMapRange")         # 1 - K * (1 - ratio), clamped [0,1]
    tone.inputs["From Min"].default_value = 0.0
    tone.inputs["From Max"].default_value = 1.0
    tone.inputs["To Min"].default_value = 1.0 - TILT_K
    tone.inputs["To Max"].default_value = 1.0
    tone.clamp = True
    L(ratio.outputs[0], tone.inputs["Value"])
    tone_c = N("ShaderNodeMath")
    tone_c.operation = "MINIMUM"
    tone_c.inputs[1].default_value = 1.0
    L(tone.outputs["Result"], tone_c.inputs[0])
    k = N("ShaderNodeMath")
    k.operation = "MULTIPLY"
    L(shadow.outputs["Result"], k.inputs[0])
    L(tone_c.outputs[0], k.inputs[1])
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
    # corners in Blender orientation: TL (-,+), TR (+,+), BR (+,-), BL (-,-)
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
        # arc centre inset from the corner
        ox = cx - math.copysign(rad, cx)
        oy = cy - math.copysign(rad, cy)
        n = max(12, int(math.ceil(rad * RENDER_SCALE / 3)))
        for i in range(n + 1):
            a = math.radians(a0 + 90.0 * i / n)
            pts.append((ox + rad * math.cos(a), oy + rad * math.sin(a)))
    # drop consecutive duplicates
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
    s.render.resolution_x = W * RENDER_SCALE
    s.render.resolution_y = H * RENDER_SCALE
    s.render.resolution_percentage = 100
    s.render.pixel_aspect_x = s.render.pixel_aspect_y = 1

    def to_bl(x, y):  # design px -> Blender units
        return Vector((x * U, -y * U, 0.0))

    # camera: orthographic, straight down, stage rectangle == frame
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.sensor_fit = "AUTO"
    cam_data.ortho_scale = max(W, H) * U
    cam_data.clip_start = 1.0
    cam_data.clip_end = 40.0
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (W / 2 * U, -H / 2 * U, 20.0)
    s.collection.objects.link(cam)
    s.camera = cam

    # sun: zero angular size -> hard shadows
    zen, az = math.radians(SUN_ZENITH), math.radians(SUN_AZIMUTH)
    # direction TO the sun, screen upper-left == Blender (-x, +y)
    to_sun = Vector((math.sin(zen) * math.cos(az), math.sin(zen) * math.sin(az), math.cos(zen))).normalized()
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 3.0
    sun_data.angle = 0.0
    sun_data.use_shadow = True
    sun_data.shadow_filter_radius = 0.0
    sun_data.use_shadow_jitter = False
    sun_data.shadow_maximum_resolution = 0.0001
    sun = bpy.data.objects.new("sun", sun_data)
    sun.rotation_euler = to_sun.to_track_quat("Z", "Y").to_euler()
    s.collection.objects.link(sun)

    # ground: the page's white board
    g = bpy.data.objects.new("ground", box_mesh("ground", W * 6, H * 6))
    g.location = to_bl(W / 2, H / 2)
    g.data.materials.append(paper_material("ground", G["ground"], to_sun))
    g.visible_shadow = False
    s.collection.objects.link(g)

    # crop marks: on the board, beneath every shape; drawn in from the centre
    cm = G["cropMark"]
    ink = paper_material("ink", G["ink"], to_sun)
    marks = []
    for i, (cx, cy) in enumerate(O["cropMarks"]):
        for axis in ("h", "v"):
            ww, hh = (2 * cm["arm"], cm["stroke"]) if axis == "h" else (cm["stroke"], 2 * cm["arm"])
            ob = bpy.data.objects.new(f"crop{i}{axis}", box_mesh(f"crop{i}{axis}", ww, hh))
            ob.location = to_bl(cx, cy) + Vector((0, 0, 0.0005))
            ob.data.materials.append(ink)
            ob.visible_shadow = False
            s.collection.objects.link(ob)
            marks.append((ob, axis))

    # pieces
    scx, scy = W / 2, H / 2
    pieces = []
    for sh in O["shapes"]:
        c = CHOREO[sh["id"]]
        me = rounded_rect_mesh(sh["id"], sh["w"], sh["h"], sh["radii"])
        ob = bpy.data.objects.new(sh["id"], me)
        me.materials.append(paper_material(sh["id"], sh["color"], to_sun))
        s.collection.objects.link(ob)
        cx, cy = sh["x"] + sh["w"] / 2, sh["y"] + sh["h"] / 2
        rest_z = 0.001 * sh["z"]      # thin stacking gap in z order
        d = c.get("dir")
        if d is None:
            d = (cx - scx, cy - scy)
            if math.hypot(*d) < 1:
                d = (1, 1)
        dl = math.hypot(*d)
        d = (d[0] / dl, d[1] / dl)
        half_diag = math.hypot(sh["w"], sh["h"]) / 2
        # lift must clear the board while tilted: lowest corner stays >= 0
        lift0 = max(c["lift"], 1.25 * half_diag * math.radians(c["tilt"]))
        # start far enough out that piece AND its shadow are off-stage
        # (start-pose corners, rotated + lift-scaled, plus the same corners
        # pushed along the shadow vector), so travel is no longer than needed
        sc0 = 1 + LIFT_SCALE * lift0
        a0 = math.radians(c["rot"])
        shx = -to_sun.x / to_sun.z * lift0          # design px (y down)
        shy = to_sun.y / to_sun.z * lift0
        corners = []
        for ux, uy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vx, vy = ux * sh["w"] / 2 * sc0, uy * sh["h"] / 2 * sc0
            rx = vx * math.cos(a0) - vy * math.sin(a0)
            ry = vx * math.sin(a0) + vy * math.cos(a0)
            corners += [(rx, ry), (rx + shx, ry + shy)]
        x_lo = min(p[0] for p in corners) - 6
        x_hi = max(p[0] for p in corners) + 6
        y_lo = min(p[1] for p in corners) - 6
        y_hi = max(p[1] for p in corners) + 6
        dist = 0.0
        while True:
            px, py = cx + d[0] * dist, cy + d[1] * dist
            if px + x_hi < 0 or px + x_lo > W or py + y_hi < 0 or py + y_lo > H:
                break
            dist += 2
        pieces.append(dict(ob=ob, sh=sh, c=c, cx=cx, cy=cy, d=d, dist=dist,
                           lift0=lift0, rest_z=rest_z))

    def pose(p, frame):
        c = p["c"]
        t = (frame - c["start"]) / c["dur"]
        t = min(1.0, max(0.0, t))
        travel = 1 - EASE(seg(t, 0, TRAVEL_END))
        spin = 1 - EASE(seg(t, 0, SPIN_END))
        lift = 1 - EASE(seg(t, LIFT_START, LIFT_END))
        x = p["cx"] + p["d"][0] * p["dist"] * travel
        y = p["cy"] + p["d"][1] * p["dist"] * travel
        rot = c["rot"] * spin
        lift_px = p["lift0"] * lift
        tilt = c["tilt"] * lift          # tilt rides the lift: never digs in
        # snap sub-visible residue so the landing is exact
        if abs(x - p["cx"]) < 0.05 and abs(y - p["cy"]) < 0.05:
            x, y = p["cx"], p["cy"]
        if abs(rot) < 0.01:
            rot = 0.0
        if lift_px < 0.05:
            lift_px, tilt = 0.0, 0.0
        return x, y, rot, lift_px, tilt

    for p in pieces:
        ob, d = p["ob"], p["d"]
        settled_at = None
        for f in range(1, FRAME_END + 1):
            x, y, rot, lift_px, tilt = pose(p, f)
            # leading edge (direction of travel) dips: axis = z × d (Blender coords)
            dv = Vector((d[0], -d[1], 0.0))
            axis = Vector((0, 0, 1)).cross(dv).normalized()
            # travel is towards -d (inwards); the inward edge dips
            q_tilt = Quaternion(axis, -math.radians(tilt))
            q_spin = Quaternion((0, 0, 1), math.radians(-rot))  # CSS rotate is clockwise
            q = q_tilt @ q_spin
            ob.rotation_mode = "QUATERNION"
            ob.rotation_quaternion = q
            loc = to_bl(x, y)
            loc.z = p["rest_z"] + lift_px * U
            ob.location = loc
            sc = 1.0 + LIFT_SCALE * lift_px
            ob.scale = (sc, sc, 1.0)
            for path in ("location", "rotation_quaternion", "scale"):
                ob.keyframe_insert(path, frame=f)
            still = (x, y, rot, lift_px, tilt) == (p["cx"], p["cy"], 0.0, 0.0, 0.0)
            if still and settled_at is None:
                settled_at = f
        # a landed piece stops casting (its shadow is under it anyway)
        ob.visible_shadow = True
        ob.keyframe_insert("visible_shadow", frame=1)
        ob.visible_shadow = False
        ob.keyframe_insert("visible_shadow", frame=settled_at)
        p["settled_at"] = settled_at
        if ob.animation_data and ob.animation_data.action:
            set_interp(ob.animation_data.action)

    for ob, axis in marks:
        for f in range(1, FRAME_END + 1):
            k = EASE(seg(f, CROP_START, CROP_START + CROP_DUR))
            k = 0.0 if k < 1e-3 else (1.0 if k > 0.999 else k)
            ob.scale = (k, 1, 1) if axis == "h" else (1, k, 1)
            ob.hide_render = k == 0.0
            ob.keyframe_insert("scale", frame=f)
            ob.keyframe_insert("hide_render", frame=f)
        set_interp(ob.animation_data.action)

    return s, pieces


def set_interp(action):
    """Every frame is baked. Transforms interpolate LINEARLY between baked
    frames (only motion blur samples sub-frames); toggles stay CONSTANT."""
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
        s, pieces = build(o)
        print(f"[intro] {o}: settled frames",
              {p['sh']['id']: p['settled_at'] for p in pieces})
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
