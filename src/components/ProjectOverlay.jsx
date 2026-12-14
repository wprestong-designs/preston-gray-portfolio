/*
 * Project overlay (spec §C + G1) — a layer, not a route.
 *
 * - The BACKDROP is the morph element: it shares layoutId with the origin
 *   shape/row and grows into the viewport; content fades in after.
 * - Panels are data-driven from projects.js (typed array, 4–6 per proof).
 * - Vertical scroll drives a horizontal track (useScroll → translateX on a
 *   sticky viewport). Not wheel-hijacking: wheel/arrows/PageDown drive the
 *   native vertical scroll of the focusable container.
 * - Media/video activation is derived from scroll progress in horizontal
 *   mode (native lazy is unreliable under the transform) and from an
 *   IntersectionObserver in the vertical stack.
 * - Reduced motion: fade open/close, vertical stack, no autoplay.
 * - role="dialog" aria-modal, page behind is inert, ESC + X close, focus
 *   returns to the origin via OverlayProvider.finalizeClose.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react'
import { aboutOverlay, getProof, projects } from '../data/projects.js'
import { useProofOverlay } from '../context/overlay-context.js'
import ProofMedia from './ProofMedia.jsx'
import Quote from './Quote.jsx'
import { motionTune, closeTransition } from './motion-tune.js'
// N2/Phase B: About photos — taped-photo treatment (.about-portrait CSS).
import prestonPortrait from '../assets/preston-portrait.jpg'
import prestonPortraitSm from '../assets/preston-portrait-300.jpg'
import machuPicchu from '../assets/machu-picchu.jpg'
import machuPicchuSm from '../assets/machu-picchu-480.jpg'

/* W1b — expand/collapse pacing knob. A deliberate ~500ms ease reads
   calmer than the default spring for a viewport-scale morph; swap in a
   spring by replacing the object (e.g. { type: 'spring', stiffness: 140,
   damping: 26 }). Drives the backdrop's shared-element travel AND its
   border-radius interpolation (same element — spec W1b-3).
   D0 note: deliberately NOT slowed with the composition's 1s pacing —
   opening answers a click and stays snappy. This is the knob if Preston
   disagrees after feeling it. */
const EXPAND_TRANSITION = { type: 'tween', duration: 0.5, ease: [0.32, 0.72, 0, 1] }
/* Content never waits forever if a layout-completion callback is missed
   (belt over braces — e.g. a zero-distance morph). */
const EXPAND_FALLBACK_MS = 900
/* P1.4 (oneshot): triangle deco on the statement panel — the triangle
   vocabulary enters as accents, not a polygon state (see the stub in
   composition-geometry.js). Reversible: set to 'none'. */
const MONUMENT_DECO = 'triangle' // 'triangle' | 'none'

/* U2/P4 — scroll-scrubbed geometric wipes between panels.
   'clip' = clip-path front scrubbed by inter-panel progress (reversible,
   no timed animation). 'fade' = the profiled fallback: same element,
   opacity scrub instead of clip (flip this knob if clip janks on weak
   CPUs — see audit-report for the profile). */
const WIPE_MODE = 'clip' // 'clip' | 'fade'
/* Default seam rotation when a panel doesn't declare `wipe:` in data —
   the three geometries echo the composition vocabulary. */
const WIPE_ROTATION = ['diagonal', 'half-circle', 'quarter-round']
/* How far (in vw) a wipe front sweeps back over the outgoing panel */
const WIPE_BLEED_VW = 40

/* B — the end-of-proof controls. The only new words the merged end panel
   needs; everything else on it is existing proof copy. */
// DRAFT COPY — Preston to approve (rendered "Next proof — Ourco")
const NEXT_PROOF_LABEL = 'Next project'
// DRAFT COPY — Preston to approve (reuses the Contact layer's own title)
const CONTACT_PROMPT_LABEL = 'Discuss a similar project'

/* B — one end panel per proof. The data keeps its two closing panels
   ('points' then 'end'; proof copy is frozen), but they RENDER as one:
   the points ride into the end panel, which also carries the next proof
   and the contact prompt. Proofs without an 'end' panel (About) pass
   through untouched. */
function storyPanels(proof) {
  if (!proof.panels.some((p) => p.type === 'end')) return proof.panels
  const pts = proof.panels.find((p) => p.type === 'points')
  return proof.panels
    // A review-only clip has no public placeholder. Omit empty slides too.
    .map((p) => p.type === 'media'
      ? { ...p, items: p.items.filter((item) => item.crmVerified !== false) }
      : p)
    .filter((p) => p.type !== 'points' && (p.type !== 'media' || p.items.length))
    .map((p) =>
      p.type === 'end' ? { ...p, points: pts?.points ?? [], label: pts?.label } : p,
    )
}

/* Catalogue order, wrapping back to the first project */
function nextProofOf(id) {
  const i = projects.findIndex((p) => p.id === id)
  return i === -1 ? null : projects[(i + 1) % projects.length]
}

/* Per-panel surface (P7): the statement keeps the DEEP FLOOD (the brand
   anchor); later panels cycle the project's REAL brand surfaces from
   projects.js palette (each an AA-verified bg/fg pair — see the palette
   block in index.css, incl. the single-fg-polarity wipe law). About has
   no palette → stays cream end to end. */
