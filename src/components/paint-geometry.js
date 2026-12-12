/*
 * The paint is the project's own face. It starts as a round bead, stretches
 * along its velocity, then the very same contour tightens into the poster.
 * The outline and spray are each one SVG path, regardless of droplet count.
 */
import { makeRng } from './composition-random.js'

export const BURST_SECONDS = 0.19

const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => Math.min(1, Math.max(0, t))
const smooth = (t) => t * t * (3 - 2 * t)
const round = (x) => Math.round(x * 10) / 10

// Six outward throws around an ellipse leave space for all the colours,
// even on a layout where all the shapes share a centre. Match the throws
// to nearby destinations once per turn, avoiding unnecessary crossings.
export function throwsFor(layout, stage, direction) {
  const slots = [
    [-0.42, -0.29], [-0.06, -0.43], [0.36, -0.35],
    [0.46, 0.27], [0.085, 0.47], [-0.36, 0.39],
  ].map(([a, b]) => {
    const [u, v] = stage.w > stage.h ? [a, b] : [b, a]
    return { x: direction * u * stage.w / 2, y: v * stage.h / 2 }
  })
  const costs = Object.entries(layout).filter(([, box]) => box.kind !== 'ornament')
    .map(([id, box]) => ({
      id,
      distances: slots.map(({ x, y }) => Math.hypot(
        box.x + (box.w - stage.w) / 2 - x, box.y + (box.h - stage.h) / 2 - y,
      )),
    }))
  // At most 6! small assignments. Discard a partial match as soon as it
  // costs more than an already complete one.
  let best = Infinity
  let result
  const match = {}
  function assign(i, used, distance) {
    if (distance >= best) return
    if (i === costs.length) {
      best = distance
      result = { ...match }
      return
    }
    const { id, distances } = costs[i]
    slots.forEach((slot, j) => {
      if (used & (1 << j)) return
      match[id] = slot
      assign(i + 1, used | (1 << j), distance + distances[j])
    })
  }
  assign(0, 0, 0)
  return result
}

// Walk the destination clockwise: a quarter ellipse, then the straight
// edge to the next corner. A square corner gets coincident samples, so
// smooth liquid can resolve all the way to a sharp point.
function contour({ box, radii }, sample) {
  const points = []
  const angle = box.rot * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const w = box.w / 2
  const h = box.h / 2
  const corner = (i, t) => {
    const [rx, ry] = radii[i]
    const a = Math.PI + (i + t) * Math.PI / 2
    return [
      (i === 0 || i === 3 ? -1 : 1) * (w - rx) + rx * Math.cos(a),
      (i < 2 ? -1 : 1) * (h - ry) + ry * Math.sin(a),
    ]
  }
  for (let i = 0; i < 4; ++i) {
    const end = corner(i, 1)
    const next = corner((i + 1) % 4, 0)
    for (let j = 0; j < 32; ++j) {
      const u = j / 16
      const [x, y] = u < 1 ? corner(i, u) :
        [mix(end[0], next[0], u - 1), mix(end[1], next[1], u - 1)]
      const a = Math.PI + angle + (i + 0.25 + u * 0.5) * Math.PI / 2
      points.push(sample(a, x * cos - y * sin, y * cos + x * sin))
    }
  }
  return points
}

