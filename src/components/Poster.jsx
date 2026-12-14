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
import { useCallback, useEffect, useRef, useState } from 'react'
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

const INTRO_KEY = 'pg:orbit-intro-seen'
const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// On the first visit, fly into the live Orbit illustration. The review
// link can replay the entrance without clearing the visitor’s session.
function shouldPlayIntro() {
  const hash = window.location.hash
  if (hash.startsWith('#proof-') || hash === '#contact' || prefersReducedMotion() || readFlag(STOP_KEY)) return false
  if (import.meta.env.DEV || import.meta.env.VITE_REVIEW_MODE === '1') {
    const params = new URLSearchParams(window.location.search)
    if (params.has('harness') || params.has('compose') || params.has('showcase')) return false
    if (params.has('intro')) return params.get('intro') === '1'
  }
  try {
    return window.sessionStorage.getItem(INTRO_KEY) !== '1'
  } catch {
    return false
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
  const [introOn, setIntroOn] = useState(shouldPlayIntro)
  const finishIntro = useCallback(() => setIntroOn(false), [])
  useEffect(() => {
    if (introOn) writeFlag(INTRO_KEY, true)
  }, [introOn])
  const toggleMotion = () => {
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
        onIntroDone={finishIntro}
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
