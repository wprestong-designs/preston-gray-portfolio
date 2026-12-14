/*
 * VISUAL MATRIX HARNESS (run-2 R0) — the permanent motion/geometry verifier.
 *
 * Screenshots the live poster in every layout, palette and orientation.
 * Includes transition frames and a separate site-wide palette audit. Output is a
 * state×theme contact grid (index.html) + individual PNGs + audit.json.
 *
 * Needs the DEV server (the ?harness=1 control surface is stripped from prod).
 *   npm run dev -- --port 5199 --strictPort &
 *   BASE_URL=http://localhost:5199 node scripts/visual-matrix.mjs
 *   # PASS=M|T|C|V subset (default MTCV). SEED=n deterministic. OUT=/abs override.
 *
 * Set APPEARANCE=night for the dark poster. Pass C always audits the daylight ramps.
 * Passes:
 *   M  matrix     — live poster, every state × theme × orientation
 *   T  transitions— sphere, release and handoff checks
 *   C  contrast   — analytic fill-vs-ground ratio for every theme×family×step
 */
import { chromium } from 'playwright'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { buildTransitionGraph, contrastRatio, GROUND_CONTRAST_FLOOR, POSTER_STATES as STATES } from '../src/components/composition-geometry.js'
import { walkCoverage, THEMES, SITE_THEMES } from '../src/components/composition-random.js'
import { SCENES, POSTER_ROTATIONS, POSTER_IDS } from '../src/components/poster-scenes.js'
import { GATHER, RELEASE, IMPACT, REFLOW, TURN_SECONDS } from '../src/components/sphere-geometry.js'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const APPEARANCE = process.env.APPEARANCE === 'night' ? 'night' : 'day'
const PASSES = (process.env.PASS || 'MTCV').toUpperCase()
const SEED = Number(process.env.SEED || 1) // deterministic live walk
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const OUT = process.env.OUT || join(ROOT, 'scratchpad', 'visual-matrix')

const FAMILIES = ['green', 'orange', 'sage', 'sky', 'red', 'purple']
const STEPS = ['tint', 'soft', 'vivid', 'deep']
const ORIENTS = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 480, height: 900 },
}
// The poster owns data-theme on .comp — drive it through the control surface.
const setTheme = (page, theme) => page.evaluate((t) => window.__comp?.setTheme(t), theme)

async function passM(page) {
  await mkdir(join(OUT, 'matrix'), { recursive: true })
  for (const [orient, vp] of Object.entries(ORIENTS)) {
    await page.setViewportSize(vp)
    for (const state of STATES) {
      await page.goto(`${BASE}/?appearance=${APPEARANCE}&harness=1&state=${state}`, { waitUntil: 'networkidle' })
      const comp = await page.waitForSelector('.comp')
      await page.waitForFunction(() => Boolean(window.__comp))
      for (const theme of THEMES) {
        await setTheme(page, theme)
        await page.waitForFunction((name) => document.querySelector('.comp').dataset.theme === name, theme)
        if (theme === THEMES[0]) {
          // Check visible, unobstructed hit regions, including concave
          // silhouettes and scenes with several overlapping links.
          // Require 40px of clearance across each illustrated link.
          const hidden = await comp.evaluate((el, ids) => {
            const r = 20
            const links = new Set(el.querySelectorAll('a.comp-shape'))
            if (links.size !== ids.length || !ids.every(id =>
              el.querySelector(`a[data-shape="${id}"][href="/#proof-${id}"]`))) {
              throw Error('Expected one link per illustrated project')
            }
            const bounds = el.getBoundingClientRect()
            const at = (x, y) => document.elementFromPoint(x, y)?.closest('a.comp-shape')
            for (let y = bounds.top + r; links.size && y < bounds.bottom - r; y += 4) {
              for (let x = bounds.left + r; x < bounds.right - r; x += 4) {
                const link = at(x, y)
                if (links.has(link) && at(x + r, y) === link && at(x - r, y) === link &&
                    at(x, y + r) === link && at(x, y - r) === link) links.delete(link)
              }
            }
            return [...links].map(link => link.dataset.shape)
          }, POSTER_IDS)
          if (hidden.length) throw Error(`Covered link at ${orient} ${state}: ${hidden.join(', ')}`)
        }
        if (state === POSTER_ROTATIONS[orient][0]) {
          // Relative colors can serialize as oklch(). Compare actual sRGB pixels.
          const [ground, ...colors] = await page.locator('a.comp-shape').evaluateAll((links) => {
            const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
            return [document.body, ...links].map(node => {
              ctx.clearRect(0, 0, 1, 1)
              ctx.fillStyle = getComputedStyle(node).backgroundColor
              ctx.fillRect(0, 0, 1, 1)
              const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
              if (a !== 255) throw Error('Transparent background on ' + node.className)
              return [r, g, b]
            })
          })
          if (new Set(colors.map(String)).size !== POSTER_IDS.length) throw Error(`Missing or duplicate ink in ${theme}`)
          for (const color of colors) {
            if (contrastRatio(color, ground) < GROUND_CONTRAST_FLOOR) {
              throw Error(`Low contrast on the ${APPEARANCE} poster in ${theme}: ${color}`)
            }
          }
        }
        await comp.screenshot({ path: join(OUT, 'matrix', `${orient}__${theme}__${state}.png`) })
      }
      process.stdout.write(`  M ${orient} ${state}\n`)
    }
  }
}

