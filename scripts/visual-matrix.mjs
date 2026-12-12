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
import { walkCoverage, bagCoverage, THEMES, SITE_THEMES } from '../src/components/composition-random.js'
import { ILLUSTRATIONS } from '../src/components/illustrated-layouts.js'
import { GATHER, RELEASE, IMPACT, REFLOW, TURN_SECONDS } from '../src/components/sphere-geometry.js'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PASSES = (process.env.PASS || 'MTCV').toUpperCase()
const SEED = Number(process.env.SEED || 1) // deterministic transition-theme picks; feeds R2 walk
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const OUT = process.env.OUT || join(ROOT, 'scratchpad', 'visual-matrix')

const FAMILIES = ['green', 'orange', 'sage', 'sky', 'red', 'purple']
const STEPS = ['tint', 'soft', 'vivid', 'deep']
const ORIENTS = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 480, height: 900 },
}
// tiny seeded RNG (mulberry32) so transition-theme picks are reproducible
function rng(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
// The poster owns data-theme on .comp — drive it through the control surface.
const setTheme = (page, theme) => page.evaluate((t) => window.__comp?.setTheme(t), theme)

async function passM(page) {
  await mkdir(join(OUT, 'matrix'), { recursive: true })
  for (const [orient, vp] of Object.entries(ORIENTS)) {
    await page.setViewportSize(vp)
    for (const state of STATES) {
      await page.goto(`${BASE}/?harness=1&state=${state}`, { waitUntil: 'networkidle' })
      const comp = await page.waitForSelector('.comp')
      await page.waitForFunction(() => Boolean(window.__comp))
      for (const theme of THEMES) {
        await setTheme(page, theme)
        await page.waitForFunction((name) => document.querySelector('.comp').dataset.theme === name, theme)
        if (theme === THEMES[0]) {
          // Check visible, unobstructed hit regions, including concave
          // silhouettes and scenes with several overlapping links.
          // Original narrow ribbons support smaller targets. Require
          // 40px of clearance across every new illustrated link.
          const hidden = await comp.evaluate((el, r) => {
            const links = new Set(el.querySelectorAll('a.comp-shape'))
            if (links.size !== 6) throw Error('Expected six project links')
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
          }, state in ILLUSTRATIONS ? 20 : 12)
          if (hidden.length) throw Error(`Covered link at ${orient} ${state}: ${hidden.join(', ')}`)
        }
        if (state === 'registration' && orient === 'landscape') {
          const colors = await page.locator('a.comp-shape').evaluateAll((links) =>
            links.map((link) => getComputedStyle(link).backgroundColor))
          if (new Set(colors).size !== 6) throw Error(`Missing or duplicate ink in ${theme}`)
          for (const color of colors) {
            const rgb = color.match(/[\d.]+/g).map(Number)
            if (contrastRatio(rgb, [255, 255, 255]) < GROUND_CONTRAST_FLOOR) {
              throw Error(`Low contrast on the white poster in ${theme}: ${color}`)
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
    IMPACT + 0.55, REFLOW - 0.10, REFLOW + 0.43, REFLOW + 0.81,
    TURN_SECONDS - 0.46, TURN_SECONDS - 0.08,
  ].map((seconds) => Math.round(seconds * 1000))
  // Freeze time while screenshots are written. Even on a busy machine
  // this samples the short impact and the initial tug at the same times.
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const pairs = [
    ['circles', 'blocks'], ['blocks', 'burst'], ['burst', 'vortex'],
    ['vortex', 'arch'], ['arch', 'proofstrips'], ['proofstrips', 'circles'],
    ['quarters', 'vortex'], ['swatches', 'blocks'],
    ['registration', 'bloom'], ['bloom', 'slant'],
    ['registration', 'tide'], ['tide', 'bloom'],
    ['bloom', 'fan'], ['fan', 'eclipse'], ['eclipse', 'alpine'],
    ['alpine', 'weave'], ['weave', 'bowls'], ['bowls', 'rays'],
    ['rays', 'chevrons'], ['chevrons', 'balance'], ['balance', 'orbit'],
    ['orbit', 'jazz'], ['jazz', 'steps'], ['steps', 'registration'],
    ['registration', 'cat'], ['cat', 'jupiter'], ['jupiter', 'skyline'],
    ['skyline', 'earth'], ['earth', 'pup'], ['pup', 'dawn'], ['dawn', 'sail'],
    ['sail', 'icegiants'], ['icegiants', 'alpine'], ['alpine', 'mars'], ['mars', 'steps'],
  ]
  const rand = rng(SEED)
  for (const state of pairs.flat()) {
    if (!STATES.includes(state)) throw Error(`Missing poster layout ${state}`)
  }
  for (const orient of ['landscape', 'portrait']) {
    await page.setViewportSize(ORIENTS[orient])
    await page.goto(`${BASE}/?harness=1`, { waitUntil: 'networkidle' })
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
      const theme = THEMES[Math.floor(rand() * THEMES.length)]
      await page.evaluate(([name, ink]) => {
        const el = document.querySelector('.comp')
        // Check the first still frame. A later screenshot can miss a fade
        // from transparent when CSS takes over from the SVG.
        window.__compHandoff = null
        const observer = new MutationObserver(() => {
          if (el.hasAttribute('data-turning')) return
          observer.disconnect()
          const links = [...el.querySelectorAll('a.comp-shape')]
          window.__compHandoff = links.length === 6 && links.every((link) => {
            const style = getComputedStyle(link)
            return style.backgroundColor.startsWith('rgb(') && style.opacity === '1'
          })
        })
        observer.observe(el, { attributes: true, attributeFilter: ['data-turning'] })
        window.__comp.setState(name, ink)
      }, [b, theme])
      let impact
      for (let s = 0; s < SAMPLES.length; s += 1) {
        await page.clock.runFor(SAMPLES[s] - (SAMPLES[s - 1] ?? 0))
        if (s === 1) {
          // Project each slice's origin, not the corners of a rotated
          // bounding rectangle. All six axes must meet at stage centre.
          await page.waitForFunction(() => {
            const faces = [...document.querySelectorAll('.comp-slice path[pointer-events]')]
            const stage = document.querySelector('.comp__stage').getBoundingClientRect()
            return faces.length === 6 && faces.every((face) => {
              const { e, f } = face.getScreenCTM()
              return face.getTotalLength() > 0 &&
                Math.abs(e - stage.x - stage.width / 2) < 1 &&
                Math.abs(f - stage.y - stage.height / 2) < 1
            })
          }, null, { timeout: 1000 })
        }
        if (s === 3) {
          const spray = await page.locator('.comp-spray').evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('d')))
          if (spray.length !== 6 || spray.some((d) => !d || /NaN|Infinity/.test(d))) {
            throw Error(`Missing paint at ${orient} ${a}->${b}`)
          }
        }
        if (s === 4 || s === 5) {
          // Drops and the sheet must stick in screen space. Only the
          // secondary drip paths are allowed to grow during this hold.
          const stamp = await page.locator('.comp-slice').evaluateAll(slices =>
            slices.map(slice => ['path[pointer-events]', '.comp-spray'].map(selector => {
              const path = slice.querySelector(selector)
              const { a, b, c, d, e, f } = path.getScreenCTM()
              const data = path.getAttribute('d')
              return [a, b, c, d, e, f, selector === '.comp-spray' ? data : data.split('Z')[0]]
            })))
          if (s === 4) impact = JSON.stringify(stamp)
          else if (JSON.stringify(stamp) !== impact) throw Error(`Sliding paint at ${orient} ${a}->${b}`)
        }
        if (s === 5) {
          // A run is a second closed subpath on the clickable colour.
          const faces = await page.locator('.comp-slice path[pointer-events]').evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('d')))
          if (faces.length !== 6 || faces.some((d) => !d?.includes('ZM'))) {
            throw Error(`Paint reformed before it could drip at ${orient} ${a}->${b}`)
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
  // all live poster inks, including the poster-only palettes, on white.
  await page.setViewportSize(ORIENTS.landscape)
  await page.goto(`${BASE}/?harness=1&state=registration`, { waitUntil: 'networkidle' })
  const rows = await page.evaluate(
    ({ themes, families, steps }) => {
      const root = document.documentElement
      const probe = document.createElement('div')
      probe.style.cssText = 'position:fixed;left:-9999px;width:10px;height:10px'
      document.body.appendChild(probe)
      const read = (cssVar) => {
        probe.style.background = `var(${cssVar})`
        const c = getComputedStyle(probe).backgroundColor
        const m = c.match(/[\d.]+/g).map(Number)
        return [m[0], m[1], m[2]]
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
  // Coverage proof — run the seeded walk + palette bag N steps, report visit
  // counts (evidence the whole matrix gets traversed, no starvation).
  const graph = buildTransitionGraph()
  const STEPS = 900
  const walk = walkCoverage(graph, SEED, STEPS)
  const bag = bagCoverage(THEMES, SEED, STEPS)
  const walkVals = Object.values(walk)
  const bagVals = Object.values(bag)
  const report = {
    seed: SEED, steps: STEPS,
    stateVisits: walk, stateMin: Math.min(...walkVals), stateMax: Math.max(...walkVals),
    themeVisits: bag, themeMin: Math.min(...bagVals), themeMax: Math.max(...bagVals),
    neighbors: Object.fromEntries(Object.entries(graph).map(([k, v]) => [k, v.length])),
  }
  await writeFile(join(OUT, 'coverage.json'), JSON.stringify(report, null, 2))
  process.stdout.write(
    `  V coverage (seed=${SEED}, ${STEPS} steps): states ${report.stateMin}-${report.stateMax} visits, ` +
      `themes ${report.themeMin}-${report.themeMax}. no starvation=${report.stateMin > 0}\n`,
  )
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
