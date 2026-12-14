/*
 * Poster homepage (R1) — the composition IS the page. Full viewport,
 * no page scroll; wordmark and utilities live in the contain-fit
 * letterbox corners.
 *
 * Phase 2 (client-ready): the one-sentence h1 is now VISIBLE, set in the
 * letterbox furniture so it can never sit on a shape (the bands are
 * outside the cropped stage wrapper — a structural exclusion, like the
 * mobile header band). Three placements were built for review; dev can
 * compare them with ?pos=a|b|c, production renders HEADLINE_POS only.
 *   a — slug line in the bottom letterbox band (mobile: a paper foot band)
 *   b — under the wordmark in the header
 *   c — ink slug block hanging from the poster's bottom-left corner
 *
 * The bottom band keeps the interaction cue visible. Only the motion
 * pause/play control remembers its state for the session.
 *
 * "Index" opens the permanently-mounted IndexLayer (R4); its open state
 * lives in the overlay context so the composition pauses its cycle.
 */
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import CompositionHero from './CompositionHero.jsx'
import { useProofOverlay } from '../context/overlay-context.js'

/* The shipped headline placement (see the header comment). */
const HEADLINE_POS = 'a'
const HEADLINE_POSITIONS = ['a', 'b', 'c']
// Dev-only placement override — unreachable (and tree-shaken) in builds.
function devHeadlinePos() {
  const q = new URLSearchParams(window.location.search).get('pos')
  return HEADLINE_POSITIONS.includes(q) ? q : null
}

const STOP_KEY = 'pg:poster-motion-stopped'
const readFlag = (key) => {
  try {
    return window.sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
const writeFlag = (key, on) => {
  try {
    if (on) window.sessionStorage.setItem(key, '1')
    else window.sessionStorage.removeItem(key)
  } catch {
    /* storage blocked — the choice just lasts for this page view */
  }
}

const INTRO_KEY = 'pg:poster-intro-seen'
const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* The pre-rendered intro (PosterIntro.jsx) — decided synchronously in the
   first render, so the finished poster never flashes before it. Plays on the
   first homepage view of a session only; never under reduced motion, a deep
   link that opens an overlay, or the dev harness/composer. Dev only:
   ?intro=1 forces it every load, ?intro=0 suppresses it. */
function shouldPlayIntro() {
  // The movie has an opaque white background. At night start on the live art.
  if (document.documentElement.hasAttribute('data-night')) return false
  try {
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search)
      if (params.get('harness') === '1' || params.get('compose') === '1') return false
      const force = params.get('intro')
      if (force === '0') return false
      if (force === '1') return !prefersReducedMotion()
    }
    const hash = window.location.hash
    if (hash.startsWith('#proof-') || hash === '#contact') return false
    if (prefersReducedMotion()) return false
    return window.sessionStorage.getItem(INTRO_KEY) !== '1'
  } catch {
    return false // storage blocked: skip rather than replay every load
  }
}

/* The headline — the exact sentence that used to be sr-only. */
function Headline({ pos }) {
  return (
    <h1 className={`poster__headline poster__headline--${pos}`}>
      I help small businesses look and sound as good as the work they do.
    </h1>
  )
}