async function passT(page) {
  // Sample each phase on real links and verify the very first flat frame.
  await mkdir(join(OUT, 'trans'), { recursive: true })
  const SAMPLES = [
    GATHER * 0.55, GATHER + 0.1, RELEASE - 0.08, IMPACT,
    IMPACT + 0.08, REFLOW - 0.04, REFLOW + 0.43, REFLOW + 0.81,
    TURN_SECONDS - 0.46, TURN_SECONDS - 0.08,
  ].map((seconds) => Math.round(seconds * 1000))
  // Freeze time while screenshots are written. Even on a busy machine
  // this samples the short impact and the initial tug at the same times.
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const pairs = STATES.map((state, i) => [state, STATES[(i + 1) % STATES.length]])
  const graph = buildTransitionGraph()
  for (const [from, to] of pairs) {
    if (!graph[from]?.includes(to)) throw Error(`Invalid showcase transition ${from} to ${to}`)
  }
  for (const orient of ['landscape', 'portrait']) {
    await page.setViewportSize(ORIENTS[orient])
    await page.goto(`${BASE}/?appearance=${APPEARANCE}&harness=1`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean(window.__comp))

    await page.clock.runFor(240)
    const comp = await page.$('.comp')
    for (const [a, b] of pairs) {
      if (await page.evaluate(() => window.__comp.getState()) !== a) {
        await page.evaluate((name) => window.__comp.setState(name), a)
        await page.clock.runFor(Math.ceil(1000 * TURN_SECONDS) + 150)
      }
      await page.waitForFunction((s) =>
        document.querySelector('.comp:not([data-turning])')?.dataset.state === s, a)
      const theme = SCENES[b].theme
      await page.evaluate(([name, ink, count]) => {
        const el = document.querySelector('.comp')
        // Check the first still frame. A later screenshot can miss a fade
        // from transparent when CSS takes over from the SVG.
        window.__compHandoff = null
        const observer = new MutationObserver(() => {
          if (el.hasAttribute('data-turning')) return
          observer.disconnect()
          const links = [...el.querySelectorAll('a.comp-shape')]
          window.__compHandoff = links.length === count && links.every((link) => {
            const style = getComputedStyle(link)
            return !style.backgroundColor.includes('/') && !style.backgroundColor.startsWith('rgba(') && style.opacity === '1'
          })
        })
        observer.observe(el, { attributes: true, attributeFilter: ['data-turning'] })
        window.__comp.setState(name, ink)
      }, [b, theme, POSTER_IDS.length])
      let impact
      for (let s = 0; s < SAMPLES.length; s += 1) {
        await page.clock.runFor(SAMPLES[s] - (SAMPLES[s - 1] ?? 0))
        if (s === 1) {
          // Project each slice's origin, not the corners of a rotated
          // bounding rectangle. All slice axes must meet at stage centre.
          await page.waitForFunction((count) => {
            const faces = [...document.querySelectorAll('.comp-slice path[pointer-events]')]
            const stage = document.querySelector('.comp__stage').getBoundingClientRect()
            return faces.length === count && faces.every((face) => {
              const { e, f } = face.getScreenCTM()
              return face.getTotalLength() > 0 &&
                Math.abs(e - stage.x - stage.width / 2) < 1 &&
                Math.abs(f - stage.y - stage.height / 2) < 1
            })
          }, POSTER_IDS.length, { timeout: 1000 })
        }
        if (s === 3) {
          const spray = await page.locator('.comp-spray').evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('d')))
          if (spray.length !== POSTER_IDS.length || spray.some((d) => !d || /NaN|Infinity/.test(d))) {
            throw Error(`Missing paint at ${orient} ${a}->${b}`)
          }
        }
        if (s === 4 || s === 5) {
          // The entire splat stays fixed in screen space until reflow.
          const stamp = await page.locator('.comp-slice').evaluateAll(slices =>
            slices.map(slice => ['path[pointer-events]', '.comp-spray'].map(selector => {
              const path = slice.querySelector(selector)
              const { a, b, c, d, e, f } = path.getScreenCTM()
              const data = path.getAttribute('d')
              return [a, b, c, d, e, f, data]
            })))
          if (s === 4) impact = JSON.stringify(stamp)
          else if (JSON.stringify(stamp) !== impact) throw Error(`Sliding paint at ${orient} ${a}->${b}`)
        }
        if (s === 5) {
          // Each clickable colour must remain one continuous closed contour.
          const faces = await page.locator('.comp-slice path[pointer-events]').evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('d')))
          if (faces.length !== POSTER_IDS.length || faces.some((d) => !d || !/^M[^MZ]+Z$/.test(d))) {
            throw Error(`Unexpected splat contour at ${orient} ${a}->${b}`)
          }
        }
        await comp.screenshot({ path: join(OUT, 'trans', `${orient}__${theme}__${a}-${b}__f${s}.png`) })
      }
      await page.clock.runFor(220)
      await page.waitForFunction(() => window.__compHandoff !== null, null, { timeout: 2000 })
      if (!await page.evaluate(() => window.__compHandoff)) {
        throw Error(`Transparent handoff at ${orient} ${a}->${b}`)
      }
      process.stdout.write(`  T ${orient} ${theme} ${a}->${b}\n`)
    }
  }
}

