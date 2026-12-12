/*
 * OverlayProvider — state for the full-viewport project overlay.
 *
 * Origins carry STATIC layoutIds (V1b: proof-shape-<id> / proof-row-<id>);
 * originKey just tells the overlay which partner to morph from, so open
 * is a single commit — no two-step rAF dance (motion binds layoutId at
 * mount, so conditionally flipping an id on never registered). Close keeps
 * originKey alive through the exit morph; finalizeClose (fired by
 * AnimatePresence onExitComplete) clears it, restores scroll, and returns
 * focus to the origin — the ORIGINAL origin even after next-proof hops.
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { OverlayContext } from './overlay-context.js'
import { motionTune } from '../components/motion-tune.js'
import { canFocus, focusWhenReady } from './focus.js'

export function OverlayProvider({ children }) {
  const [openId, setOpenId] = useState(null)
  // Phase A: the id whose overlay is EXITING. Stays set from close() until the
  // exit animation completes (finalizeClose), so the poster can keep that shape
  // frozen + brand-visible while the layoutId handoff shrinks the panel back
  // into it — close = open played backward.
  const [closingId, setClosingId] = useState(null)
  const openIdRef = useRef(null)
  const [originKey, setOriginKey] = useState(null)
  // R4: the index layer's open state lives here so the composition can
  // pause its cycle while ANY layer is up
  const [layerOpen, setLayerOpen] = useState(false)
  // Workstream C: the contact (job-ticket) layer — same treatment, so the
  // poster cycle pauses under it too.
  const [contactOpen, setContactOpen] = useState(false)
  const originElRef = useRef(null)
  const scrollYRef = useRef(0)
  // X1/T3: the origin's baked-letterform rect, measured at open — the
  // overlay's monument title FLIPs from it. Null when the origin has no
  // .comp-type (rows, wordmark) or on hash arrivals → title fades instead.
  const typeRectRef = useRef(null)

  const open = useCallback((id, key, el) => {
    originElRef.current = el ?? null
    scrollYRef.current = window.scrollY
    typeRectRef.current =
      el?.querySelector?.('.comp-type')?.getBoundingClientRect() ?? null
    openIdRef.current = id
    setClosingId(null)
    setOriginKey(key)
    setOpenId(id)
  }, [])

  const jumpTo = useCallback((id) => {
    openIdRef.current = id
    setOpenId(id)
  }, [])

  const close = useCallback(() => {
    // Already closing (e.g. ESC pressed again during the exit): a second
    // close would clear closingId mid-animation.
    if (openIdRef.current === null) return
    setClosingId(openIdRef.current)
    openIdRef.current = null
    setOpenId(null)
  }, [])

  const finalizeClose = useCallback(() => {
    // §2 resumeHold: the shape has LANDED (exit animation done). Hold its brand
    // + the paused cycle for resumeHold ms, THEN release colour + resume.
    const hold = Math.max(0, motionTune.resumeHold)
    if (hold > 0) setTimeout(() => setClosingId(null), hold)
    else setClosingId(null)
    setOriginKey(null)
    window.scrollTo(0, scrollYRef.current)
    // B1c: hash-arrival overlays have no origin element — land focus on
    // the Index utility, the poster's "you are here" landmark, instead of
    // letting it fall to body. Deferred one frame: onExitComplete can fire
    // while #root is still inert (inert elements silently refuse focus —
    // probe caught focus landing on body).
    const originEl = originElRef.current
    originElRef.current = null
    typeRectRef.current = null
    // B: when a proof's end panel hands off to the job ticket, focus belongs
    // in the ticket, not back on the poster shape the proof was opened from.
    // (The layer is open iff it isn't inert — read from the DOM so this
    // callback stays stable.)
    const contactLayer = document.getElementById('contact-layer')
    if (contactLayer && !contactLayer.hasAttribute('inert')) {
      // The ticket opened while the overlay
      // exited; #root was inert until now, so its own focus attempt gave
      // up. Land on the ticket's close control (its standard first stop).
      focusWhenReady(() => {
        const el = document.querySelector('#contact-layer .contact-layer__close')
        return canFocus(el) ? el : null
      })
      return
    }
    requestAnimationFrame(() => {
      if (originEl?.isConnected) originEl.focus?.()
      else document.getElementById('index-util')?.focus()
    })
  }, [])

  const value = useMemo(
    () => ({
      openId,
      closingId,
      originKey,
      scrollYRef,
      typeRectRef,
      originElRef,
      open,
      jumpTo,
      close,
      finalizeClose,
      layerOpen,
      setLayerOpen,
      contactOpen,
      setContactOpen,
    }),
    [openId, closingId, originKey, open, jumpTo, close, finalizeClose, layerOpen, contactOpen],
  )

  return <OverlayContext.Provider value={value}>{children}</OverlayContext.Provider>
}