export default function Poster() {
  const { layerOpen, setLayerOpen, contactOpen, setContactOpen, open } = useProofOverlay()
  const indexBtnRef = useRef(null)
  const reducedMotion = useReducedMotion()
  const pos = import.meta.env.DEV ? (devHeadlinePos() ?? HEADLINE_POS) : HEADLINE_POS

  const [finePointer] = useState(
    () => window.matchMedia('(hover: hover) and (pointer: fine)').matches,
  )

  // Motion stop (WCAG 2.2.2): stops the cycle until resumed; session-sticky.
  const [motionStopped, setMotionStopped] = useState(() => readFlag(STOP_KEY))
  // Pre-rendered intro (PosterIntro.jsx): decided in the first render so the
  // finished poster never flashes first. Pause during the intro skips it and
  // leaves the cycle stopped.
  const [introOn, setIntroOn] = useState(shouldPlayIntro)
  const [introSkip, setIntroSkip] = useState(false)
  // The session is marked when the intro starts, whatever happens to it next.
  useEffect(() => {
    if (introOn) writeFlag(INTRO_KEY, true)
  }, [introOn])
  const toggleMotion = () => {
    if (introOn) setIntroSkip(true)
    const next = !motionStopped
    setMotionStopped(next)
    writeFlag(STOP_KEY, next)
  }

  return (
    <section className="poster" data-headline={pos} aria-label="Preston Gray — selected work">
      {pos !== 'b' && <Headline pos={pos} />}

      {/* U1: one header wrapper. Desktop: display:contents — the brand
          and utils keep their absolute corner positions. Mobile (≤700px):
          the wrapper becomes a real paper band above the stage, so the
          corners can never collide at narrow widths. */}
      <header className="poster__chrome">
        {/* X4: the wordmark IS the About door — it morphs into the About
            overlay like the shapes do (static morph-source child, same
            pattern as the composition). Real href for AT/new-tab. */}
        <a
          className="poster__brand"
          href="/#proof-about"
          aria-label="About Preston"
          onClick={(e) => {
            e.preventDefault()
            open('about', 'brand:about', e.currentTarget)
          }}
        >
          <motion.span
            className="comp-morph-source"
            aria-hidden="true"
            layoutId="proof-brand-about"
          />
          Preston
          <span className="poster__brand-dot" aria-hidden="true" />
          Gray
        </a>

        {pos === 'b' && <Headline pos={pos} />}

        <nav className="poster__utils" aria-label="Site utilities">
          <button
            ref={indexBtnRef}
            id="index-util"
            type="button"
            className="poster__util"
            aria-haspopup="dialog"
            aria-expanded={layerOpen}
            aria-controls="index-layer"
            onClick={() => setLayerOpen(true)}
          >
            Index
          </button>
          {/* N2: About promoted to the header on all viewports (was wordmark-
              only). Order INDEX · ABOUT · FOR BUSINESS OWNERS · CONTACT —
              identity before offer before intake. Opens the same overlay; no
              layoutId here, so it arrives via the no-origin fade. */}
          <button
            type="button"
            className="poster__util"
            aria-haspopup="dialog"
            onClick={(e) => open('about', 'util:about', e.currentTarget)}
          >
            About
          </button>
          {/* P7: the owner-facing services page gets a front-door util —
              same label as the IndexLayer row and /work/ nav on purpose */}
          <a className="poster__util" href="/small-business/">
            For business owners
          </a>
          {/* Workstream C: Contact opens the job-ticket layer (all contact
              affordances route to the one form path). */}
          <button
            id="contact-util"
            type="button"
            className="poster__util"
            aria-haspopup="dialog"
            aria-expanded={contactOpen}
            aria-controls="contact-layer"
            onClick={() => setContactOpen(true)}
          >
            Contact
          </button>
        </nav>
      </header>

      <CompositionHero
        poster
        stopped={motionStopped}
        intro={introOn}
        introSkip={introSkip}
        onIntroDone={() => setIntroOn(false)}
      />

      {/* The cue stays in the same band as the visitor explores the artwork. */}
      <div className="poster__band">
        <p className="poster__cue">
          <span className="poster__cue-start">
            {finePointer ? 'Click any color to see my work' : 'Tap any color to preview a project'}
          </span>
          <span className="poster__cue-open">Tap again to open the project</span>
          <span className="poster__cue-key">Press Enter to open the project</span>
        </p>
        {/* The cycle is already static under reduced motion — no control */}
        {!reducedMotion && (
          <button
            type="button"
            className="poster__util poster__motion"
            onClick={toggleMotion}
          >
            <span
              className={`poster__motion-glyph poster__motion-glyph--${motionStopped ? 'play' : 'pause'}`}
              aria-hidden="true"
            />
            <span className="poster__motion-text">{motionStopped ? 'Play' : 'Pause'}</span>
            <span className="sr-only"> poster animation</span>
          </button>
        )}
      </div>
    </section>
  )
}