async function passC(page) {
  // Keep the site-wide ramp audit comparable. Pass M separately checks
  // all live poster inks, including the poster-only palettes, on the selected ground.
  await page.setViewportSize(ORIENTS.landscape)
  await page.goto(`${BASE}/?appearance=day&harness=1&state=registration`, { waitUntil: 'networkidle' })
  const rows = await page.evaluate(
    ({ themes, families, steps }) => {
      const root = document.documentElement
      const probe = document.createElement('div')
      probe.style.cssText = 'position:fixed;left:-9999px;width:10px;height:10px'
      document.body.appendChild(probe)
      // color(srgb ...) ramp values use 0–1 components, rgb() uses 0–255.
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const read = (cssVar) => {
        probe.style.background = `var(${cssVar})`
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = getComputedStyle(probe).backgroundColor
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return [r, g, b]
      }
      const lin = (v) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
        return (hi + 0.05) / (lo + 0.05)
      }
      const prevTheme = root.dataset.theme
      const out = []
      for (const theme of themes) {
        root.dataset.theme = theme
        const ground = read('--paper')
        for (const family of families) {
          for (const step of steps) {
            const token =
              step === 'canonical' ? `--display-${family}` : `--ramp-${family}-${step}`
            const fill = read(token)
            out.push({
              theme, family, step,
              fill: `rgb(${fill.join(',')})`,
              ground: `rgb(${ground.join(',')})`,
              ratio: Math.round(ratio(fill, ground) * 100) / 100,
            })
          }
        }
        // canonical (display) too
        for (const family of families) {
          const fill = read(`--display-${family}`)
          out.push({
            theme, family, step: 'canonical',
            fill: `rgb(${fill.join(',')})`,
            ground: `rgb(${ground.join(',')})`,
            ratio: Math.round(ratio(fill, read('--paper')) * 100) / 100,
          })
        }
      }
      root.dataset.theme = prevTheme
      probe.remove()
      return out
    },
    { themes: SITE_THEMES, families: FAMILIES, steps: STEPS },
  )
  const FLAG = 1.5 // below this a fill is near-indistinguishable from ground
  const fails = rows.filter((r) => r.ratio < FLAG).sort((a, b) => a.ratio - b.ratio)
  await writeFile(join(OUT, 'audit.json'), JSON.stringify({ FLAG, rows, fails }, null, 2))
  process.stdout.write(`  C contrast audit — ${fails.length}/${rows.length} fills below ${FLAG}:1 vs ground\n`)
  for (const f of fails.slice(0, 40)) {
    process.stdout.write(`     ${f.ratio.toFixed(2)}:1  ${f.theme}/${f.family}/${f.step}  ${f.fill} on ${f.ground}\n`)
  }
}

