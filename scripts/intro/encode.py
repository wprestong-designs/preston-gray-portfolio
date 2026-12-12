"""
Encode rendered PNG sequences to web video with Blender's built-in FFmpeg
(no system ffmpeg needed): the sequencer plays the frames, the FFmpeg writer
encodes them. No audio.

All four shipped clips (both orientations, MP4 H.264 + WebM VP9), then the
web post-process (faststart + sRGB transfer tag, postprocess.mjs):

    blender -b -P scripts/intro/encode.py -- --all <framesRoot> <assetsDir>

One clip:

    blender -b -P scripts/intro/encode.py -- <framesDir> <out.(mp4|webm)>
        [--scale 1.0] [--crf 10] [--codec H264|WEBM|AV1]

H.264 goes in MP4 (Blender writes yuv420p for RGB input), VP9 ('WEBM' codec
id) in WebM. AV1 is available but its colour tag lives in the bitstream, which
postprocess.mjs does not patch, so the shipped WebM is VP9. --crf is a custom
constant rate factor (lower = better); --scale resizes the 2x frames.
"""
import bpy
import os
import subprocess
import sys

argv = sys.argv[sys.argv.index("--") + 1:]

# shipped settings: flat fills decode within ±4/255 (max) of the lossless frame
SHIP = {".mp4": dict(codec="H264", crf=10), ".webm": dict(codec="WEBM", crf=9)}


def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


def encode(frames_dir, out_path, codec, crf, scale=1.0):
    files = sorted(f for f in os.listdir(frames_dir) if f.startswith("f_") and f.endswith(".png"))
    if not files:
        raise SystemExit(f"no frames in {frames_dir}")
    ext = os.path.splitext(out_path)[1].lower()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 30
    img = bpy.data.images.load(os.path.join(frames_dir, files[0]))
    w, h = img.size
    s.render.resolution_x = int(round(w * scale / 2) * 2)   # even dims for 4:2:0
    s.render.resolution_y = int(round(h * scale / 2) * 2)
    s.render.resolution_percentage = 100
    # identity colour path: sRGB PNG -> sequencer (sRGB) -> Standard/sRGB display
    s.display_settings.display_device = "sRGB"
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.render.dither_intensity = 0.0
    s.sequencer_colorspace_settings.name = "sRGB"

    ed = s.sequence_editor_create()
    strips = ed.strips if hasattr(ed, "strips") else ed.sequences
    strip = strips.new_image("frames", os.path.join(frames_dir, files[0]), 1, 1)
    for f in files[1:]:
        strip.elements.append(f)
    if hasattr(strip, "colorspace_settings"):
        strip.colorspace_settings.name = "sRGB"
    if scale != 1.0:
        strip.transform.scale_x = strip.transform.scale_y = scale
    s.frame_start, s.frame_end = 1, len(files)

    r = s.render
    if hasattr(r.image_settings, "media_type"):
        r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    ff = r.ffmpeg
    ff.format = "MPEG4" if ext == ".mp4" else "WEBM"
    ff.codec = codec
    ff.audio_codec = "NONE"
    ff.constant_rate_factor = "CUSTOM"
    ff.custom_constant_rate_factor = crf
    ff.ffmpeg_preset = "BEST"
    ff.gopsize = len(files)            # one keyframe: a 2 s clip, played once
    ff.use_max_b_frames = False
    r.image_settings.color_mode = "RGB"
    r.use_file_extension = False
    r.filepath = out_path
    bpy.ops.render.render(animation=True)
    print(f"[encode] {out_path}: {codec} {s.render.resolution_x}x{s.render.resolution_y} "
          f"crf {crf} -> {os.path.getsize(out_path)} bytes")


if argv and argv[0] == "--all":
    frames_root, assets = argv[1], argv[2]
    os.makedirs(assets, exist_ok=True)
    outs = []
    for o in ("landscape", "portrait"):
        for ext, cfg in SHIP.items():
            out = os.path.join(assets, f"intro-{o}{ext}")
            encode(os.path.join(frames_root, o), out, cfg["codec"], cfg["crf"])
            outs.append(out)
    post = os.path.join(os.path.dirname(os.path.abspath(__file__)), "postprocess.mjs")
    subprocess.run(["node", post, *outs], check=True)
else:
    frames_dir, out_path = argv[0], argv[1]
    ext = os.path.splitext(out_path)[1].lower()
    encode(frames_dir, out_path,
           arg("--codec", SHIP.get(ext, SHIP[".mp4"])["codec"]),
           int(arg("--crf", str(SHIP.get(ext, SHIP[".mp4"])["crf"]))),
           float(arg("--scale", "1.0")))
