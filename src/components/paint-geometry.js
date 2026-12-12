/*
 * The paint is the project's own face. It starts as a round bead, stretches
 * along its velocity, then the very same contour tightens into the poster.
 * The outline and spray are each one SVG path, regardless of droplet count.
 */
import { makeRng } from './composition-random.js'

export const BURST_SECONDS = 0.24
const WET_SCALE = 0.89

const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => Math.min(1, Math.max(0, t))
const smooth = (t) => t * t * (3 - 2 * t)
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)))
const round = (x) => Math.round(x * 10) / 10

// Six outward throws around an ellipse leave space for all the colours,
// even on a layout where all the shapes share a centre. Match the throws
// to nearby destinations once per turn, avoiding unnecessary crossings.
export function throwsFor(layout, stage, direction) {
  // Offset the fan a little for each destination without advancing the
  // layout shuffle. The upper throws leave space for their drips.
  const anchor = layout.fieldintel
  const scatter = makeRng(Math.round(247 * anchor.x + 31 * anchor.w + anchor.h))
  const slots = [
    [-0.42, -0.29], [-0.06, -0.43], [0.36, -0.35],
    [0.46, 0.27], [0.085, 0.47], [-0.36, 0.39],
  ].map(([a, b]) => {
    const [u, v] = stage.w > stage.h ? [a, b] : [b, a]
    const dx = u + 0.095 * (scatter() - 0.5)
    const dy = v + 0.06 * (scatter() - 0.5) - (v < 0 ? 0.05 : 0.015)
    return { x: direction * dx * stage.w / 2, y: dy * stage.h / 2 }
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
    slot.destination = { x: box.x + (box.w - stage.w) / 2, y: box.y + (box.h - stage.h) / 2 }
  }
  return result
}

// Walk the destination clockwise: a quarter ellipse, then the straight
// edge to the next corner. A square corner gets coincident samples, so
// smooth liquid can resolve all the way to a sharp point.
export function contour({ box, radii }, sample) {
  if (box.outline) return box.outline.map(({ a, x, y }) => sample(a, x, y))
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
  const radius = 69 + Math.min(1, Math.sqrt(box.w * box.h) / 480) * 46
  const speed = 0.91 + rng() * 0.21
  const distance = Math.hypot(velocity.x, velocity.y) * speed
  const cos = Math.cos(heading)
  const sin = Math.sin(heading)
  const stretch = Math.min(1, distance / 255)
  const jets = [-1.45, -0.92, -0.37, 0.23, 0.78, 1.48, 2.33, 3.49].map((a, i) => ({
    a: heading + a + (rng() - 0.5) * 0.34,
    width: 0.054 + rng() * 0.11,
    length: (i === 2 || i === 3 ? 1.24 * stretch : 0.51) * (0.63 + rng()),
    bend: (rng() - 0.5) * 0.86,
  }))
  const { destination } = velocity
  const pullAngle = Math.atan2(destination.y - sin * distance, destination.x - cos * distance)
  const tilt = box.rot * Math.PI / 180
  // A long strip has two distinct ends, a more compact shape has
  // four corners. Flatten the top of the force profile at each one
  // so the rim stretches with a rounded tip instead of a spike.
  const long = Math.max(box.w, box.h) > 1.65 * Math.min(box.w, box.h)
  const axis = tilt + (box.h > box.w ? Math.PI / 2 : 0)
  const points = contour(target, (a, tx, ty) => {
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const pole = long ? Math.cos(a - axis) : Math.sin(2 * (a - tilt))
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
      // Focus tension on the facing edge and on the corners or poles
      // of the destination. A narrow peak draws out a strand of paint.
      lead: Math.cos(a - pullAngle),
      pole: smooth(pole ** (long ? 4 : 2)),
      wave: Math.sin(3 * a + index), curl: Math.cos(3 * a + index),
      sx: radius * (radiusScale * ux - curl * uy + 0.41 * stretch * forward * cos),
      sy: radius * (radiusScale * uy + curl * ux + 0.41 * stretch * forward * sin),
      tailX: -tail * (cos + sin * (0.14 + 0.3 * wide)),
      tailY: -tail * (sin - cos * (0.14 + 0.3 * wide)),
    }
  })
  const drops = Array.from({ length: 18 }, (_, i) => {
    const jet = jets[i % jets.length]
    const a = jet.a + jet.bend * 0.45 + (rng() - 0.5) * 0.53
    const reach = radius * (1.21 + jet.length * 0.72 + rng() * 1.07)
    const dx = reach * Math.cos(a)
    const dy = reach * Math.sin(a)
    // A fleck returns to the nearest edge of its own project, rather
    // than crossing the entire shape to reach a point on the far side.
    const dist = (p) => (p.tx + destination.x - cos * distance - dx) ** 2
      + (p.ty + destination.y - sin * distance - dy) ** 2
    const rim = points.reduce((best, p) => dist(p) < dist(best) ? p : best)
    const r = i < 3 ? 7 + rng() * 5 : 1.6 + rng() ** 1.25 * 5.8
    return {
      tx: destination.x + 0.86 * rim.tx, ty: destination.y + 0.86 * rim.ty,
      x: dx, y: dy, r, angle: a,
      delay: 0.052 + rng() * 0.044, drag: rng() * 0.18,
    }
  })
  // Anchor each run to a low point with room for a neck. Avoid a
  // crowded pair on the same lobe and vary how quickly the paint feeds.
  // Find the bottom of the sheet on both sides of the neck. A thin
  // spike cannot support a wide run, even if its tip hangs the lowest.
  const underside = (x) => {
    let y = -Infinity
    let prev = points.at(-1)
    for (const p of points) {
      if ((prev.sx < x) !== (p.sx < x)) {
        y = Math.max(y, mix(prev.sy, p.sy, (x - prev.sx) / (p.sx - prev.sx)))
      }
      prev = p
    }
    return y
  }
  const span = radius * 0.13
  const roots = points.map(p => ({
    p, height: Math.min(p.sy, underside(p.sx - span), underside(p.sx + span)),
  }))
  const runs = []
  for (const side of index % 2 ? [1, -1] : [-1, 1]) {
    const column = side * radius * (0.21 + rng() * 0.47)
    const score = ({ height, p }) => height - 1.2 * Math.abs(p.sx - column)
    const { p: root, height } = roots.reduce((best, r) => score(r) > score(best) ? r : best)
    if (runs.length && (rng() < 0.28 || Math.abs(root.sx - runs[0].root.sx) < 0.46 * radius)) continue
    const width = runs.length ? 3.6 + rng() * 2.7 : 6.8 + rng() * 3.3
    runs.push({
      root, inset: (root.sy - height) * WET_SCALE, width, length: width * (5.5 + 7.5 * rng()),
      start: BURST_SECONDS + 0.08 + rng() * (runs.length ? 0.54 : 0.24),
      duration: 0.91 + rng() * 0.63,
    })
  }
  return { velocity: { x: cos * distance, y: sin * distance }, destination, radius, points, drops, runs }
}

