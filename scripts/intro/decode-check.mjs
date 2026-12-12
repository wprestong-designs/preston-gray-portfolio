#!/usr/bin/env node
/*
 * Decode the LAST frame of an encoded intro clip in a real browser and measure
 * how far the decoded colours drift from the token hex (input for designing
 * the video -> DOM swap).
 *
 *   [BROWSER=chrome|webkit] node scripts/intro/decode-check.mjs \
 *       <clip.mp4|webm> <final.png> <geometry.json> <orientation> [outPng]
 *
 * Plays the clip to the end (headless Chromium does not repaint a paused video
 * after a seek) and on `ended` measures two things:
 *   painted : a screenshot of the <video> element = what the page shows
 *             (the number that matters for the swap)
 *   canvas  : drawImage(video) readback (the decoder output, no compositor)
 * Per fill: mean RGB over pixels that are exactly that token in the lossless
 * final frame (6 px in from any edge), its delta from the token, and max |Δ|.
 * Default browser is installed Google Chrome (Playwright's Chromium has no
 * H.264).
 */
import { chromium, webkit } from 'playwright'
import { readFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'

const [clip, finalPng, geoPath, orientation, outPng] = process.argv.slice(2)
if (!orientation) throw new Error('usage: decode-check.mjs <clip> <final.png> <geometry.json> <orientation> [outPng]')
const G = JSON.parse(readFileSync(geoPath, 'utf8'))
const fills = [
  ...G.orientations[orientation].shapes.map((s) => ({ id: s.id, hex: s.color })),
  { id: 'ground', hex: G.ground },
]
const b64 = (p) => readFileSync(p).toString('base64')
const mime = extname(clip) === '.webm' ? 'video/webm' : 'video/mp4'
const which = process.env.BROWSER ?? 'chrome'

const browser = which === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 2600, height: 2200 }, deviceScaleFactor: 1 })
await page.setContent(`<body style="margin:0;background:#000">
  <video id="v" muted playsinline preload="auto" style="display:block"></video></body>`)

// in-page helpers: pixel grab + per-fill stats vs the lossless reference
await page.evaluate(() => {
  window.grab = (src, W, H) => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(src, 0, 0, W, H)
    return g.getImageData(0, 0, W, H).data
  }
  window.stats = (dec, ref, W, H, fills) => {
    const R = 6
    const same = (i, j) => ref[i] === ref[j] && ref[i + 1] === ref[j + 1] && ref[i + 2] === ref[j + 2]
    const hexRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
    const out = {}
    for (const f of fills) out[f.id] = { hex: f.hex, want: hexRgb(f.hex), n: 0, sum: [0, 0, 0], max: 0 }
    let flatMax = 0
    for (let y = R; y < H - R; y++) {
      for (let x = R; x < W - R; x++) {
        const i = (y * W + x) * 4
        if (!same(i, i - R * 4) || !same(i, i + R * 4) || !same(i, i - R * W * 4) || !same(i, i + R * W * 4)) continue
        for (let c = 0; c < 3; c++) flatMax = Math.max(flatMax, Math.abs(dec[i + c] - ref[i + c]))
        for (const f of fills) {
          const o = out[f.id]
          if (ref[i] !== o.want[0] || ref[i + 1] !== o.want[1] || ref[i + 2] !== o.want[2]) continue
          o.n++
          for (let c = 0; c < 3; c++) {
            o.sum[c] += dec[i + c]
            o.max = Math.max(o.max, Math.abs(dec[i + c] - o.want[c]))
          }
        }
      }
    }
    for (const o of Object.values(out)) {
      o.mean = o.sum.map((s) => (o.n ? Math.round((s / o.n) * 10) / 10 : null))
      o.delta = o.mean.map((m, c) => (m == null ? null : Math.round((m - o.want[c]) * 10) / 10))
      delete o.sum
    }
    return { flatMax, out }
  }
  window.loadImg = async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  }
})

const played = await page.evaluate(
  async ({ clipB64, mime, pngB64, fills }) => {
    const v = document.getElementById('v')
    const blob = await (await fetch(`data:${mime};base64,${clipB64}`)).blob()
    v.src = URL.createObjectURL(blob)
    await new Promise((ok, no) => {
      v.onloadeddata = ok
      v.onerror = () => no(new Error('video error ' + v.error?.code))
    })
    const W = v.videoWidth
    const H = v.videoHeight
    v.style.width = `${W}px`
    v.style.height = `${H}px`
    await v.play()
    await new Promise((ok) => (v.onended = ok))
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
    window.REF = window.grab(await window.loadImg(`data:image/png;base64,${pngB64}`), W, H)
    const canvas = window.stats(window.grab(v, W, H), window.REF, W, H, fills)
    return { W, H, duration: v.duration, currentTime: v.currentTime, canvas }
  },
  { clipB64: b64(clip), mime, pngB64: b64(finalPng), fills },
)
const shot = await page.locator('#v').screenshot(outPng ? { path: resolve(outPng) } : {})
const painted = await page.evaluate(
  async ({ shotB64, W, H, fills }) =>
    window.stats(window.grab(await window.loadImg(`data:image/png;base64,${shotB64}`), W, H), window.REF, W, H, fills),
  { shotB64: shot.toString('base64'), W: played.W, H: played.H, fills },
)
await browser.close()

console.log(`${clip} [${which}]: ${played.W}x${played.H}, ended at ${played.currentTime.toFixed(3)}s / ${played.duration.toFixed(3)}s`)
for (const [label, s] of [['painted', painted], ['canvas', played.canvas]]) {
  console.log(`  ${label}: flat-interior max |Δ| vs lossless final ${s.flatMax}`)
  for (const [id, o] of Object.entries(s.out)) {
    console.log(
      `    ${id.padEnd(10)} ${o.hex}  mean rgb(${o.mean.join(', ')})  Δ (${o.delta.join(', ')})  max |Δ| ${o.max}`,
    )
  }
}
