# Blender intro ("paste-up")

A 2.0 s pre-rendered clip: the six poster shapes arrive as cut-paper pieces and
settle flat into the poster's opening state (`registration` × `memphis`). Its
last frame matches the live DOM poster's first frame (flat fills exact,
edges within 1 px), so the site can swap one for the other.

Outputs: `src/assets/intro/intro-{landscape,portrait}.{mp4,webm}` (H.264 /
VP9, 2× = 2400×1200 and 1200×2080, sRGB-tagged). Frames and the geometry JSON
stay out of the repo (the JSON carries hex; `scratchpad/` is gitignored).

## Regenerate (Blender 5.3, Node; no system ffmpeg)

```sh
OUT=scratchpad/intro   # gitignored; any path outside the tracked tree works
node scripts/intro/export-geometry.mjs $OUT/geometry.json
blender -b -P scripts/intro/build_intro.py -- --json $OUT/geometry.json --out $OUT/frames
blender -b -P scripts/intro/encode.py -- --all $OUT/frames src/assets/intro
```

1. **export-geometry** imports `composition-geometry.js` (stage, registration
   layout, z order, crop marks), reads `POSTER_ROLE` from `CompositionHero.jsx`,
   resolves the memphis role tokens in `tokens.css`, the crop-mark stroke from
   `App.css`, and the open curve from `motion-tune.js`. Nothing is hand-copied.
2. **build_intro** builds the scene from that JSON and renders 60 PNG frames
   per orientation into `$OUT/frames/{landscape,portrait}/` (EEVEE, ~1 s/frame).
3. **encode** writes the four clips with Blender's FFmpeg, then runs
   `postprocess.mjs` (MP4 faststart + sRGB transfer tag; see below).

## Checks (review aids)

```sh
# DOM reference of the opening frame (needs `npx vite --port 5186` running)
node scripts/intro/capture-reference.mjs $OUT
# final frame vs DOM: max/mean diff, flat-area mismatches, exact-token pixels
blender -b -P scripts/intro/verify_frame.py -- $OUT/frames/landscape/f_0060.png $OUT/dom-landscape.png $OUT/geometry.json landscape
# contact sheet (12 frames, numbered)
node scripts/intro/contact-sheet.mjs $OUT/frames/landscape $OUT/contact-landscape.png
# decoded last frame of a clip, painted <video> + canvas readback vs tokens
node scripts/intro/decode-check.mjs src/assets/intro/intro-landscape.mp4 $OUT/frames/landscape/f_0060.png $OUT/geometry.json landscape
```

## Changing the choreography

All motion lives at the top of `build_intro.py`; geometry and colour never do.

- `CHOREO`: per piece `start` (first frame), `dur` (frames until still), `rot`
  (start spin, keep to the poster snaps ±8/±15), `tilt` (max 3D tilt, deg),
  `lift` (start height, design px), optional `dir` (entry direction in design
  coords; default is radial from the stage centre). Order = landing order;
  keep it back-to-front (z order) so later pieces land on top.
- `TRAVEL_END`, `SPIN_END`, `LIFT_START/LIFT_END`: when each channel finishes
  inside a piece's time (all eased with the site's open curve from the JSON).
- `CROP_START/CROP_DUR`: crop marks draw in from their centre (they sit under
  the shapes, so only the portrait one at bottom-left shows).
- `FRAME_END`: clip length. Keep every piece and the crop marks still for the
  last 6 frames, and frame 1 empty (pieces start fully off-stage, shadow
  included; the script computes the distance).
- Look: `SUN_ZENITH/SUN_AZIMUTH` (shadow length/direction), `SHADOW_K`
  (shadow darkness), `TILT_K` (tilted-piece tone), `LIFT_SCALE` (fake
  perspective), `--blur` (motion blur shutter; off by default: EEVEE's blur
  smeared edges and left shadows sharp).

Re-run steps 2–3 after a change, then the checks. Keep `--colour raw` (the
default): it is what makes edges blend like the browser's.

## Why the post-process

Blender tags its video with the BT.709 transfer. Chrome paints such a
`<video>` through a transfer conversion, so fills came out up to 11/255
lighter than the DOM (#7B2CBF painted as rgb(134,49,199)) even though the
decoded pixels were right. `postprocess.mjs` re-tags the transfer as sRGB (13)
in the H.264 SPS + `colr` box and in the WebM Colour element; painted colours
then match the tokens within ±1. AV1 keeps the tag inside its bitstream, which
is not patched, so the WebM is VP9. Blender also has no faststart option, so
the script moves the MP4 `moov` box ahead of `mdat`.
