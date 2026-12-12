# Agent brief — Preston Gray portfolio

Written 2026-12-12 for an agent joining this project cold. Read this, then
`CLAUDE.md` in the repo root (the operating manual; it wins where the two
disagree on code mechanics). You should not need anything else to start.

## 1. What this is

The portfolio site of Preston Gray, a designer and developer in Colorado who
builds websites, print pieces and small systems for small businesses, mostly
independent pharmacies. The site sells that work to business owners.

- **Live:** https://preston-gray.com
- **Repo:** https://github.com/wprestong-designs/preston-gray-portfolio (public)
- **Host:** Cloudflare Pages, project `preston-gray-portfolio`. It builds and
  deploys the `main` branch on every push.
- **Owner and only approver:** Preston. He is not a developer by trade; write
  to him in plain language and show him things on localhost.

## 2. Stack and layout

Vite 8, React 19, `motion/react` (Framer Motion) for animation. Node 24. No
router: four static HTML entries, each with its own script.

| Route | Entry | What it is |
|---|---|---|
| `/` | `index.html` → `src/main.jsx` → `App.jsx` | The poster homepage: six geometric shapes that cycle layouts and colour themes. Each shape is a project. Clicking one grows it into a full-screen case study ("proof overlay"). About, Index and Contact are also overlays on this page. |
| `/work/` | `work/index.html` → `src/work.js` | Plain-spoken index of the work |
| `/small-business/` | `small-business/index.html` → `src/small-business.js` | Services page written for owners |
| `/colophon/` | `colophon/index.html` → `src/colophon.js` | How the site is made |
| `/styleguide/` | dev only, never built | Design-system proof sheet |

Key files:

- `src/data/projects.js` — every project: copy, media, brand tokens, live
  links. Project ids: `summit`, `ourco`, `bristol`, `pinnacle`, `prosource`,
  `fieldintel`.
- `src/components/Poster.jsx`, `CompositionHero.jsx`,
  `composition-geometry.js` — the poster and its shape cycle.
- `src/components/PosterIntro.jsx` — the once-per-session intro clip (a
  Blender render of the shapes dropping into place; pipeline in
  `scripts/intro/`).
- `src/components/ProjectOverlay.jsx`, `ProofMedia.jsx` — the case studies.
- `src/components/ContactLayer.jsx` — the contact form (Web3Forms).
- `src/styles/tokens.css` — the only file allowed to contain hex colours.
- `src/App.css`, `src/work.css`, `src/small-business.css` — styles.
- `Media/` — raw uploads. `src/assets/` — processed web files that ship.
- `scripts/` — capture, encode and visual-test tooling.