function computeSurfaces(proof, panels) {
  const steps = proof.palette?.surfaces
  if (!steps?.length) return panels.map(() => null)
  let k = 0
  return panels.map((panel, i) => {
    if (i === 0 || panel.type === 'statement') return null
    const step = steps[k % steps.length]
    const surface = {
      bg: step.bg,
      fg: step.fg,
      wipe: panel.wipe ?? WIPE_ROTATION[k % WIPE_ROTATION.length],
    }
    k += 1
    return surface
  })
}

/* P6 review fix: viewport metrics are CACHED at module scope and updated
   by one resize listener — the per-scroll-frame transforms below were
   reading window.innerWidth/Height (forced-layout list) up to ~16× per
   frame across the wipe layers. */
let VW = typeof window === 'undefined' ? 1200 : window.innerWidth
let VH = typeof window === 'undefined' ? 800 : window.innerHeight
if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    VW = window.innerWidth
    VH = window.innerHeight
  })
}

/* The wipe front, as a clip-path string. Element box = one cell plus the
   left bleed; p ∈ [0,1] is the seam's viewport crossing. All arithmetic
   lives here so geometries stay declarative in data. */
function clipFor(geometry, p) {
  const vw = VW
  const vh = VH
  const bleed = (WIPE_BLEED_VW / 100) * vw
  const width = bleed + vw
  const seamPct = (bleed / width) * 100
  const f = seamPct * (1 - p) // front position, % of element
  if (geometry === 'half-circle') {
    const frontX = (f / 100) * width
    const r = vh * 0.28
    const cy = vh / 2
    return `path('M ${frontX} 0 L ${frontX} ${cy - r} A ${r} ${r} 0 0 0 ${frontX} ${cy + r} L ${frontX} ${vh} L ${width} ${vh} L ${width} 0 Z')`
  }
  if (geometry === 'quarter-round') {
    return `inset(0% 0% 0% ${f}% round ${vh * 0.45}px 0 0 0)`
  }
  // diagonal — the 39° print-bar angle family
  return `polygon(${f + 7}% 0%, 100% 0%, 100% 100%, ${f - 7}% 100%)`
}

/* Which cell's surface is PAINTED at viewport point (x, y) on the
   horizontal track — the same front geometry as clipFor, solved for the
   left edge at height y. Later cells (and their wipes) paint over earlier
   ones, so the answer is the last cell whose visible left edge is ≤ x.
   The floating chrome uses this so the label and the close each take the
   fg of the surface actually beneath them (the old "cell under viewport
   centre" rule left the corner label dark-on-dark for half a viewport of
   every transition). */
function surfaceIndexAt(x, y, offsets, translate, surfaces) {
  const bleed = (WIPE_BLEED_VW / 100) * VW
  const width = bleed + VW
  const seamPct = (bleed / width) * 100
  let idx = 0
  for (let i = 0; i < offsets.length; i++) {
    const cellLeft = offsets[i] - translate
    let start = cellLeft
    const s = surfaces[i]
    if (s && WIPE_MODE === 'clip') {
      const p = Math.min(1, Math.max(0, (VW - cellLeft) / VW))
      const f = seamPct * (1 - p)
      const elemLeft = cellLeft - bleed
      const frontX = elemLeft + (f / 100) * width
      let edge
      if (s.wipe === 'half-circle') {
        // straight front outside the central notch; the chrome band sits
        // well above it (notch spans VH/2 ± 0.28·VH)
        edge = frontX
      } else if (s.wipe === 'quarter-round') {
        const r = VH * 0.45
        edge = y < r ? frontX + r - Math.sqrt(r * r - (r - y) ** 2) : frontX
      } else {
        edge = elemLeft + ((f + 7 - 14 * (y / VH)) / 100) * width
      }
      start = Math.min(start, edge)
    }
    if (x >= start) idx = i
  }
  return idx
}

/* One wipe layer per surfaced cell (a component so the derived motion
   value hook stays out of the render loop). Reads the measured cell
   offset lazily — offsets settle after the track measurement effect. */
function WipeBg({ scrollYProgress, travel, getOffset, surface, mode }) {
  const clipPath = useTransform(scrollYProgress, (v) => {
    if (mode !== 'clip') return 'none'
    const translate = v * travel
    const p = Math.min(1, Math.max(0, (translate - (getOffset() - VW)) / VW))
    return clipFor(surface.wipe, p)
  })
  const opacity = useTransform(scrollYProgress, (v) => {
    if (mode !== 'fade') return 1
    const translate = v * travel
    return Math.min(1, Math.max(0, (translate - (getOffset() - VW)) / VW))
  })
  return (
    <motion.div
      className="ov-wipe"
      aria-hidden="true"
      style={{ background: surface.bg, clipPath, opacity }}
    />
  )
}

/* A-pass: minimal About photo — just the image (no plate, tape, mat, keyline, or
   shadow). Slight tilt for the pasted-in feel; reduced-motion flattens it. */
