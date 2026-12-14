import { animate } from 'motion/react'

const DURATION = 1.65
const DEG = Math.PI / 180
const moons = ['pinnacle', 'prosource', 'stellar']

// A smooth release with a long, quiet deceleration into the exact live pose.
function settle(t, start, end) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return 1 - (1 - x) ** 3 * (1 + 3 * x)
}

function pose(id, piece, stage, t) {
  const cx = stage.w / 2
  const cy = stage.h / 2
  let dx = piece.x + piece.w / 2 - cx
  let dy = piece.y + piece.h / 2 - cy
  let scale = 0.36 + 0.64 * settle(t, 0, 0.78)
  let angle = piece.rot

  const moon = moons.indexOf(id)
  if (moon >= 0) {
    // Trace a foreshortened arc from behind the planet. Normalize to the
    // stage so the same orbit works for a tall phone and a wide monitor.
    const u = settle(t, 0.06 + moon * 0.055, 0.88 + moon * 0.06)
    const a = (1 - u) * 1.95
    const r = 0.1 + 0.9 * u
    const x = dx / cx, y = dy / cy
    dx = cx * r * (x * Math.cos(a) - y * Math.sin(a))
    dy = cy * r * (x * Math.sin(a) + y * Math.cos(a))
    scale = 0.24 + 0.76 * u
  } else if (id === 'fieldintel' || id === 'ourco') {
    // Both halves bank about the planet, including the displaced front
    // half. Moving their centres independently would split the ring.
    const bank = 32 * (1 - settle(t, 0, 0.91))
    angle += bank
    scale = 0.31 + 0.69 * settle(t, 0.025, 0.83)
    const c = Math.cos(bank * DEG), s = Math.sin(bank * DEG)
    const x = dx
    dx = scale * (x * c - dy * s)
    dy = scale * (x * s + dy * c)
  } else {
    // The shadow slides across the face as the planet turns toward us.
    const light = (1 - settle(t, 0, 0.8)) * 1.65
    const x = dx
    dx = scale * (x * Math.cos(light) - dy * Math.sin(light))
    dy = scale * (x * Math.sin(light) + dy * Math.cos(light))
  }

  return 'translate(' + (cx + dx - piece.w / 2) + 'px,' + (cy + dy - piece.h / 2) +
    'px) rotate(' + angle + 'deg) scale(' + scale + ')'
}

// Animate the seven links themselves. No cover layer or duplicate hit areas.
export function playOrbit(root, layout, stage, done) {
  const links = [...root.querySelectorAll('[data-shape]')].map(el => {
    const id = el.dataset.shape
    return { el, id, piece: layout[id] }
  })
  function draw(t) {
    for (const { el, id, piece } of links) {
      el.style.setProperty('--arrival', pose(id, piece, stage, t))
    }
  }
  draw(0)
  const animation = animate(0, 1, {
    duration: DURATION, ease: 'linear', onUpdate: draw, onComplete: done,
  })
  return () => {
    animation.stop()
    for (const { el } of links) el.style.removeProperty('--arrival')
  }
}