// A rivulet flares into the parent colour, narrows, then swells at its
// rounded tip. Gravity stretches the neck until the next shape pulls it up.
function rivulet(run, x, y, elapsed, progress) {
  const t = clamp((elapsed - run.start) / run.duration)
  const feed = (1 - ramp(progress, 0, 0.19))
  if (t <= 0 || feed === 0) return null
  // Surface tension makes a lip first. The weight of the bead then
  // draws a narrower, straight trail down the canvas. Its root stays put.
  const w = run.width * ramp(t, 0, 0.27) * Math.sqrt(feed)
  const h = run.length * smooth(t ** 1.34) * feed
  const neck = w * (0.76 - 0.24 * t)
  const base = Math.max(h * 0.3, h - 2.4 * w)
  const p = (u, v) => `${round(x + u)} ${round(y + v)}`
  return {
    path: `M${p(0, -3 * w)}
      Q${p(1.7 * w, -2 * w)} ${p(1.35 * w, -0.65 * w)}
      Q${p(neck, 0)} ${p(neck, base * 0.48)}
      C${p(neck, base)} ${p(w, h - 1.1 * w)} ${p(w, h)}
      C${p(w, h + 1.38 * w)} ${p(-w, h + 1.38 * w)} ${p(-w, h)}
      C${p(-w, h - 1.1 * w)} ${p(-neck, base)} ${p(-neck, base * 0.48)}
      Q${p(-neck, 0)} ${p(-1.35 * w, -0.65 * w)}
      Q${p(-1.7 * w, -2 * w)} ${p(0, -3 * w)}Z`,
    light: `M${p(-0.71 * w, h)}q0 ${round(w)} ${round(w)} ${round(w * 0.72)}q${round(-0.53 * w)} 0 ${round(-w)} ${round(-0.72 * w)}Z`,
  }
}