function AboutPhoto({ variant, wide, ...img }) {
  return (
    <figure className={`about-photo about-photo--${variant}`}>
      <img
        className={`about-photo__img${wide ? ' about-photo__img--wide' : ''}`}
        loading="lazy"
        {...img}
      />
    </figure>
  )
}

function CopyLink({ id }) {
  const [result, setResult] = useState('')
  const url = new URL('/#proof-' + id, location.origin).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setResult('Link copied')
    } catch {
      setResult('manual')
    }
  }
  return result === 'manual'
    ? <input className="ov-address" aria-label="Project address" readOnly value={url} onFocus={e => e.target.select()} />
    : <button type="button" className="ov-copy" aria-live="polite" onClick={copy}>{result || 'Copy link'}</button>
}

export default function ProjectOverlay() {
  const { openId, closingId, originKey, scrollYRef, typeRectRef, close, jumpTo, setContactOpen } =
    useProofOverlay()
  const reducedMotion = useReducedMotion()
  // X-pass fix: keep rendering the LAST proof while openId goes null —
  // AnimatePresence preserves this component for its exit, but a null
  // openId made `proof` null and the render returned null, vaporizing the
  // tree before any exit animation could run (close was a hard cut,
  // probe-verified). displayId survives the close.
  const [displayId, setDisplayId] = useState(openId)
  if (openId !== null && openId !== displayId) setDisplayId(openId)
  const isAbout = displayId === 'about'
  // Phase A: this overlay is the one closing → content fades out first.
  const isClosing = closingId === displayId
  const proof = isAbout ? aboutOverlay : getProof(displayId)

  const finePointer = useMemo(
    () => window.matchMedia('(pointer: fine)').matches,
    [],
  )
  // Narrow and short windows use the scrollable stack, including on resize.
  const [wideViewport, setWideViewport] = useState(() =>
    window.matchMedia('(min-width: 960px) and (min-height: 660px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 960px) and (min-height: 660px)')
    const onChange = () => setWideViewport(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  // About v3 scrolls vertically (interleaved beats), so it never takes the
  // horizontal runway — even on a wide fine-pointer desktop. Proofs are unchanged.
  const horizontal = finePointer && !reducedMotion && wideViewport && !isAbout
  const morph = !reducedMotion && !!originKey
  // V1b: origin identities are static and distinct — "shape:summit" →
  // the shape's permanent layoutId "proof-shape-summit", "row:summit" →
  // the row field's "proof-row-summit". The backdrop picks its partner
  // here; layoutId is never assigned conditionally to a mounted element
  // (motion binds layoutId at mount — a flipped-on id never registers).
  const originLayoutId = originKey ? `proof-${originKey.replace(':', '-')}` : null

  const panels = useMemo(() => (proof ? storyPanels(proof) : []), [proof])
  const panelCount = proof ? panels.length : 1

  const scrollerRef = useRef(null)
  const closeBtnRef = useRef(null)
  const stackRefs = useRef([])
  const [activePanel, setActivePanel] = useState(0)

  // U2: panel surfaces (bg ramp member + matrix fg + seam geometry).
  // Hook order: must precede the no-proof early return; declared before
  // the scroll handlers that colour the chrome from it.
  const surfaces = useMemo(
    () => (proof ? computeSurfaces(proof, panels) : []),
    [proof, panels],
  )
  // The surface physically UNDER each piece of the floating chrome (label,
  // close). The active panel (45% visible / under viewport centre) is the
  // wrong surface to colour the chrome from — it sits at the top-left and
  // top-right edges, and mid-scroll took the previous panel's fg over the
  // next panel's bg (measured 1.00:1 on phones, 1.57:1 on desktop).
  const labelRef = useRef(null)
  const chromePts = useRef(null) // cached centres; the chrome never moves
  const [chromeIdx, setChromeIdx] = useState({ label: 0, close: 0 })
  const setChrome = (label, close) =>
    setChromeIdx((prev) =>
      prev.label === label && prev.close === close ? prev : { label, close },
    )
  const getChromePts = () => {
    if (!chromePts.current && labelRef.current && closeBtnRef.current) {
      const mid = (el) => {
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      }
      chromePts.current = { label: mid(labelRef.current), close: mid(closeBtnRef.current) }
    }
    return chromePts.current
  }
  useEffect(() => {
    const reset = () => {
      chromePts.current = null
    }
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])

  // W1b: the morphing backdrop stays content-free — panel content mounts
  // when the layout animation ACTUALLY completes (callback below), not on
  // a guessed timer. Fallback keeps hash/fade arrivals and edge cases
  // from waiting forever. State survives next-proof hops (overlay doesn't
  // remount), so hops don't re-hide content.
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setExpanded(true), morph ? EXPAND_FALLBACK_MS : 50)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // X1/T3 — monument title continuity, measured FLIP (chosen over a
  // shared layoutId so the backdrop keeps sole ownership of the projection
  // channel — W1a proved projection fights value-animated elements).
  // Driven by MOTION VALUES jumped pre-paint + an imperative animate():
  // the monument sits inside the panel-swap AnimatePresence whose
  // initial={false} suppresses declarative `initial` on children, so the
  // prop-based FLIP silently no-ops (probe-verified). Motion values are
  // immune to presence semantics. No fragment (rows, wordmark, hash) or
  // reduced motion → fade in place, no travel.
  const monumentRef = useRef(null)
  // Render-safe "captured at mount" value (refs can't be read in render)
  const [initialOpenId] = useState(openId)
  const [flipFrom, setFlipFrom] = useState(undefined) // undefined=measuring
  const monX = useMotionValue(0)
  const monY = useMotionValue(0)
  const monScale = useMotionValue(1)
  const monOpacity = useMotionValue(1)
  useLayoutEffect(() => {
    if (flipFrom !== undefined) return
    const frag = typeRectRef.current
    const el = monumentRef.current
    if (!frag || !el || reducedMotion) {
      monOpacity.jump(0) // fade branch: reveal in place
      setFlipFrom(null)
      return
    }
    // P6 review fix (HIGH): a multi-line monument (SUMMIT / PHARMACY) is
    // two line-boxes tall — scaling the WHOLE block to the one-line
    // fragment height halved the glyph size at the handoff. Measure the
    // FIRST LINE for both the scale denominator and the position delta;
    // single-line monuments have no .ov-monument__line and fall through.
    const lineEl = el.querySelector('.ov-monument__line') ?? el
    const r = lineEl.getBoundingClientRect()
    const from = {
      x: frag.x - r.x,
      y: frag.y - r.y,
      scale: frag.height / r.height,
    }
    monX.jump(from.x)
    monY.jump(from.y)
    monScale.jump(from.scale)
    setFlipFrom(from)
  }, [flipFrom, reducedMotion, typeRectRef, monX, monY, monScale, monOpacity])

  useEffect(() => {
    if (flipFrom === undefined) return undefined
    const controls = flipFrom
      ? [
          animate(monX, 0, EXPAND_TRANSITION),
          animate(monY, 0, EXPAND_TRANSITION),
          animate(monScale, 1, EXPAND_TRANSITION),
        ]
      : [animate(monOpacity, 1, { duration: 0.25 })]
    return () => controls.forEach((c) => c.stop())
  }, [flipFrom, monX, monY, monScale, monOpacity])

  // Phase A: CLOSE = OPEN REVERSED. When this overlay is the one closing, the
  // motion values are imperatively driven BACK to the die-cut `from` (the exit
  // prop can't drive style motion-values reliably), so the title shrinks into
  // the fragment as the panel contracts into the shape. Same values, reversed.
  useEffect(() => {
    if (closingId !== displayId || !flipFrom) return undefined
    // §2: the RETURN reads the live tuning store (closeDuration/ease/delay).
    const ct = closeTransition()
    const controls = [
      animate(monX, flipFrom.x, ct),
      animate(monY, flipFrom.y, ct),
      animate(monScale, flipFrom.scale, ct),
      animate(monOpacity, 0, { duration: motionTune.contentFadeOut }),
    ]
    return () => controls.forEach((c) => c.stop())
  }, [closingId, displayId, flipFrom, monX, monY, monScale, monOpacity])

  // Jump (next proof / About): the outgoing monument's exit drives these
  // shared motion values to its exit target (opacity 0, or the FLIP
  // origin), and the measured-FLIP effects above only run for the first
  // proof. So when a jumped-to monument mounts, reset the transform and
  // fade it in place — otherwise the new cover title stays invisible.
  const jumpedRef = useRef(false)
  useEffect(() => {
    if (displayId !== initialOpenId) jumpedRef.current = true
  }, [displayId, initialOpenId])
  const setMonumentEl = useCallback(
    (el) => {
      monumentRef.current = el
      if (!el || !jumpedRef.current) return
      monX.jump(0)
      monY.jump(0)
      monScale.jump(1)
      monOpacity.jump(0)
      animate(monOpacity, 1, { duration: reducedMotion ? 0 : 0.25 })
    },
    [monX, monY, monScale, monOpacity, reducedMotion],
  )

  // Phase A: the origin-rect measurement + collapse proxy are retired — the
  // shared element's morph-source is visible now, so the layout handoff owns a
  // VISIBLE close (open played backward). No explicit exit rect needed.

  // X1/P7: every cell is one viewport wide now, but the runway/progress
  // math stays MEASURED, not unit-counted (travel = track scrollWidth −
  // viewport; the active panel is whichever cell sits under the viewport
  // center) — so any future cell-width change keeps working.
  // B: the track is a STATE ref — after a next-proof hop the new track
  // mounts only once the old one has exited (AnimatePresence mode="wait"),
  // so a displayId-keyed effect measured the outgoing track and left the
  // runway sized for the previous proof's panel count.
  const [trackEl, setTrackEl] = useState(null)
  const [travel, setTravel] = useState(0)
  const cellOffsets = useRef([])
  useLayoutEffect(() => {
    if (!horizontal) return undefined
    const track = trackEl
    if (!track) return undefined
    const measure = () => {
      setTravel(Math.max(0, track.scrollWidth - window.innerWidth))
      cellOffsets.current = Array.from(track.children).map((c) => c.offsetLeft)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(track)
    Array.from(track.children).forEach((c) => ro.observe(c))
    return () => ro.disconnect()
  }, [horizontal, trackEl])

  const { scrollYProgress } = useScroll({ container: scrollerRef })
  const trackX = useTransform(scrollYProgress, [0, 1], [0, -travel])

  // Horizontal mode: active panel = the cell under the viewport center
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!horizontal) return
    const center = v * travel + VW / 2
    const offsets = cellOffsets.current
    let idx = 0
    for (let i = 0; i < offsets.length; i++) {
      if (offsets[i] <= center) idx = i
    }
    setActivePanel((prev) => (prev === idx ? prev : idx))
    // chrome: the surface painted under each piece (wipe fronts included)
    const pts = getChromePts()
    if (pts) {
      const t = v * travel
      setChrome(
        surfaceIndexAt(pts.label.x, pts.label.y, offsets, t, surfaces),
        surfaceIndexAt(pts.close.x, pts.close.y, offsets, t, surfaces),
      )
    }
  })

  // Vertical stack: active panel via IntersectionObserver. Keyed on the
  // mounted stack element (state ref) for the same hop reason as trackEl.
  const [stackEl, setStackEl] = useState(null)
  useEffect(() => {
    if (horizontal) return undefined
    const scroller = scrollerRef.current
    if (!scroller || !stackEl) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActivePanel(Number(entry.target.dataset.panel))
          }
        })
      },
      { root: scroller, threshold: 0.45 },
    )
    Array.from(stackEl.children).forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [horizontal, stackEl])

  // Vertical stack: hit-test the chrome's midline against the panel rects
  // on scroll (rAF-throttled; a handful of rects per frame). Panels are
  // full-width, so label and close always share one surface here.
  useEffect(() => {
    if (horizontal) return undefined
    const scroller = scrollerRef.current
    if (!scroller) return undefined
    let raf = 0
    const update = () => {
      raf = 0
      const line = getChromePts()?.close.y ?? 40
      let idx = 0
      stackRefs.current.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= line) idx = i
      })
      setChrome(idx, idx)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [horizontal, displayId, panelCount])

  // Lock page scroll, inert the page, focus the dialog, listen for ESC
  useEffect(() => {
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    const { style } = document.body
    const prev = { position: style.position, top: style.top, width: style.width }
    style.position = 'fixed'
    style.top = `-${scrollYRef.current}px`
    style.width = '100%'
    closeBtnRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      root?.removeAttribute('inert')
      style.position = prev.position
      style.top = prev.top
      style.width = prev.width
    }
  }, [close, scrollYRef])

  // Next-proof hop: reset the active panel via the documented
  // "adjust state when props change" render-phase pattern.
  const [lastOpenId, setLastOpenId] = useState(displayId)
  if (lastOpenId !== displayId) {
    setLastOpenId(displayId)
    setActivePanel(0)
    setChromeIdx({ label: 0, close: 0 })
  }

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0
  }, [displayId])

  // B: a next-proof hop swaps the content under a still-open dialog; the
  // control that was clicked leaves with the old proof, so focus lands on
  // the dialog's close button (as on open) instead of falling to <body>.
  const focusedIdRef = useRef(displayId)
  useEffect(() => {
    if (focusedIdRef.current === displayId) return
    focusedIdRef.current = displayId
    closeBtnRef.current?.focus()
  }, [displayId])

  if (!proof) return null

  // The FLIP applies only to the origin proof's monument; hopped-to
  // monuments (About via PG-04) enter with the plain fade.
  function discuss(event) {
    event.preventDefault()
    if (!isAbout) history.replaceState({ ...history.state, project: proof.name }, '')
    setContactOpen(true)
    close()
  }

  const monumentFlip = displayId === initialOpenId ? flipFrom : null

  const renderPanel = (panel, i) => {
    const near = Math.abs(i - activePanel) <= 1
    switch (panel.type) {
      case 'statement':
        return (
          <section className={`ov-panel ov-panel--statement${isAbout ? '' : ' ov-cover'}`} key={`s-${i}`}>
            {/* X1/P7: monument title — poster-scale letterforms FITTED to
                the frame (--mon-chars fit math in App.css). Transform
                rides motion values (jumped to the fragment's delta
                pre-paint, then animated to identity — see the FLIP block
                above for why props can't do this here). */}
            <motion.h2
              ref={setMonumentEl}
              className={`ov-monument misregister${Array.isArray(proof.monument) ? ' ov-monument--multi' : ''}`}
              aria-label={proof.name}
              style={{
                x: monX,
                y: monY,
                scale: monScale,
                opacity: monOpacity,
                transformOrigin: 'top left',
                visibility: flipFrom === undefined ? 'hidden' : 'visible',
                // P3.4: ghost slides in (~300ms CSS transition on the
                // registered props) once the expansion lands
                '--ghost-dx': expanded ? '6px' : '0px',
                '--ghost-dy': expanded ? '6px' : '0px',
              }}
              exit={
                monumentFlip
                  ? { ...monumentFlip, transition: EXPAND_TRANSITION }
                  : { opacity: 0, transition: { duration: 0.15 } }
              }
            >
              {/* P1.1: monument accepts a string (one line) or an array
                  (staggered lines — SUMMIT / PHARMACY) */}
              {Array.isArray(proof.monument) ? (
                proof.monument.map((line, li) => (
                  <span
                    key={line}
                    aria-hidden="true"
                    className={`ov-monument__line${li > 0 ? ' ov-monument__line--stagger' : ''}`}
                  >
                    {line}
                  </span>
                ))
              ) : (
                <span aria-hidden="true">{proof.monument ?? proof.name}</span>
              )}
            </motion.h2>
            {!isAbout && (
              <figure className="ov-sample">
                <img src={proof.cover ?? proof.preview} alt={proof.coverAlt ?? `${proof.name} preview`} />
                {proof.id === 'fieldintel' && <figcaption>Demo · Sample data</figcaption>}
              </figure>
            )}
            {isAbout && MONUMENT_DECO === 'triangle' && (
              <span className="ov-tri" aria-hidden="true" />
            )}
            {/* The whisper meta — now in flow BELOW the monument (P7);
                reveals once the expansion lands (W1b) */}
            <motion.div
              className="ov-meta"
              initial={{ opacity: 0 }}
              animate={{ opacity: expanded && !isClosing ? 1 : 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: isClosing ? motionTune.contentFadeOut : 0.3 }}
            >
              {/* About v3: HELLO! monument (above) → solo profile → beat 1 →
                  Machu → beat 2 → mono links. Photos alternate alignment for
                  rhythm; the whole About scrolls (forced out of the runway).
                  Proofs keep the plain kicker + lede (+ dormant testimonial). */}
              {isAbout ? (
                <div className="about-hello">
                  {/* Two independent columns; each flows text → gap → photo, and
                      the photos bottom-align on a level line (desktop). DOM order
                      (col A then col B) IS the mobile reading order: beat 1 →
                      profile → beat 2 → Machu → links. */}
                  <div className="about-hello__col">
                    <p className="ov-lede about-hello__beat about-hello__beat--a">{panel.beats[0]}</p>
                    <AboutPhoto
                      variant="profile"
                      src={prestonPortrait}
                      srcSet={`${prestonPortraitSm} 300w, ${prestonPortrait} 600w`}
                      sizes="(min-width: 780px) 240px, 72vw"
                      width="600"
                      height="750"
                      alt="Preston Gray, in Denver."
                    />
                  </div>
                  <div className="about-hello__col">
                    <p className="ov-lede about-hello__beat about-hello__beat--b">{panel.beats[1]}</p>
                    <AboutPhoto
                      variant="machu"
                      wide
                      src={machuPicchu}
                      srcSet={`${machuPicchuSm} 480w, ${machuPicchu} 900w`}
                      sizes="(min-width: 780px) 360px, 86vw"
                      width="900"
                      height="675"
                      alt="Preston and his wife at Machu Picchu, the Inca ruins and green peaks rising behind them."
                    />
                  </div>
                  <p className="about-bio__links">
                    <a className="ov-mono about-bio__link" href="/work/">Work</a>
                    <a className="ov-mono about-bio__link" href="/#contact" onClick={discuss}>Contact</a>
                    <a className="ov-mono about-bio__link" href="mailto:w.preston.gray@gmail.com">
                      Email
                    </a>
                    <a
                      className="ov-mono about-bio__link"
                      href="https://www.instagram.com/w.preston.gray/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Instagram
                    </a>
                  </p>
                </div>
              ) : (
                <>
                  <p className="ov-mono">{`Project ${proof.index} · ${proof.tag}`}</p>
                  <p className="ov-lede">{panel.statement}</p>
                  <Quote {...proof.quote} />
                </>
              )}
              {!isAbout && (
                <>
                  <div className="ov-actions">
                    <a href="/#contact" className="ov-live" onClick={discuss}>{CONTACT_PROMPT_LABEL}</a>
                    {proof.liveUrl && <a className="ov-external" href={proof.liveUrl} target="_blank" rel="noopener noreferrer">Live site ↗</a>}
                  </div>
                  <div className="ov-tools">
                    <span className="ov-mono">Scroll to explore ↓</span>
                    <CopyLink key={proof.id} id={proof.id} />
                  </div>
                </>
              )}
            </motion.div>
          </section>
        )
      case 'media':
        return (
          <section
            className="ov-panel ov-panel--media"
            data-count={panel.items.length}
            key={`m-${i}`}
          >
            {panel.items.map((item, j) => (
              <ProofMedia
                key={item.src ?? item.poster ?? j}
                item={proof.id === 'fieldintel'
                  ? { ...item, caption: 'Demo · Sample data / ' + item.caption }
                  : item}
                active={i === activePanel}
                near={near}
              />
            ))}
            {/* Y2: the placard — 2–3 sentences in the reading face,
                below the media row. Reading-text rules apply (colorFg on
                the deep flood, AA ≥4.5). */}
            {panel.body && <p className="ov-body">{panel.body}</p>}
            {/* C7: an optional standalone line under the body (Summit provider tools). */}
            {panel.bodyAdd && <p className="ov-body ov-body--add">{panel.bodyAdd}</p>}
          </section>
        )
      case 'points':
        return (
          <section className="ov-panel ov-panel--points" key={`p-${i}`}>
            <p className="ov-mono">{panel.label ?? 'Project highlights'}</p>
            <ul className="ov-points">
              {panel.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        )
      case 'contact':
        return (
          <section className="ov-panel ov-panel--end" key={`c-${i}`}>
            <p className="ov-mono">Contact</p>
            <p className="ov-statement">{panel.statement}</p>
            {/* Workstream C: route to the one job-ticket path. Close the overlay
                (it exits above the contact layer) then open the ticket. */}
            <a
              className="ov-next"
              href="/#contact"
              onClick={(e) => {
                e.preventDefault()
                setContactOpen(true)
                close()
              }}
            >
              Start a job ticket <span aria-hidden="true">&rarr;</span>
            </a>
            {/* P7: the small-business page is the fuller pitch */}
            <a className="ov-about-link" href="/small-business/">
              What I can do for your business{' '}
              <span aria-hidden="true">&rarr;</span>
            </a>
            {/* §H: colophon — small, About only (print-shop tradition). */}
            {isAbout && (
              <a className="ov-about-link" href="/colophon/">
                Colophon — how this site is made{' '}
                <span aria-hidden="true">&rarr;</span>
              </a>
            )}
            {/* X2: same quiet return as the end panel */}
            <button type="button" className="ov-return" onClick={close}>
              <span aria-hidden="true">&larr;&nbsp;</span>Back to browsing
            </button>
          </section>
        )
      case 'end': {
        // B: ONE end panel — the job ticket that closes every proof. Left:
        // the proof's sign-off (kicker, name, "Project highlights"
        // points as numbered line items, the live-site door when there is
        // one). Right: the ticket — next proof (flooded in ITS pinned
        // brand, so the next object is already in view), the contact
        // prompt, and the quiet return. Prosource and the CRM have no
        // liveUrl, so no live door renders for them (data-gated).
        const next = nextProofOf(proof.id)
        return (
          <section
            className="ov-panel ov-panel--fin"
            key={`e-${i}`}
            // the surface this panel sits on — the contact block inverts it
            style={{ '--fin-bg': surfaces[i]?.bg ?? 'var(--ov)' }}
          >
            <div className="ov-fin__sheet">
              <div className="ov-fin__head">
                <p className="ov-mono">{`Project ${proof.index} · ${proof.tag}`}</p>
                {/* the cover's monument again, at sign-off scale — the
                    back cover of the same object (same fit math) */}
                <p className="ov-fin__name">
                  <span className="sr-only">{proof.name}</span>
                  {monLines.map((line) => (
                    <span key={line} className="ov-fin__name-line" aria-hidden="true">
                      {line}
                    </span>
                  ))}
                </p>
              </div>
              <div className="ov-fin__story">
                {panel.points.length > 0 && (
                  <>
                    <h3 className="ov-mono ov-fin__label">
                      {panel.label ?? 'Project highlights'}
                    </h3>
                    <ol className="ov-fin__points">
                      {panel.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ol>
                  </>
                )}
                {proof.liveUrl && (
                  <a
                    className="ov-fin__live"
                    href={proof.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit the live site <span aria-hidden="true">&#8599;</span>
                  </a>
                )}
              </div>
            </div>
            <div className="ov-fin__ticket">
              <a className="ov-fin__row ov-fin__row--contact" href="/#contact" onClick={discuss}>
                {CONTACT_PROMPT_LABEL}
              </a>
              {next && (
                <a
                  className="ov-fin__next"
                  href={`/#proof-${next.id}`}
                  aria-label={`${NEXT_PROOF_LABEL} — ${next.name}`}
                  style={{ '--next-bg': next.color, '--next-fg': next.colorFg }}
                  onClick={(e) => {
                    e.preventDefault()
                    jumpTo(next.id)
                  }}
                >
                  <span className="ov-fin__next-top">
                    <span className="ov-fin__next-kicker">{NEXT_PROOF_LABEL}</span>
                    <span className="ov-fin__next-index" aria-hidden="true">
                      {next.index}
                    </span>
                  </span>
                  <span className="ov-fin__next-foot">
                    <span className="ov-fin__next-name">
                      {next.name}&nbsp;<span aria-hidden="true">&rarr;</span>
                    </span>
                    <span className="ov-fin__next-tag" aria-hidden="true">
                      {next.tag}
                    </span>
                  </span>
                </a>
              )}
              <button type="button" className="ov-fin__row ov-fin__row--return" onClick={close}>
                <span aria-hidden="true">&larr;&nbsp;</span>Back to browsing
              </button>
              {next === projects[0] && (
                <button
                  type="button"
                  className="ov-fin__row ov-fin__row--return"
                  onClick={() => jumpTo('about')}
                >
                  About Preston&nbsp;<span aria-hidden="true">&rarr;</span>
                </button>
              )}
            </div>
          </section>
        )
      }
      default:
        return null
    }
  }

  // P7: the fit math sizes the monument off its longest line
  const monLines = Array.isArray(proof.monument)
    ? proof.monument
    : [proof.monument ?? proof.name]
  const monChars = Math.max(...monLines.map((l) => l.length))

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={isAbout ? proof.name : `Project ${proof.index} — ${proof.name}`}
      style={{
        '--ov': proof.color,
        '--ov-fg': proof.colorFg,
        '--mon-chars': monChars,
        // P3.4/P7: misregistration ghost = the project's PALETTE ghost
        // tone (brand-tuned), falling back to the poster display tone.
        // About has neither → no ghost, by design.
        '--ghost-color': proof.palette?.ghost ?? proof.colorDisplay ?? 'transparent',
      }}
    >
      {morph ? (
        <>
          {/* Phase A: the ONE shared element. The poster shape's morph-source is
              now visible (brand + silhouette), so this backdrop grows FROM a
              rounded brand object on open and — via framer's layout handoff on
              AnimatePresence exit — shrinks back INTO it on close. Close is the
              open played backward, for free: no separate collapse proxy. */}
          <motion.div
            className="overlay__backdrop"
            layoutId={originLayoutId}
            style={{ borderRadius: 0 }}
            // Open = fixed 0.5s DELIBERATE; close (isClosing) reads the tuning
            // store (§2). Reduced motion: instant, still colour/position-truthful.
            transition={
              reducedMotion
                ? { duration: 0 }
                : isClosing
                  ? closeTransition()
                  : EXPAND_TRANSITION
            }
            onLayoutAnimationComplete={() => setExpanded(true)}
          />
        </>
      ) : (
        <motion.div
          className="overlay__backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onAnimationComplete={() => setExpanded(true)}
        />
      )}

      {/* W1b/X1: the wrapper itself never fades — the monument must stay
          visible through the expand and collapse travel. Chrome and meta
          carry their own expanded-gated fades. */}
      <div className="overlay__content">
        <motion.div
          className={`overlay__chrome${horizontal ? '' : ' overlay__chrome--stack'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: expanded ? 1 : 0 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ duration: 0.25 }}
          // P6 review fix (HIGH): the chrome floats over the panels — its
          // fg must follow the surface beneath it (white colorFg on a
          // candy-tint panel measured ~1.5:1). Label and close are coloured
          // separately: on the horizontal track a wipe front can sit
          // between them. Stack mode also paints a band behind the chrome
          // in that surface's bg: content (monument letters, video) scrolls
          // UNDER the fixed label, so the label needs its own surface.
          style={{ '--ov-chrome-bg': surfaces[chromeIdx.close]?.bg ?? 'var(--ov)' }}
        >
          <span
            ref={labelRef}
            className="ov-mono"
            style={{ '--ov-fg': surfaces[chromeIdx.label]?.fg ?? proof.colorFg }}
          >
            {isAbout ? 'About' : `Project ${proof.index}`}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            style={{ '--ov-fg': surfaces[chromeIdx.close]?.fg ?? proof.colorFg }}
            className="overlay__close"
            aria-label="Close project overlay"
            onClick={close}
          >
            &times;
          </button>
        </motion.div>

        <div className="overlay__scroller" ref={scrollerRef} tabIndex={0}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={proof.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              // Slow exit: on close this is the monument's stage — it must
              // survive most of the 500ms collapse travel. Hops share the
              // same crossfade pace.
              exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeIn' } }}
              transition={{ duration: 0.2 }}
            >
              {horizontal ? (
                <div
                  className="overlay__runway"
                  style={{
                    height: `${100 + (travel / Math.max(1, window.innerWidth)) * 100}vh`,
                  }}
                >
                  <div className="overlay__sticky">
                    <motion.div
                      ref={setTrackEl}
                      className="overlay__track"
                      style={{ x: trackX }}
                    >
                      {panels.map((panel, i) => (
                        <div
                          className="overlay__cell"
                          key={`${panel.type}-${i}`}
                          // P6 review fix: surfaced cells paint their own
                          // BASE background — the wipe layer only shapes
                          // the seam, so the deep flood can never show
                          // behind panel text (the diagonal's skew wedge
                          // exposed it for the first ~17% of transit).
                          style={
                            surfaces[i]
                              ? { '--ov-fg': surfaces[i].fg, background: surfaces[i].bg }
                              : undefined
                          }
                        >
                          {/* U2: the geometric wipe — next surface sweeps
                              back over the seam, scrubbed by scroll */}
                          {surfaces[i] && (
                            <WipeBg
                              scrollYProgress={scrollYProgress}
                              travel={travel}
                              getOffset={() => cellOffsets.current[i] ?? 0}
                              surface={surfaces[i]}
                              mode={WIPE_MODE}
                            />
                          )}
                          {renderPanel(panel, i)}
                        </div>
                      ))}
                    </motion.div>
                  </div>
                </div>
              ) : (
                <div className="overlay__stack" ref={setStackEl}>
                  {/* U2 fallback: touch + reduced-motion stacks take the
                      SOLID surface blocks — no wipes, per spec */}
                  {panels.map((panel, i) => (
                    <div
                      key={`${panel.type}-${i}`}
                      data-panel={i}
                      ref={(el) => {
                        stackRefs.current[i] = el
                      }}
                      style={
                        surfaces[i]
                          ? { background: surfaces[i].bg, '--ov-fg': surfaces[i].fg }
                          : undefined
                      }
                    >
                      {renderPanel(panel, i)}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
