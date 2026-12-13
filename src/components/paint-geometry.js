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

// Leave a splash at the impact point and throw the rest around an ellipse.
// Keep the scatter deterministic without advancing the illustration shuffle.
export function throwsFor(layout, stage, direction) {
  const { fieldintel: anchor } = layout
  const scatter = makeRng(Math.round(247 * anchor.x + 31 * anchor.w + anchor.h))
  const pieces = Object.entries(layout).filter(([, box]) => box.kind !== 'ornament')
  const slots = pieces.map((_, i) => {
    const angle = Math.PI + (i + 0.5) * 2 * Math.PI / (pieces.length - 1) - 0.08
    const radius = i === pieces.length - 1 ? 0 : 0.49
    const a = radius * Math.cos(angle), b = radius * Math.sin(angle)
    const [u, v] = stage.w > stage.h ? [a, b] : [b, a]
    const dx = u + 0.095 * (scatter() - 0.5)
    const dy = v + 0.06 * (scatter() - 0.5) - (v < 0 ? 0.05 : 0.015)
    return { x: direction * dx * stage.w / 2, y: dy * stage.h / 2 }
  })
  const costs = pieces.map(([, box]) => slots.map(({ x, y }) => Math.hypot(
    box.x + (box.w - stage.w) / 2 - x, box.y + (box.h - stage.h) / 2 - y,
  )))

  // Minimise total travel back to the drawing. Reuse the best continuation
  // for each set of occupied slots rather than visiting every permutation.
  const choices = new Map()
  function assign(i, used) {
    if (i === pieces.length) return 0
    if (choices.has(used)) return choices.get(used).cost
    let best = Infinity
    let slot
    for (let j = 0; j < slots.length; j++) {
      if (used & (1 << j)) continue
      const cost = costs[i][j] + assign(i + 1, used | (1 << j))
      if (cost < best) {
        best = cost
        slot = j
      }
    }
    choices.set(used, { cost: best, slot })
    return best
  }
  assign(0, 0)
  let used = 0
  return Object.fromEntries(pieces.map(([id, box]) => {
    const { slot } = choices.get(used)
    used |= 1 << slot
    const destination = { x: box.x + (box.w - stage.w) / 2, y: box.y + (box.h - stage.h) / 2 }
    return [id, { ...slots[slot], destination }]
  }))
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

// Sample by distance around the perimeter. This gives the same surface
// tension to long straight segments and densely sampled curves, even
// where a sharp corner is encoded as a row of coincident vertices.
function prepareRim(points, uniformAngles) {
  const count = 96
  let length = 0
  for (const [i, p] of points.entries()) {
    const next = points[(i + 1) % points.length]
    p.arc = length
    length += Math.hypot(next.tx - p.tx, next.ty - p.ty)
  }
  for (const p of points) p.arc *= count / length

  let cursor = 0
  const ring = Array.from({ length: count }, (_, i) => {
    while (points[cursor + 1]?.arc <= i) ++cursor
    const a = points[cursor]
    const b = points[cursor + 1] ?? points[0]
    const f = (i - a.arc) / ((b.arc || count) - a.arc)
    return { x: mix(a.tx, b.tx, f), y: mix(a.ty, b.ty, f) }
  })

  // Three periodic averages approximate heat diffusion. Cache three scales
  // once per flight, then let the field recover the finer details last.
  function soften(input, radius) {
    const width = radius * 2 + 1
    let row = input
    for (let pass = 0; pass < 3; pass++) {
      let x = 0, y = 0
      for (let i = -radius; i <= radius; i++) {
        x += row[(i + count) % count].x
        y += row[(i + count) % count].y
      }
      row = row.map((_, i) => {
        const avg = { x: x / width, y: y / width }
        const add = row[(i + radius + 1) % count]
        const remove = row[(i + count - radius) % count]
        x += add.x - remove.x
        y += add.y - remove.y
        return avg
      })
    }
    return row
  }
  const skin = soften(ring, 1)
  const rim = soften(skin, 3)
  const pool = soften(rim, 9)
  // Cutouts already follow arc length. Plates split their angles evenly
  // between corners and edges. Keep this spacing on the wet ring and
  // align its seam by the mean offset so the pull never twists a corner.
  const step = count / points.length
  const offset = uniformAngles ?
    points.reduce((sum, p, i) => sum + p.arc - step * i, 0) / points.length : 0
  for (const [k, p] of points.entries()) {
    const arc = uniformAngles ? (count + offset + step * k) % count : p.arc
    const i = Math.floor(arc) % count, j = (i + 1) % count
    const f = arc % 1
    p.poolX = mix(pool[i].x, pool[j].x, f)
    p.poolY = mix(pool[i].y, pool[j].y, f)
    p.skinX = mix(skin[i].x, skin[j].x, f)
    p.skinY = mix(skin[i].y, skin[j].y, f)
    p.rimX = mix(rim[i].x, rim[j].x, f)
    p.rimY = mix(rim[i].y, rim[j].y, f)
  }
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
    // A wave starts at the leading edge and runs back along both sides.
    // A slight cross-current offsets the arrival at opposite corners.
    const lead = Math.cos(a - pullAngle)
    const pole = long ? Math.cos(a - axis) : Math.sin(2 * (a - tilt))
    const forward = Math.cos(a - heading)
    const wide = Math.sin(a - heading)
    const pressure = 3.4 * lead + 0.64 * wide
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
      lead, pulseSin: Math.sin(pressure), pulseCos: Math.cos(pressure),
      pole: smooth(pole ** (long ? 4 : 2)),
      wave: Math.sin(3 * a + index), curl: Math.cos(3 * a + index),
      sx: radius * (radiusScale * ux - curl * uy + 0.41 * stretch * forward * cos),
      sy: radius * (radiusScale * uy + curl * ux + 0.41 * stretch * forward * sin),
      tailX: -tail * (cos + sin * (0.14 + 0.3 * wide)),
      tailY: -tail * (sin - cos * (0.14 + 0.3 * wide)),
    }
  })
  prepareRim(points, !box.outline)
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
      rim,
      x: dx, y: dy, r, angle: a,
      delay: 0.052 + rng() * 0.044, drag: rng() * 0.18,
    }
  })
  // A thin stroke can carry less of a swell than a broad sheet.
  const depth = Math.min(1.5, Math.min(box.w, box.h) / 330)
  return { depth, velocity: { x: cos * distance, y: sin * distance }, destination, radius, points, drops }
}

