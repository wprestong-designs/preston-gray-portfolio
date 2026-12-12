/*
 * The paint is the project's own face. It starts as a round bead, stretches
 * along its velocity, then the very same contour tightens into the poster.
 * The outline and spray are each one SVG path, regardless of droplet count.
 */
import { makeRng } from './composition-random.js'

export const BURST_SECONDS = 0.54

const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => Math.min(1, Math.max(0, t))
const smooth = (t) => t * t * (3 - 2 * t)
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)))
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
  for (const [id, slot] of Object.entries(result)) {
    const box = layout[id]
    slot.pull = Math.atan2(box.y + (box.h - stage.h) / 2 - slot.y,
      box.x + (box.w - stage.w) / 2 - slot.x)
  }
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
      lead: Math.cos(a - velocity.pull),
      wave: Math.sin(3 * a + index), curl: Math.cos(3 * a + index),
      sx: radius * (radiusScale * ux - curl * uy + 0.41 * stretch * forward * cos),
      sy: radius * (radiusScale * uy + curl * ux + 0.41 * stretch * forward * sin),
      tailX: -tail * (cos + sin * (0.14 + 0.3 * wide)),
      tailY: -tail * (sin - cos * (0.14 + 0.3 * wide)),
    }
  })
  const drops = Array.from({ length: 16 }, (_, i) => {
    const jet = jets[i % jets.length]
    const a = jet.a + jet.bend * 0.45 + (rng() - 0.5) * 0.53
    const reach = radius * (1.16 + jet.length * 0.84 + rng() * 1.26)
    return {
      x: reach * Math.cos(a), y: reach * Math.sin(a),
      r: i < 4 ? 6 + rng() * 8 : 2 + rng() * 6,
      delay: 0.235 + rng() * 0.085, drag: rng() * 0.21,
    }
  })
  const bead = {
    box: { w: radius * 2, h: radius * 2 },
    radii: Array(4).fill([radius, radius]),
  }
  // Find low points on the actual wet outline, one on either side. Keep
  // the same roots as the boundary flows so a drip never skates sideways.
  const runs = [-1, 1].map((side, i) => {
    const column = side * radius * (0.23 + rng() * 0.25)
    const score = (p) => p.sy - 1.55 * Math.abs(p.sx - column)
    const root = points.reduce((best, p) => score(p) > score(best) ? p : best)
    const large = (i + index) % 2 === 0
    return {
      root, width: large ? 7 + rng() * 4 : 4.5 + rng() * 2,
      length: (large ? 69 : 32) * (0.65 + rng() * 0.8),
      start: BURST_SECONDS + rng() * 0.12, drag: 0.33 + rng() * 0.19,
      lean: (rng() - 0.5) * 0.23,
    }
  })
  return { velocity: { x: cos * distance, y: sin * distance }, bead, points, drops, runs }
}

// A rivulet flares into the parent colour, narrows, then swells at its
// rounded tip. Gravity stretches the neck until the next shape pulls it up.
function rivulet(run, x, y, elapsed, progress) {
  const t = clamp((elapsed - run.start) / run.drag)
  const growth = smooth(t * t) * (1 - ramp(progress, 0.21, 0.63))
  if (growth < 0.002) return null
  const w = run.width * Math.sqrt(growth)
  const h = run.length * growth
  const shift = h * run.lean
  const p = (u, v) => `${round(x + w * u + shift * clamp(v / h))} ${round(y + v)}`
  const d = Math.max(h * 0.6, h - w * 1.2)
  return {
    path: `M${p(0, -3 * w)}Q${p(1.92, -2.6 * w)} ${p(1.72, -1.4 * w)}
      C${p(1.5, 0)} ${p(0.58, 0)} ${p(0.58, h * 0.3)}
      S${p(1, d)} ${p(1, h)}
      C${p(1, h + w * 1.45)} ${p(-1, h + w * 1.45)} ${p(-1, h)}
      C${p(-1, d)} ${p(-0.58, d)} ${p(-0.58, h * 0.3)}
      S${p(-1.5, 0)} ${p(-1.72, -1.4 * w)}Q${p(-1.92, -2.6 * w)} ${p(0, -3 * w)}Z`,
    light: `M${p(-0.7, h)}q0 ${round(w)} ${round(w)} ${round(w * 0.72)}q${round(-0.53 * w)} 0 ${round(-w)} ${round(-0.72 * w)}Z`,
  }
}

