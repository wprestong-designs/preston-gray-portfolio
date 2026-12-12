#!/usr/bin/env node
/*
 * Contact sheet of a rendered frame sequence (review aid, not shipped).
 *
 *   node scripts/intro/contact-sheet.mjs <framesDir> <out.png> [count=12] [first=1] [last=60]
 *
 * Lays out `count` evenly spaced frames (always including first and last)
 * in a grid with frame numbers, via Playwright rendering a local HTML page.
 */
import { chromium } from 'playwright'
import { readdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [dirArg, outArg, countArg = '12', firstArg = '1', lastArg = '60'] = process.argv.slice(2)
if (!dirArg || !outArg) throw new Error('usage: contact-sheet.mjs <framesDir> <out.png> [count] [first] [last]')
const dir = resolve(dirArg)
const count = Number(countArg)
const first = Number(firstArg)
const last = Number(lastArg)
const have = new Set(readdirSync(dir).filter((f) => /^f_\d{4}\.png$/.test(f)))
const picks = [...new Set(Array.from({ length: count }, (_, i) => Math.round(first + ((last - first) * i) / (count - 1))))]
const files = picks.map((n) => ({ n, f: `f_${String(n).padStart(4, '0')}.png` })).filter((p) => have.has(p.f))

const portrait = dir.includes('portrait')
const cols = portrait ? 6 : 4
const cellW = portrait ? 260 : 440
const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; background: #2b2b2b; font: 600 15px/1 ui-monospace, Menlo, monospace; color: #eee; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, ${cellW}px); gap: 14px; padding: 16px; width: max-content; }
  figure { margin: 0; } img { display: block; width: ${cellW}px; outline: 1px solid #555; }
  figcaption { padding: 6px 0 0; }
</style><div class="grid">${files
  .map((p) => `<figure><img src="${pathToFileURL(join(dir, p.f))}"><figcaption>frame ${p.n} · ${((p.n - 1) / 30).toFixed(2)}s</figcaption></figure>`)
  .join('')}</div>`
const htmlPath = `${resolve(outArg)}.html`
writeFileSync(htmlPath, html)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 })
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' })
await page.locator('.grid').screenshot({ path: resolve(outArg) })
await browser.close()
console.log(`wrote ${resolve(outArg)} (${files.length} frames: ${files.map((p) => p.n).join(', ')})`)
