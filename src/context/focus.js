/*
 * focusWhenReady — move focus once the target can actually take it.
 *
 * Layers flip `visibility` through Framer on the NEXT frame, and <main>'s
 * `inert` only lifts once React commits the close — a synchronous .focus()
 * in either window silently lands on <body>. Same fix as
 * OverlayProvider.finalizeClose (defer a frame), but retried for a few
 * frames because the visibility flip can trail the commit by more than one.
 *
 * `pick` is called every frame and returns the element to focus (so a
 * caller can prefer one target and fall back to another once the first
 * proves unfocusable). Returns a cancel function.
 */
const MAX_FRAMES = 30

export function focusWhenReady(pick) {
  let frame = 0
  let raf = 0
  const tick = () => {
    const el = pick()
    if (el) {
      el.focus?.()
      if (document.activeElement === el) return
    }
    frame += 1
    if (frame < MAX_FRAMES) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

/* True when `el` is in the DOM and not inside an inert subtree. */
export function canFocus(el) {
  return Boolean(el?.isConnected && !el.closest('[inert]'))
}