Commands: `npm install`, `npm run dev` (http://localhost:5173),
`npm run build`, `npm run lint`.

## 3. Rules that are not negotiable

1. **`main` is production. Never merge or push to `main` unless Preston says
   so in his own words for that change.** Work on a feature branch, push the
   branch freely.
2. **Start every run** with `git fetch`, then merge `origin/main` into your
   branch (merge, never rebase). Preston uploads raw assets to `main` through
   the GitHub website, so it moves.
3. **History was rewritten on 2026-12-12** to remove old files. Clone fresh.
   Never push from a clone made before that date; it would bring the files
   back. Never rewrite history yourself.
4. **CRM data safety.** The "Custom CRM" project shows a real internal tool.
   No CRM image or clip may appear without a visible DEMO / SAMPLE DATA badge
   in the frame. CRM captures come only from the fictional demo
   (`scripts/compass-capture.mjs`), never from the real app. CRM video stays
   `crmVerified:false` (shown as a still) until Preston has checked the badge.
   If you cannot get demo access, stop and ask; do not improvise.
5. **Copy is Preston's.** Do not change wording on `/work/`, in any proof, or
   on `/small-business/` without his approval. If you must add a string, mark
   it as a draft (`captionDraft: true` for captions) and list it in your
   handoff. Layout fixes around the words are fine.
6. **No new motion, shapes, layouts or redesigns** beyond what a task asks for.
7. **Never re-enable Netlify builds.** The old Netlify site is stopped.
8. **Contact form key.** `VITE_WEB3FORMS_KEY` is inlined at build time. Any
   change to it must be set in Cloudflare's environment variables before the
   build that ships it. The form must POST `FormData`, never JSON (JSON is
   blocked by the provider). Never submit the live form as a test without
   asking.
9. **Prosource never gets a live link** anywhere on the site. It is shown as
   in progress.
10. **Internal id `fieldintel` stays.** The project is displayed as "Custom
    CRM"; do not rename the id, tokens or anchors.
11. **Never screen-record.** Media is shot by the scripts in `scripts/`.
12. **No secrets or real patient, prescriber or customer data** in the repo,
    in screenshots, or in anything you write. The repo is public.

## 4. Design rules

**Colour.** Two systems that must not mix:

- Site-owned surfaces (poster, headers, index, chrome) use the eight-theme
  "Memphis" system: `data-theme` on the surface, role tokens only (`--lead`,
  `--pop-2`, and so on).
- Client surfaces (proof overlays, `/work/` cards) use each client's real
  brand colours as fixed `--proof-*` / `--{project}-*` tokens. These never go
  inside a `[data-theme]` block and are never re-mapped.
- A shape that is hovered or opened floods with its project's fixed brand
  colour, so the shape and the overlay read as one object.
- Full reasoning: `90s-geometric-color-system-strategy.md`.

**Shape grammar.** Strokes 2/3/4px. Hard shadows 4/6px with zero blur.
Rotations snap to ±8/15/45°. Corners are square or full pill. 8pt grid.

**Motion.** Framer Motion only. No `clip-path` morphs; shapes morph through
`border-radius` and `rotate`. Use the existing timings and add no others:

- Open (shape grows into overlay): 0.5s, `cubic-bezier(0.32, 0.72, 0, 1)`.
- Close: 1.0s linear (values in `motion-tune.js`).
- Idle cycle: spring `{stiffness: 50, damping: 17}`, 45ms stagger, 3s dwell.
- Small things: fades 0.2s, hover 0.25s, press 0.15s.
- Reduced motion: the big transitions become instant but end in the same
  place and colour.

**Access.** Tap targets at least 44px. Inputs at least 16px type. Keyboard,
screen-reader and reduced-motion behaviour ship with the feature, not later.

**Taste.** Preston dislikes anything that looks machine-made or templated.
No orphans: no heading or line ending in one or two stray words, no button or
card stranded alone on a row. Proof panels hold one browser frame (plus an
optional phone) so stills are at least 720px wide on a 1440 screen.

## 5. How to check your work

- `npm run lint` and `npm run build` must pass.
- Look at the change yourself in a browser at desktop and phone widths; check
  the console for errors.
- After anything that could affect the poster's rendering, run the visual
  harness with the dev server up and keep it green:
  `BASE_URL=http://localhost:5173 SEED=1 node scripts/visual-matrix.mjs`
  (needs Playwright: `npm i --no-save playwright`). The known baseline prints
  "45/240 fills below 1.5:1 vs ground" and exits 0.
- Say plainly what you tested and what you could not.

## 6. How to hand work back

Preston reviews on localhost, not on preview links. End every handoff with
these three commands and the exact pages and interactions to look at:

```bash
cd ~/Projects/preston-gray-portfolio
```

```bash
git checkout <your-branch>
```

```bash
npm run dev
```

Lead with what changed and what he needs to decide. Keep it short. List any
draft wording you added. Do not ask him to check things you could have
checked yourself.

## 7. Where things stand (2026-12-12)

**Live on `main`:** client-ready fixes, centred poster headline, proof end
panel, the Blender intro, contact email `w.preston.gray@gmail.com`, the
reshot Custom CRM stills with demo badges, and the phase 3 copy pass (merged
2026-12-12; `docs/copy-worksheet-phase3.md` records what Preston approved):
Summit described as a full-service independent pharmacy, Ourco added to the
`/small-business/` proof grid, the `/small-business/` closing button a real
email link, the `/work/` Ourco line updated, three captions reworded.

**Copy status:** every caption and line now on the site is approved. No
`captionDraft` flags remain. Anything new you write starts as a draft.

**Nothing is waiting to merge.** All earlier feature branches are merged;
start new work on a fresh branch from `main`.

**Open, needs Preston:**

- Three Custom CRM clips still show as stills until he verifies the badge.
- `www.preston-gray.com` still points at the old host and fails TLS.
- The domain has no mail records; there is no `hello@` mailbox.
- `Media/Screenshots/IMG_5444.heic` may carry location data; he has not
  decided whether to remove it.
- The intro has not been tested in real Safari, on a real iPhone, in Low
  Power Mode, or with VoiceOver.
- The security policy header (`public/_headers`) is report-only.
- A GitHub Support request is needed to clear the pre-rewrite commits.

**Backlog:**

- **Phase C:** five new poster compositions (roster 13 → 18). Method and
  source files are described in `CLAUDE.md` and `docs/T-pass-20260704.md`.
- Old docs (`docs/release-notes-v2.md`, `docs/cloudflare-migration.md`,
  `.env.example`) still mention the retired `hello@` address.
- Tags `v2.0.0` and `v2.1.0` no longer build as they stand (media removed in
  the history rewrite).

## 8. Further reading, in order of usefulness

1. `CLAUDE.md` — operating manual.
2. `site-copy-draft-v1.md` — copy rulebook and registers.
3. `90s-geometric-color-system-strategy.md` — colour and shape law.
4. `docs/reshoot-report-20261114.md` — how project media is shot and encoded.
5. `docs/cloudflare-migration.md` — hosting history and what is left.
6. `scripts/intro/` — the intro render pipeline (Blender 5.3, headless).
