#!/usr/bin/env node
/*
 * Intro geometry export — the single source of truth for the Blender intro.
 *
 * Reads the site's OWN modules/stylesheets (never hand-copied numbers):
 *   - src/components/composition-geometry.js  → STAGES, LAYOUTS.registration,
 *                                               Z, CROP_MARKS
 *   - src/components/CompositionHero.jsx      → POSTER_ROLE (shape → role token;
 *                                               parsed from source, it is not
 *                                               exported and the file is JSX)
 *   - src/styles/tokens.css                   → role token → hex for the opening
 *                                               theme (memphis), --paper ground,
 *                                               --chrome-ink crop-mark ink
 *   - src/components/motion-tune.js           → the open curve (cubic-bezier)
 *
 * Writes one JSON (both orientations) that build_intro.py reads. The JSON
 * carries hex, so it is written OUTSIDE the tracked tree by default
 * (repo scratchpad/ is gitignored). Usage:
 *   node scripts/intro/export-geometry.mjs [out.json]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(process.argv[2] ?? `${ROOT}/scratchpad/intro/geometry.json`)

// The poster always opens here (CompositionHero: displayTheme falls back to
// 'memphis'; STATE_ORDER[0] is 'registration').
const STATE = 'registration'
const THEME = 'memphis'

const geo = await import(`${ROOT}/src/components/composition-geometry.js`)
const { CLOSE_EASE_PRESETS } = await import(`${ROOT}/src/components/motion-tune.js`)
if (geo.STATE_ORDER[0] !== STATE) throw new Error(`opening state is ${geo.STATE_ORDER[0]}, not ${STATE}`)

/* ---- POSTER_ROLE from CompositionHero.jsx source ---- */
const heroSrc = readFileSync(`${ROOT}/src/components/CompositionHero.jsx`, 'utf8')
const roleBlock = heroSrc.match(/const POSTER_ROLE = \{([\s\S]*?)\n\}/)
if (!roleBlock) throw new Error('POSTER_ROLE not found in CompositionHero.jsx')
const POSTER_ROLE = Object.fromEntries(
  [...roleBlock[1].matchAll(/(\w+):\s*'(--[\w-]+)'/g)].map((m) => [m[1], m[2]]),
)

/* ---- tokens.css: :root + [data-theme='memphis'] custom properties ---- */
const css = readFileSync(`${ROOT}/src/styles/tokens.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const vars = {}
const take = (body) => {
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
}
for (const m of css.matchAll(/:root\s*\{([^}]*)\}/g)) take(m[1])
const themeBlock = css.match(new RegExp(`\\[data-theme='${THEME}'\\]\\s*\\{([^}]*)\\}`))
if (!themeBlock) throw new Error(`theme block ${THEME} not found`)
take(themeBlock[1]) // theme block wins over :root (same cascade as the DOM)
const resolveVar = (name, depth = 0) => {
  const v = vars[name]
  if (v == null || depth > 10) throw new Error(`unresolved token ${name}`)
  const ref = v.match(/^var\((--[\w-]+)\)$/)
  if (ref) return resolveVar(ref[1], depth + 1)
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`${name} is not a plain hex: ${v}`)
  return v.toUpperCase()
}

/* ---- CSS border-radius → per-corner px, with the CSS overlap scale-down ---- */
function radii(rStr, w, h) {
  const r = rStr.split(/\s+/).map((s) => parseFloat(s))
  if (r.length !== 4 || r.some(Number.isNaN)) throw new Error(`radius ${rStr}`)
  const [tl, tr, br, bl] = r
  // CSS Backgrounds 3 §5.5: scale all radii by min(side / sum of its two radii)
  const f = Math.min(1, w / (tl + tr || 1), w / (bl + br || 1), h / (tl + bl || 1), h / (tr + br || 1))
  return { tl: tl * f, tr: tr * f, br: br * f, bl: bl * f }
}

const out = {
  source: { state: STATE, theme: THEME, generatedBy: 'scripts/intro/export-geometry.mjs' },
  ground: resolveVar('--paper'),
  ink: resolveVar('--chrome-ink'),
  // arm from the <line x1={cx - N}> in CompositionHero.jsx, stroke from the
  // .comp-marks rule in App.css. The marks svg has no z-index while every
  // shape has one, so the marks paint BELOW the shapes.
  cropMark: {
    arm: Number(heroSrc.match(/x1=\{cx - (\d+)\}/)?.[1]),
    stroke: Number(
      readFileSync(`${ROOT}/src/App.css`, 'utf8').match(/\.comp-marks\s*\{[^}]*stroke-width:\s*([\d.]+)/)?.[1],
    ),
    belowShapes: true,
  },
  ease: CLOSE_EASE_PRESETS['expand (open curve)'],
  orientations: {},
}
for (const [orientation, stage] of Object.entries(geo.STAGES)) {
  const layout = geo.LAYOUTS[STATE][orientation]
  const shapes = Object.entries(layout)
    .map(([id, e]) => ({
      id,
      x: e.x,
      y: e.y,
      w: e.w,
      h: e.h,
      rot: e.rot ?? 0,
      radii: radii(e.r, e.w, e.h),
      z: geo.Z[id],
      role: POSTER_ROLE[id],
      color: resolveVar(POSTER_ROLE[id]),
    }))
    .sort((a, b) => a.z - b.z)
  // bleed: how far the opening layout's shapes overhang the stage (the -20
  // offsets). The wrapper around the stage shows that overhang in its
  // gutters, so the clip is rendered with this margin on every side.
  const bleed = Math.max(
    0,
    ...shapes.flatMap((sh) => [-sh.x, -sh.y, sh.x + sh.w - stage.w, sh.y + sh.h - stage.h]),
  )
  out.orientations[orientation] = {
    stage,
    bleed,
    shapes,
    cropMarks: geo.CROP_MARKS[orientation],
  }
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(out, null, 2))
console.log(`wrote ${OUT}`)
