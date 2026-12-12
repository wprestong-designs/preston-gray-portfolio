# Blender intro ("paste-up")

A 2.0 s pre-rendered clip: the six poster shapes arrive as cut-paper pieces and
settle flat into the poster's opening state (`registration` × `memphis`). Its
last frame matches the live DOM poster's first frame (flat fills exact,
edges within 1 px), so the site can swap one for the other.

Outputs: `src/assets/intro/intro-{landscape,portrait}.{mp4,webm}` (H.264 /
VP9, sRGB-tagged). The frame is the stage plus a bleed on every side
(the JSON's `bleed`, derived from how far the opening layout's shapes
overhang the stage: 20 design px), at 2×: 2480×1280 and 1280×2160.
`CLIP_BLEED` in `src/components/PosterIntro.jsx` must equal it. Frames and the geometry JSON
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
   per orientation into `$OUT/frames/{landscape,portrait}/` (EEVEE, ~0.6 s/frame).
3. **encode** writes the four clips with Blender's FFmpeg, then runs
   `postprocess.mjs` (MP4 faststart + sRGB transfer tag; see below).

## Checks (review aids)

```sh
# DOM reference of the opening frame (needs `npx vite --port 5186` running)
node scripts/intro/capture-reference.mjs $OUT $OUT/geometry.json   # stage + bleed
# final frame vs DOM: max/mean diff, flat-area mismatches, exact-token pixels
blender -b -P scripts/intro/verify_frame.py -- $OUT/frames/landscape/f_0060.png $OUT/dom-landscape.png $OUT/geometry.json landscape
# contact sheet (16 frames, numbered)
node scripts/intro/contact-sheet.mjs $OUT/frames/landscape $OUT/contact-landscape.png 16
# decoded last frame of a clip, painted <video> + canvas readback vs tokens
node scripts/intro/decode-check.mjs src/assets/intro/intro-landscape.mp4 $OUT/frames/landscape/f_0060.png $OUT/geometry.json landscape
```

## Changing the choreography

All motion lives at the top of `build_intro.py`; geometry and colour never do.

The camera is a perspective lens looking straight down (`--lens`, default
40 mm on a 36 mm sensor) at a height where the z=0 board exactly fills the
frame (`--lens` frames the stage alone; the lens is then widened to take in
the bleed, so the look over the stage does not change). Resting pieces sit a hair above the board (`REST_GAP` per z layer) and
are scaled by (H−z)/H so they still project to their exact poster outline.

Each piece is LOWERED from near the lens onto its own resting place: it starts
high (perspective pushes it out past the frame edge, so frame 1 is white),
a little to one side, tilted and turned, then shrinks into place, squares up
and hinges flat while its shadow closes underneath.

- `CHOREO`: per piece `start` (first frame), `dur` (frames until still), `rot`
  (in-plane start rotation, keep to the poster snaps ±8/±15), `tilt` (start
  tilt in degrees, hinged on a long side), `off` (start lateral offset as a
  fraction of the piece's longer side), `lift` (minimum start height as a
  fraction of camera height), optional `dir` (entry side). Without `dir` the
  build tries radial and the eight compass sides, and offsets up to
  `OFF_STEPS` × 0.05 wider, and keeps the one that hides piece and shadow from
  the lowest start (score: log start size + `OFF_PENALTY` × offset). Order =
  z order (back to front); `start` may differ from it where pieces don't stack.
- Paper never passes through paper: where a later piece would dip into one it
  stacks on, or cut through any other piece in the air, the build starts it a
  little higher (and prints a WARNING if `LIFT_MAX` cannot fix it).
- `TRAVEL`, `DROP`, `SPIN`, `LAY`: the window of the piece's time each channel
  uses; the last ~6 frames are the lay-flat and shadow closing only. Height
  eases in log of apparent size (an even zoom rate on screen). `MOVE` is a
  speed trapezoid: ease-in over `MOVE_IN`, steady, linear slow-down from
  `MOVE_OUT` to a dead stop (peak only ~1.4× average). LAY (tilt to flat) is
  an ease-in-out (`LAY_EASE`).
- `CROP_START/CROP_DUR`: crop marks draw in from their centre with the site's
  open curve (they sit under the shapes, so only the portrait one at
  bottom-left shows).
- `FRAME_END`: clip length. Keep every piece and the crop marks still for the
  last 6 frames, and frame 1 empty.
- Look: `LAMP` (point lamp just up-right of the lens: shadows are short, fall
  down-left, lead a piece into frame and tighten as it lands), `SHADOW_K` (shadow = surface × K, so a shadow on
  a coloured piece is a deeper shade of that colour, and #CCCCCC on white),
  `TILT_K` (tilted face: one flat darker tone per piece, exactly the token
  when level), `--shadow-filter` (smooths shadow-map steps; the edge stays
  hard). Shadow casting turns off on the frame a piece settles.

Build prints each piece's settle frame and its fastest on-screen speed in
design px/frame (centre and fastest outline point); keep the outline figure
around 45 or below, judged where the piece is actually visible.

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
