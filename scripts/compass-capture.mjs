/*
 * Compass (Custom CRM proof) capture — FICTIONAL DEMO ONLY (2026-11-14).
 *
 *   COMPASS_STORE=<demo store dir> node scripts/compass-capture.mjs [--only name,name]
 *
 * Never points at the hosted app. Start Compass's synthetic pilot demo first
 * (from the compass-hosted worktree: `zsh apps/compass/scripts/pilot-demo.sh`):
 * fictional offices ("Directory Office NN", Example Street), fictional
 * prescribers/reps, synthetic visit notes, throwaway temp store. The demo's
 * generated password is read from <store>/credentials.txt and never printed.
 *
 * CRM HARD RULE: every frame carries a visible "DEMO · SAMPLE DATA" badge,
 * injected into the app bar at capture time. Assets still stay
 * crmVerified:false until Preston checks them.
 *
 * Output: stills → /Media/reshoot/stills/*.png, clip frames →
 * /Media/reshoot/frames/<name>/ (encode with scripts/process-media.mjs).
 * Shots marked `webp` also write their src/assets/shots/*.webp derivatives.
 * The notes shot adds SYNTHETIC notes to the throwaway demo store (never the
 * hosted app); the visit-logging shot fills the Log visit sheet but never saves.
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const ORIGIN = 'http://127.0.0.1:4386'
const STORE = process.env.COMPASS_STORE
if (!STORE) throw Error('Set COMPASS_STORE to the pilot demo store directory')
const PASSWORD = fs.readFileSync(path.join(STORE, 'credentials.txt'), 'utf8').split(': ')[1].trim()
const OUT = path.resolve('Media/reshoot')
const FPS = 30

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

const SHOTS = [
  { name: 'crm-today-desktop', user: 'taylor', vp: 'desktop', go: 'Home', day: '13', kind: 'still' },
  { name: 'crm-week-mobile', user: 'taylor', vp: 'mobile', go: 'Home', kind: 'days', days: ['9', '10', '11', '12', '13'], hold: 2 },
  { name: 'crm-analytics-scroll-desktop', user: 'manager', vp: 'desktop', go: 'Analytics', kind: 'scroll', seconds: 8 },
  { name: 'crm-reports-desktop', user: 'taylor', vp: 'desktop', go: 'My reports', kind: 'still' },
  { name: 'crm-team-desktop', user: 'manager', vp: 'desktop', go: 'Team', click: 'This week', kind: 'still' },
  // Complete-proofs pass (2026-11-14)
  { name: 'crm-accounts-scroll-desktop', user: 'taylor', vp: 'desktop', go: 'Accounts', kind: 'scroll', seconds: 10 },
  { name: 'crm-office-desktop', user: 'taylor', vp: 'desktop', go: 'Accounts', openText: 'Open profile', openNth: 1, kind: 'still' },
  // CRM recapture pass (2026-12-12): the gaps from docs/recapture-list-20260704.md.
  // Stills only (no ffmpeg this round); `webp` encodes the src/assets/shots derivatives.
  // Territory map: the demo has no Google Maps browser key (and outside requests stay
  // blocked), so the map reads "Map not available". Closest current equivalent: the
  // Route page's territory coverage (stops + My coverage areas and weeks).
  { name: 'crm-coverage-desktop', user: 'taylor', vp: 'desktop', go: 'Route', day: '10', kind: 'still', webp: true,
    prep: async (page) => {
      await tryClick(page.getByText('Areas and weeks', { exact: true }))
      await scrollTextTo(page, 'My coverage', 462)
    } },
  // Field visit logging on a phone: the Log visit sheet, filled in but NEVER saved.
  { name: 'crm-logvisit-mobile', user: 'taylor', vp: 'mobile', go: 'Home', day: '11', kind: 'still', webp: true,
    prep: async (page) => {
      await page.getByRole('button', { name: 'Log visit', exact: true }).first().click({ timeout: 5000 })
      await page.waitForTimeout(1000)
      await tryClick(page.getByRole('button', { name: 'Staff conversation', exact: true }))
      await page.getByPlaceholder(/^What was discussed/).fill('Synthetic visit: dropped off the new price sheet; manager wants a lunch slot.')
      await page.evaluate(() => document.activeElement?.blur())
    } },
  // Analytics on a phone (manager): More → Analytics. The app-bar title is too long
  // for the badge here, so it runs as a full-width strip under the app bar, in the
  // empty gap above the page's first row (covers no text at the top of the page).
  { name: 'crm-analytics-mobile', user: 'manager', vp: 'mobile', go: 'Home', kind: 'still', webp: true, badge: 'strip',
    prep: async (page) => {
      await page.getByRole('button', { name: /^More$/ }).first().click({ timeout: 5000 })
      await page.waitForTimeout(600)
      await page.getByText(/^Analytics/).locator('visible=true').first().click({ timeout: 5000 })
      await page.waitForTimeout(1500)
    } },
  // Field notes, populated: an office's Notes tab. The demo seeds no office notes, so
  // SYNTHETIC notes are added through the UI into the throwaway demo store first.
  { name: 'crm-notes-desktop', user: 'taylor', vp: 'desktop', go: 'Accounts', kind: 'still', webp: true,
    prep: async (page) => {
      await tryClick(page.getByRole('button', { name: 'List', exact: true }))
      await page.getByPlaceholder(/^Office, provider/).fill('Directory Office 12')
      await page.waitForTimeout(1200)
      await page.getByText('Open profile', { exact: true }).first().click({ timeout: 5000 })
      await page.waitForTimeout(1500)
      const tab = page.getByRole('tab', { name: /^Notes/ }).or(page.getByRole('button', { name: /^Notes/ })).first()
      await tab.click()
      await page.waitForTimeout(1000)
      // Idempotent on a re-run against the same demo store: add only the missing ones.
      const have = parseInt((await tab.innerText()).match(/\d+/)?.[0] ?? '0', 10)
      for (const n of SYNTHETIC_NOTES.slice(have)) {
        await page.getByRole('button', { name: /^\+?\s*Note$/ }).locator('visible=true').first().click()
        await page.waitForTimeout(800)
        // Scope to the open sheet: the topic names also label the list behind it.
        const sheet = page.getByText('New note', { exact: true }).locator('xpath=ancestor::*[.//textarea][1]')
        await sheet.getByLabel(/^Title/).fill(n.title)
        await sheet.getByText(n.topic, { exact: true }).click()
        await sheet.getByPlaceholder(/^Write it for the next rep/).fill(n.note)
        if (n.pin) await sheet.getByText('Pin to the top of this office').click()
        await sheet.getByRole('button', { name: 'Save note', exact: true }).click()
        await page.waitForTimeout(1200)
      }
      // Saving opens the note itself: go back to the list, then open the full list
      // so the note text shows, not just the topic counts.
      await tryClick(page.getByRole('button', { name: /^‹?\s*Notes$/ }).locator('visible=true'))
      await page.waitForTimeout(800)
      await tryClick(page.getByText('All notes', { exact: true }))
      await page.waitForTimeout(1000)
      await page.evaluate(() => scrollTo(0, 0))
    } },
]

// Obviously fictional office notes for the notes shot (no people, no patient info).
const SYNTHETIC_NOTES = [
  { title: 'Drop-offs before 10 am', topic: 'Ordering and process', pin: true,
    note: 'Synthetic note: the front desk takes drop-offs before 10 am. After that, leave them with the office manager.' },
  { title: 'Park behind the building', topic: 'Access and parking',
    note: 'Synthetic note: visitor parking is behind the building. The side door opens at 8:30.' },
  { title: 'Staff lunch on Thursdays', topic: 'Lunch and events',
    note: 'Synthetic note: staff lunches run on Thursdays. Book two weeks out.' },
  { title: 'Email before a visit', topic: 'People and preferences',
    note: 'Synthetic note: the office manager likes a short email the day before a visit.' },
]

// Scroll so the first element whose text is exactly `text` sits `y` px from the top
// (Playwright locators pierce the app's shadow roots; querySelectorAll does not).
const scrollTextTo = async (page, text, y) => {
  const box = await page.getByText(text, { exact: true }).first().boundingBox()
  if (box) await page.evaluate((dy) => scrollBy(0, dy), box.y - y)
  await page.waitForTimeout(500)
}

const BADGE_CSS = `
  #pg-demo-badge {
    position: fixed; z-index: 2147483647; top: 9px; left: 50%; transform: translateX(-50%);
    font: 700 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .08em;
    color: #1d1d1b; background: #ffd666; border: 2px solid #1d1d1b; padding: 6px 10px;
    pointer-events: none; white-space: nowrap;
  }
  @media (max-width: 600px) { #pg-demo-badge { top: 13px; left: 106px; transform: none; font-size: 9px; padding: 5px 6px; } }
  /* strip: a slim full-width band right under the app bar, in the empty gap above the page */
  @media (max-width: 600px) { #pg-demo-badge.pg-strip { top: 48px; left: 0; right: 0; transform: none; text-align: center; font-size: 10px; padding: 3px 0; border-width: 2px 0; } }
  * { caret-color: transparent !important; }
`

const tryClick = async (loc) => {
  try {
    await loc.first().click({ timeout: 3000 })
    return true
  } catch {
    return false
  }
}

async function open(browser, shot) {
  const ctx = await browser.newContext(VIEWPORTS[shot.vp])
  // Belt and braces: this context may only ever reach the local demo.
  await ctx.route('**/*', (r) => (r.request().url().startsWith(ORIGIN) ? r.continue() : r.abort()))
  const page = await ctx.newPage()
  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle' })
  await page.fill('#si-e', `${shot.user}@compass.local`)
  await page.fill('#si-p', PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForSelector('#si-e', { state: 'detached', timeout: 30000 })
  await page.waitForTimeout(2000)
  await tryClick(page.getByRole('button', { name: /close|dismiss|×/i }))
  await tryClick(page.getByRole('button', { name: 'Not now' }))
  if (shot.go !== 'Home') {
    const re = new RegExp('^' + shot.go)
    ;(await tryClick(page.getByRole('link', { name: re }))) ||
      (await tryClick(page.getByRole('button', { name: re }))) ||
      (await tryClick(page.getByText(shot.go, { exact: true })))
  }
  if (shot.day) await tryClick(page.getByText(shot.day, { exact: true }))
  if (shot.click) await tryClick(page.getByRole('button', { name: shot.click }))
  if (shot.openText) {
    await page.getByText(shot.openText, { exact: true }).nth(shot.openNth ?? 0).click({ timeout: 5000 })
    await page.waitForTimeout(1500)
  }
  if (shot.prep) await shot.prep(page)
  await page.waitForLoadState('networkidle')
  await page.addStyleTag({ content: BADGE_CSS })
  await page.evaluate((strip) => {
    const b = document.createElement('div')
    b.id = 'pg-demo-badge'
    if (strip) b.className = 'pg-strip'
    b.textContent = 'DEMO · SAMPLE DATA'
    document.body.appendChild(b)
  }, shot.badge === 'strip')
  await page.waitForTimeout(1500)
  return { ctx, page }
}

const frameDir = (name) => {
  const dir = path.join(OUT, 'frames', name)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  return dir
}
const frame = (page, dir, i) =>
  page.screenshot({ path: path.join(dir, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 })
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/* WebP derivatives for src/assets/shots, encoded by Chromium itself (canvas
   toDataURL, no new dependency): desktop 2880 → 1920w; phone 780w (native 2x)
   + 480w. ProofMedia's intrinsicSize reads these sizes from the file names. */
const WEBP_QUALITY = 0.82
const SHOTS_DIR = path.resolve('src/assets/shots')
async function encodeWebp(png, name) {
  const widths = name.endsWith('-mobile') ? { '': 780, '-480w': 480 } : { '': 1920 }
  const page = await browser.newPage()
  const src = 'data:image/png;base64,' + fs.readFileSync(png).toString('base64')
  for (const [suffix, w] of Object.entries(widths)) {
    const url = await page.evaluate(
      async ([s, width, q]) => {
        const img = new Image()
        img.src = s
        await img.decode()
        const c = document.createElement('canvas')
        c.width = width
        c.height = Math.round((img.naturalHeight * width) / img.naturalWidth)
        const g = c.getContext('2d')
        g.imageSmoothingQuality = 'high'
        g.drawImage(img, 0, 0, c.width, c.height)
        return c.toDataURL('image/webp', q)
      },
      [src, w, WEBP_QUALITY],
    )
    const out = path.join(SHOTS_DIR, `${name}${suffix}.webp`)
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'))
    console.log('webp', path.relative(process.cwd(), out), fs.statSync(out).size)
  }
  await page.close()
}

const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
fs.mkdirSync(path.join(OUT, 'stills'), { recursive: true })
const browser = await chromium.launch()
for (const shot of SHOTS.filter((s) => !only || only.includes(s.name))) {
  const { ctx, page } = await open(browser, shot)
  if (shot.kind === 'still') {
    const png = path.join(OUT, 'stills', `${shot.name}.png`)
    await page.screenshot({ path: png })
    if (shot.webp) await encodeWebp(png, shot.name)
  } else if (shot.kind === 'scroll') {
    const dir = frameDir(shot.name)
    const frames = shot.seconds * FPS
    const hold = Math.round(0.8 * FPS)
    const maxY = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    for (let i = 0; i < frames; i++) {
      const x = Math.min(1, Math.max(0, (i - hold) / (frames - 2 * hold - 1)))
      await page.evaluate((y) => {
        scrollTo(0, y)
        return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }, Math.round(ease(x) * maxY))
      await frame(page, dir, i)
    }
  } else if (shot.kind === 'days') {
    // The week, day by day: tap each weekday on the strip, hold it. The UI
    // switches instantly, so one screenshot per day is repeated for the hold.
    const dir = frameDir(shot.name)
    let i = 0
    for (const d of shot.days) {
      await tryClick(page.getByText(d, { exact: true }))
      await page.waitForTimeout(900)
      const first = path.join(dir, `f${String(i).padStart(4, '0')}.jpg`)
      await frame(page, dir, i++)
      for (let k = 1; k < shot.hold * FPS; k++) fs.copyFileSync(first, path.join(dir, `f${String(i++).padStart(4, '0')}.jpg`))
    }
  }
  await ctx.close()
  console.log(shot.kind, shot.name)
}
await browser.close()