async function passV() {
  const steps = 900
  const report = {}
  for (const [orient, states] of Object.entries(POSTER_ROTATIONS)) {
    const graph = buildTransitionGraph(states)
    if (!states.length || Object.keys(graph).length !== states.length) {
      throw Error(orient + ' has empty or duplicate illustration entries')
    }
    for (const [i, state] of states.entries()) {
      const next = states[(i + 1) % states.length]
      if (!graph[state].includes(next) || graph[state].some(name => !states.includes(name))) {
        throw Error('Invalid ' + orient + ' rotation at ' + state)
      }
    }
    const visits = walkCoverage(graph, SEED, steps)
    const counts = Object.values(visits)
    if (Math.min(...counts) < 1) throw Error('Unreachable illustration in ' + orient)
    report[orient] = {
      opening: states[0],
      stateVisits: visits,
      themeVisits: Object.fromEntries(states.map(name => [SCENES[name].theme, visits[name]])),
      neighbors: Object.fromEntries(states.map(name => [name, graph[name].length])),
    }
    process.stdout.write(
      `  V ${orient}: ${states.length} illustrations, ${Math.min(...counts)}-${Math.max(...counts)} visits each in ${steps} steps\n`,
    )
  }
  await writeFile(join(OUT, 'coverage.json'), JSON.stringify({ seed: SEED, steps, ...report }, null, 2))
}

async function buildIndex() {
  const cell = (src) => `<figure><img loading="lazy" src="${src}"></figure>`
  let html = `<!doctype html><meta charset=utf8><title>visual matrix — state×theme</title>
<style>
  body{background:#111;color:#eee;font:13px system-ui;margin:0;padding:24px}
  h2{margin:28px 0 6px}.sub{color:#888;margin:0 0 12px}
  .grid{display:grid;gap:5px}figure{margin:0}
  figure img{width:100%;display:block;background:#fff;border:1px solid #333}
  .lbl{align-self:center;font-weight:600;text-transform:capitalize}
  .legend{position:sticky;top:0;background:#111;padding:6px 0;z-index:2;font-size:11px}
</style>
<h1>Visual matrix — geometry state × palette (${THEMES.length} themes)</h1>
<p class="sub">SEED=${SEED}. Every state rendered from the real poster in all ${THEMES.length} themes, both orientations.</p>`
  for (const orient of Object.keys(ORIENTS)) {
    html += `<h2>${orient}</h2><div class="grid" style="grid-template-columns:110px repeat(${THEMES.length},1fr)">`
    html += `<div></div>` + THEMES.map((t) => `<div class="legend">${t}</div>`).join('')
    for (const state of STATES) {
      html += `<div class="lbl">${state}</div>`
      for (const theme of THEMES) html += cell(`matrix/${orient}__${theme}__${state}.png`)
    }
    html += `</div>`
  }
  await writeFile(join(OUT, 'index.html'), html)
}

async function main() {
  await rm(OUT, { recursive: true, force: true }).catch(() => {})
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  page.on('pageerror', (e) => process.stdout.write(`  [pageerror] ${e.message}\n`))
  try {
    if (PASSES.includes('M')) await passM(page)
    if (PASSES.includes('T')) await passT(page)
    if (PASSES.includes('C')) await passC(page)
    if (PASSES.includes('V')) await passV()
    await buildIndex()
  } finally {
    await browser.close()
  }
  process.stdout.write(`\nDONE → ${OUT}\n  open ${join(OUT, 'index.html')}\n`)
}

main().catch((e) => {
  process.stderr.write(String(e?.stack || e) + '\n')
  process.exit(1)
})