// Each boundary point feels the new shape's pull at a different time.
// A moving wave rounds the spikes back into liquid before the corners
// emerge. On the last frame every sample is exactly on the destination.
export function paintPath(paint, elapsed, settle, progress) {
  const { points, runs } = paint
  const spread = ramp(elapsed, 0.118, BURST_SECONDS)
  const trail = ramp(elapsed, 0.115, 0.30) * (1 - ramp(elapsed, 0.47, 0.81))
  const impact = Math.sin(Math.PI * ramp(elapsed, 0.36, 0.68))
  const scale = 1 - 0.19 * Math.sin(Math.PI * ramp(elapsed, 0.115, 0.36)) + 0.115 * impact
  const flow = Math.sin(Math.PI * progress)
  const tension = 0.98 * ramp(progress, 0, 0.72)
  const phase = 6.8 * progress
  const sin = Math.sin(phase)
  const cos = Math.cos(phase)
  let x, y, start, path = '', drips = '', glints = ''
  for (let i = -1; i < points.length; ++i) {
    const p = points[i < 0 ? points.length - 1 : i]
    const prevX = x
    const prevY = y
    const wave = p.wave * cos + p.curl * sin
    const tug = clamp(settle + settle * (1 - settle) * (0.60 * p.lead + 0.32 * wave))
    const ripple = 1 + 0.16 * flow * wave
    const wetX = mix(p.x, p.sx, spread) * scale + p.tailX * trail
    const wetY = mix(p.y, p.sy, spread) * scale + p.tailY * trail
    x = mix(mix(wetX, p.x, tension) * ripple - p.y * 0.12 * flow, p.tx, tug)
    y = mix(mix(wetY, p.y, tension) * ripple + p.x * 0.12 * flow, p.ty, tug)
    if (i < 0) continue
    if (elapsed > BURST_SECONDS && progress < 0.63) {
      for (const run of runs) {
        if (p !== run.root) continue
        const drip = rivulet(run, x, y, elapsed, progress)
        if (drip) {
          drips += drip.path
          glints += drip.light
        }
      }
    }
    // A periodic quadratic spline keeps a smooth tangent at every join.
    const midpoint = `${round((x + prevX) / 2)} ${round((y + prevY) / 2)}`
    if (!i) {
      start = midpoint
      path = `M${start}Q`
    } else {
      path += `${round(prevX)} ${round(prevY)} ${midpoint} `
    }
  }
  return { path: path + `${round(x)} ${round(y)} ${start}Z` + drips, glints }
}

// Droplets leave the moving face at impact. They travel ballistically,
// slide down the surface, then chase the accelerating body of colour.
export function sprayPath(paint, elapsed, x, y, settle) {
  let path = ''
  for (const drop of paint.drops) {
    const t = elapsed - drop.delay
    if (t <= 0) continue
    const fly = 1 - (1 - clamp(t / (0.29 + drop.drag))) ** 2
    const back = ramp(t, 0.52 + drop.drag, 1.13 + drop.drag) + 0.2 * settle
    if (back >= 1) continue
    const u = paint.velocity.x + drop.x * fly
    const v = paint.velocity.y + drop.y * fly
    const cx = (u - x) * (1 - back) * fly
    const cy = (v + 76 * t * t - y) * (1 - back) * fly
    const angle = Math.atan2(drop.y, drop.x)
    const r = drop.r * ramp(t, 0, 0.11) * (1 - back * back)
    const dx = r * Math.cos(angle)
    const dy = r * Math.sin(angle)
    const p = (a, b) => `${round(cx + a * dx - b * dy)} ${round(cy + a * dy + b * dx)}`
    const tail = -1.15 - 7.1 * (1 - fly) ** 1.45
    path += `M${p(1, 0)}C${p(1, 1.5)} ${p(tail, 1.1)} ${p(tail, 0)}S${p(1, -1.5)} ${p(1, 0)}Z`
  }
  return path
}