// The pull first draws out a soft, broad pool. A pressure wave travels
// around its rim as the paint fills the sides, then runs into the corners.
export function paintPath(paint, elapsed, cx, cy, progress) {
  const { points } = paint
  const spread = ramp(elapsed, 0.056, BURST_SECONDS)
  const trail = ramp(elapsed, 0.052, 0.118) * (1 - ramp(elapsed, 0.14, BURST_SECONDS))
  const scale = mix(1, WET_SCALE, spread) - 0.28 * Math.sin(Math.PI * spread)
  const flow = Math.sin(Math.PI * progress)
  const tension = ramp(progress, 0.055, 0.43)
  const strain = ramp(progress, 0.09, 0.43) * (1 - ramp(progress, 0.46, 0.80))
  const surge = paint.depth * ramp(progress, 0.25, 0.57) * (1 - ramp(progress, 0.71, 1))
  const pulse = 14 * progress - 7.5
  const roll = Math.sin(pulse), crest = Math.cos(pulse)
  const phase = 8 * progress
  const sin = Math.sin(phase)
  const cos = Math.cos(phase)
  let x, y, start, path = ''
  for (let i = -1; i < points.length; ++i) {
    const p = points[i < 0 ? points.length - 1 : i]
    const prevX = x
    const prevY = y
    const wave = p.wave * cos + p.curl * sin
    const front = smooth(Math.max(0, p.lead) ** 5)
    const local = progress + (0.09 * p.lead + 0.03 * p.wave) * flow
    const fill = ramp(local, 0.26, 0.79)
    const catchUp = 0.045 * Math.sin(2 * Math.PI * ramp(local, 0.65, 1))
    const tug = fill + (1 - fill) * strain * (0.49 * p.pole + 0.33 * front) + catchUp
    const stretch = strain * (0.82 * front + 0.06 * p.lead)
    const ripple = 1 + 0.16 * flow * wave
    const wetX = mix(p.x, p.sx, spread) * scale + p.tailX * trail
    const wetY = mix(p.y, p.sy, spread) * scale + p.tailY * trail
    // Resolve broad curves, then smaller features. Only the last fifth
    // of local travel can reach an exact vertex or a straight line.
    const edge = ramp(local, 0.44, 0.87)
    const skin = ramp(local, 0.67, 0.965)
    const set = ramp(local, 0.80, 1)
    // Bypass interpolation on contact so rounding preserves the exact endpoint.
    const tx = set === 1 ? p.tx : mix(mix(p.poolX, p.rimX, edge), mix(p.skinX, p.tx, set), skin)
    const ty = set === 1 ? p.ty : mix(mix(p.poolY, p.rimY, edge), mix(p.skinY, p.ty, set), skin)
    const pressure = p.pulseSin * crest + p.pulseCos * roll
    const swell = surge * (0.27 * pressure + 0.12 * wave)
    x = mix(mix(wetX, p.x * 0.77, tension) * ripple - p.y * 0.16 * flow, tx, tug)
      + (paint.destination.x - cx) * stretch + swell * p.x
    y = mix(mix(wetY, p.y * 0.77, tension) * ripple + p.x * 0.16 * flow, ty, tug)
      + (paint.destination.y - cy) * stretch + swell * p.y
    if (i < 0) continue
    // A periodic quadratic spline keeps a smooth tangent at every join.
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

// The spray stains the canvas on impact and stays pinned until reflow.
export function sprayPath(paint, elapsed, x, y, progress) {
  let path = ''
  for (const drop of paint.drops) {
    const t = elapsed - drop.delay
    if (t <= 0) continue
    const fly = 1 - (1 - clamp(t / (BURST_SECONDS - drop.delay))) ** 2
    const back = ramp(progress, drop.drag * 0.46, 0.5 + drop.drag)
    const merge = ramp(progress, 0.42 + drop.drag, 0.64 + drop.drag * 0.86)
    if (merge >= 1) continue
    const sx = paint.velocity.x + drop.x * fly
    const sy = paint.velocity.y + drop.y * fly
    // Flecks join the moving pool. A fixed destination would outline
    // a straight edge in dots while the sheet is still liquid.
    const tx = x + drop.rim.poolX * 0.77
    const ty = y + drop.rim.poolY * 0.77
    const bend = 0.09 * Math.sin(Math.PI * back)
    const cx = mix(sx, tx, back) - (ty - sy) * bend - x
    const cy = mix(sy, ty, back) + (tx - sx) * bend - y
    const towards = Math.atan2(ty - sy, tx - sx)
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