// Each boundary point feels the new shape's pull at a different time.
// A moving wave rounds the spikes back into liquid before the corners
// emerge. On the last frame every sample is exactly on the destination.
export function paintPath(paint, elapsed, cx, cy, progress) {
  const { points, runs } = paint
  // The wet footprint sets on contact. After that only the runs move
  // until the field pulls all of the paint towards the next formation.
  const spread = ramp(elapsed, 0.056, BURST_SECONDS)
  const trail = ramp(elapsed, 0.052, 0.118) * (1 - ramp(elapsed, 0.14, BURST_SECONDS))
  const scale = mix(1, WET_SCALE, spread) - 0.28 * Math.sin(Math.PI * spread)
  const flow = Math.sin(Math.PI * ramp(progress, 0, 0.8))
  const tension = ramp(progress, 0.055, 0.43)
  const strain = ramp(progress, 0.09, 0.43) * (1 - ramp(progress, 0.46, 0.80))
  const phase = 8 * progress
  const sin = Math.sin(phase)
  const cos = Math.cos(phase)
  let x, y, start, path = '', drips = '', glints = ''
  for (let i = -1; i < points.length; ++i) {
    const p = points[i < 0 ? points.length - 1 : i]
    const prevX = x
    const prevY = y
    const wave = p.wave * cos + p.curl * sin
    // Momentum carries the bulk later than the leading rim. Each part
    // of the outline decelerates on contact and sends a ripple back.
    const front = smooth(Math.max(0, p.lead) ** 5)
    const local = progress + (0.085 * p.lead + 0.024 * p.wave) * flow
    const fill = ramp(local, 0.29, 0.80)
    const catchUp = 0.055 * Math.sin(2 * Math.PI * ramp(local, 0.68, 1))
    const tug = fill + (1 - fill) * strain * (0.49 * p.pole + 0.33 * front) + catchUp
    const stretch = strain * (0.82 * front + 0.06 * p.lead)
    const ripple = 1 + 0.16 * flow * wave
    const wetX = mix(p.x, p.sx, spread) * scale + p.tailX * trail
    const wetY = mix(p.y, p.sy, spread) * scale + p.tailY * trail
    x = mix(mix(wetX, p.x * 0.77, tension) * ripple - p.y * 0.16 * flow, p.tx, tug)
      + (paint.destination.x - cx) * stretch
    y = mix(mix(wetY, p.y * 0.77, tension) * ripple + p.x * 0.16 * flow, p.ty, tug)
      + (paint.destination.y - cy) * stretch
    if (i < 0) continue
    if (elapsed > BURST_SECONDS && progress < 0.19) {
      for (const run of runs) {
        if (p !== run.root) continue
        const drip = rivulet(run, x, y - run.inset, elapsed, progress)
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

// The spray stains the canvas on impact and stays pinned until reflow.
export function sprayPath(paint, elapsed, x, y, progress) {
  let path = ''
  for (const drop of paint.drops) {
    const t = elapsed - drop.delay
    if (t <= 0) continue
    const fly = 1 - (1 - clamp(t / (BURST_SECONDS - drop.delay))) ** 2
    const back = ramp(progress, drop.drag * 0.46, 0.43 + drop.drag)
    const merge = ramp(progress, 0.46 + drop.drag, 0.76 + drop.drag * 0.51)
    if (merge >= 1) continue
    const sx = paint.velocity.x + drop.x * fly
    const sy = paint.velocity.y + drop.y * fly
    // The smallest drops react first. Their arcing tracks make the pull
    // visible before the sheet has even started to move.
    const bend = 0.09 * Math.sin(Math.PI * back)
    const cx = mix(sx, drop.tx, back) - (drop.ty - sy) * bend - x
    const cy = mix(sy, drop.ty, back) + (drop.tx - sx) * bend - y
    const towards = Math.atan2(drop.ty - sy, drop.tx - sx)
    const delta = towards - drop.angle
    const angle = drop.angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * ramp(back, 0, 0.23)
    const r = drop.r * ramp(t, 0, 0.055) * (1 - merge)
    const dx = r * Math.cos(angle)
    const dy = r * Math.sin(angle)
    const p = (a, b) => `${round(cx + a * dx - b * dy)} ${round(cy + a * dy + b * dx)}`
    const tail = -1.15 - 8.5 * (1 - fly) ** 1.25 - 1.6 * Math.sin(Math.PI * back)
    path += `M${p(1, 0)}C${p(1, 1.5)} ${p(tail, 1.1)} ${p(tail, 0)}S${p(1, -1.5)} ${p(1, 0)}Z`
  }
  return path
}