// Cache the outline and the droplets' individual trajectories. Their seed
// belongs to the shape and its destination, never the poster's shuffle bag.
export function preparePaint(target, velocity, index) {
  const { box } = target
  const rng = makeRng(1837 * (index + 1) + Math.round(box.w * 9 + box.h))
  const heading = Math.atan2(velocity.y, velocity.x)
  const radius = 56 + Math.min(1, Math.sqrt(box.w * box.h) / 480) * 48
  const speed = 0.91 + rng() * 0.21
  const distance = Math.hypot(velocity.x, velocity.y) * speed
  const cos = Math.cos(heading)
  const sin = Math.sin(heading)
  const stretch = Math.min(1, distance / 255)
  const jets = [-1.45, -0.92, -0.37, 0.23, 0.78, 1.48, 2.33, 3.49].map((a, i) => ({
    a: heading + a + (rng() - 0.5) * 0.34,
    width: 0.07 + rng() * 0.13,
    length: (i === 2 || i === 3 ? 1.04 * stretch : 0.42) * (0.63 + rng()),
    bend: (rng() - 0.5) * 0.86,
  }))
  const points = contour(target, (a, tx, ty) => {
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const forward = Math.cos(a - heading)
    const wide = Math.sin(a - heading)
    // Behind the bead a curved tongue of ink stays attached to the
    // centre for an instant. It thins as the leading edge stretches.
    const wake = Math.max(0, -forward) ** 9
    const tail = wake * (distance * 1.02 - radius)
    let radiusScale = 0.85 + 0.12 * Math.cos(3 * a + index) + 0.08 * Math.sin(5 * a)
    let curl = 0
    for (const jet of jets) {
      const gap = (2 - 2 * Math.cos(jet.a - a)) / (jet.width * jet.width)
      const reach = jet.length / (1 + gap * gap)
      radiusScale += reach
      curl += reach * jet.bend
    }
    return {
      x: radius * ux, y: radius * uy, tx, ty,
      sx: radius * (radiusScale * ux - curl * uy + 0.41 * stretch * forward * cos),
      sy: radius * (radiusScale * uy + curl * ux + 0.41 * stretch * forward * sin),
      tailX: -tail * (cos + sin * (0.14 + 0.3 * wide)),
      tailY: -tail * (sin - cos * (0.14 + 0.3 * wide)),
    }
  })
  const drops = Array.from({ length: 16 }, (_, i) => {
    const jet = jets[i % 7]
    const a = jet.a + jet.bend * 0.45 + (rng() - 0.5) * 0.53
    const reach = radius * (1.16 + jet.length * 0.84 + rng() * 1.26)
    return {
      x: reach * Math.cos(a), y: reach * Math.sin(a),
      r: i < 4 ? 6 + rng() * 8 : 2 + rng() * 6,
      delay: rng() * 0.028, drag: rng() * 0.146,
    }
  })
  const bead = {
    box: { w: radius * 2, h: radius * 2 },
    radii: Array(4).fill([radius, radius]),
  }
  return { velocity: { x: cos * distance, y: sin * distance }, bead, points, drops }
}

// Periodic quadratic spline. The midpoint joins give the surface a
// continuous tangent, even at the narrow necks between two lobes.
export function paintPath(paint, spread, trail, settle) {
  const { points } = paint
  let x, y, start, path = ''
  for (let i = -1; i < points.length; ++i) {
    const p = points[i < 0 ? points.length - 1 : i]
    const prevX = x
    const prevY = y
    x = mix(mix(p.x, p.sx, spread) + p.tailX * trail, p.tx, settle)
    y = mix(mix(p.y, p.sy, spread) + p.tailY * trail, p.ty, settle)
    if (i < 0) continue
    const midpoint = `${round((x + prevX) / 2)} ${round((y + prevY) / 2)}`
    if (!i) {
      start = midpoint
      path = `M${start}Q`
    } else {
      path += `${round(prevX)} ${round(prevY)} ${midpoint} `
    }
  }
  return path + `${round(x)} ${round(y)} ${start}Z`
}

// Detached beads have a rounded leading edge and a trailing point. As
// surface tension wins, the tails round off and the drops rejoin the ink.
export function sprayPath(paint, elapsed, x, y) {
  let path = ''
  for (const drop of paint.drops) {
    const t = elapsed - drop.delay
    if (t <= 0) continue
    const fly = 1 - (1 - clamp(t / (BURST_SECONDS + drop.drag))) ** 2
    const back = smooth(clamp((t - BURST_SECONDS - drop.drag) / 0.32))
    if (back >= 1) continue
    const u = (paint.velocity.x + drop.x) * fly
    const v = (paint.velocity.y + drop.y) * fly
    const cx = mix(u - x, 0, back)
    const cy = mix(v + 310 * t * t - y, 0, back)
    const angle = Math.atan2(v, u)
    const r = drop.r * smooth(clamp(t / 0.058)) * (1 - back * back)
    const dx = r * Math.cos(angle)
    const dy = r * Math.sin(angle)
    const p = (a, b) => `${round(cx + a * dx - b * dy)} ${round(cy + a * dy + b * dx)}`
    const tail = -1.15 - 8.2 * (1 - fly) ** 1.45
    path += `M${p(1, 0)}C${p(1, 1.5)} ${p(tail, 1.1)} ${p(tail, 0)}S${p(1, -1.5)} ${p(1, 0)}Z`
  }
  return path
}
