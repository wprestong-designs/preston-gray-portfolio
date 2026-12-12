#!/usr/bin/env node
/*
 * DOM reference for the intro's last frame: the live poster's opening state
 * (registration × memphis) captured at 2× from the dev harness: the stage
 * rectangle plus the clip's bleed on every side (the wrapper's gutters show
 * the shapes' overhang, so the clip covers them too).
 *
 *   BASE_URL=http://localhost:5186 node scripts/intro/capture-reference.mjs <outDir> [geometry.json]
 *
 * Writes <outDir>/dom-landscape.png ((1200+2B)×(600+2B) design px at 2×) and
 * dom-portrait.png. B = the JSON's per-orientation `bleed` (0 without a JSON).
 * Everything outside the stage wrapper is hidden so headline/cue/labels can't
 * bleed into the reference; the wrapper is pinned to the stage size at (B, B)
 * with overflow visible, so the fit scale is exactly 1 (DPR 2 → 1 design px =
 * 2 device px) and the overhang paints into the margin.
 */
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://localhost:5186'
const OUT = resolve(process.argv[2] ?? 'scratchpad/intro')
mkdirSync(OUT, { recursive: true })
const GEO = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : null

const SIZES = {
  landscape: { stage: [1200, 600], viewport: { width: 1600, height: 1000 } },
  portrait: { stage: [600, 1040], viewport: { width: 700, height: 1300 } },
}

const browser = await chromium.launch()
for (const [name, { stage, viewport }] of Object.entries(SIZES)) {
  const B = GEO?.orientations[name].bleed ?? 0
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/?harness=1&state=registration&theme=memphis`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.comp--poster .comp__stage-wrap')
  await page.addStyleTag({
    content: `
      html, body { background: #fff !important; }
      body * { visibility: hidden !important; }
      .comp--poster .comp__stage-wrap, .comp--poster .comp__stage-wrap * { visibility: visible !important; }
      .comp--poster .comp__stage-wrap {
        position: fixed !important; inset: auto !important; left: ${B}px !important; top: ${B}px !important;
        overflow: visible !important;
        width: ${stage[0]}px !important; height: ${stage[1]}px !important; z-index: 99999;
      }
      *, *::before, *::after { transition: none !important; animation: none !important; cursor: none !important; }`,
  })
  await page.mouse.move(viewport.width - 1, viewport.height - 1)
  await page.waitForTimeout(2500) // ResizeObserver refit + any settle
  const info = await page.evaluate(() => {
    const wrap = document.querySelector('.comp--poster .comp__stage-wrap')
    const st = wrap.querySelector('.comp__stage')
    return {
      wrap: wrap.getBoundingClientRect().toJSON(),
      transform: getComputedStyle(st).transform,
      shapes: [...wrap.querySelectorAll('.comp-shape')].map((s) => ({
        cls: s.className,
        bg: getComputedStyle(s).backgroundColor,
        r: getComputedStyle(s).borderRadius,
        z: getComputedStyle(s).zIndex,
        box: s.getBoundingClientRect().toJSON(),
      })),
    }
  })
  console.log(name, JSON.stringify(info, null, 1))
  await page.screenshot({
    path: `${OUT}/dom-${name}.png`,
    clip: { x: 0, y: 0, width: stage[0] + 2 * B, height: stage[1] + 2 * B },
  })
  await ctx.close()
}
await browser.close()
