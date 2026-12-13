/* Live project contours, drawn in stage coordinates on a single clock. */
import { POSTER_IDS } from './poster-scenes.js'
import { BURST_SECONDS, contour, paintPath, sprayPath } from './paint-geometry.js'

export const GATHER = 1.68
export const RELEASE = GATHER + 0.88
export const IMPACT = RELEASE + BURST_SECONDS
export const REFLOW = IMPACT + 0.30
export const TURN_SECONDS = REFLOW + 1.88
const PI = Math.PI
const COUNT = POSTER_IDS.length
const SECTOR = 2 * PI / COUNT
// Keep the seams inside the visible hemisphere even at maximum pitch.
// Slightly offset latitudes give the lower colours a little more weight.
const CUTS = Array.from({ length: COUNT - 1 }, (_, i) => {
  const t = (i + 1) / COUNT
  return 0.84 * Math.sin((t - 0.5) * 2.6) - 0.074 * Math.sin(PI * t)
})
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v) => Math.max(0, Math.min(1, v))
const smooth = (t) => t * t * (3 - 2 * t)
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)))

// CSS Backgrounds §4.5: scale all four corners together where they overlap.
export function corners({ r, w, h }) {
  const [horizontal, vertical = horizontal] = r.split(' / ')
  const units = (v, side) => v.endsWith('%') ? side * parseFloat(v) / 100 : parseFloat(v)
  const ys = vertical.split(' ')
  const radii = horizontal.split(' ').map((v, i) => [units(v, w), units(ys[i], h)])
  const [tl, tr, br, bl] = radii
  const scale = Math.min(1, w / (tl[0] + tr[0]), w / (bl[0] + br[0]),
    h / (tl[1] + bl[1]), h / (tr[1] + br[1]))
  return radii.map(([x, y]) => [x * scale, y * scale])
}

// Inertia on the approach: drift a little at first, then accelerate into
// the centre. The tangent returns to zero as each piece seats in the ball.
function pull(t) {
  return t ** 3 * (4 - 3 * t)
}

// A tile loses its corners before the last of its mass leaves the canvas.
// Cache the individual edge normals and their alignment with the pull.
export function prepareSource(box, stage, index) {
  const dx = box.x + (box.w - stage.w) / 2
  const dy = box.y + (box.h - stage.h) / 2
  const distance = Math.hypot(dx, dy)
  const heading = distance > 25 ? Math.atan2(-dy, -dx) : index * SECTOR
  const radius = Math.min(126, 64 + Math.sqrt(box.w * box.h) * 0.15)
  const points = contour({ box, radii: corners(box) }, (a, x, y) => ({
    x, y, u: Math.cos(a), v: Math.sin(a),
    lead: Math.cos(a - heading), wave: Math.sin(3 * a + index),
  }))
  return { dx, dy, distance, radius, points }
}

function join(points) {
  return 'M' + points.join('L') + 'Z'
}

const xy = (x, y) => Math.round(10 * x) / 10 + ' ' + Math.round(10 * y) / 10

// Tide across a single piece. The near rim reaches in first, pulling
// out a tongue of paint while the far edge is still under tension.
function tidalField(x, y, angle, gather) {
  // Resolve gravity in the moving piece's coordinates. Soften the
  // centre so a stream can pass through it without flipping direction.
  const turn = angle * PI / 180
  const c = Math.cos(turn), s = Math.sin(turn)
  const distance = Math.hypot(x, y, 64)
  const nx = -(x * c + y * s) / distance
  const ny = (x * s - y * c) / distance
  const force = ramp(gather, 0.08, 0.46) * (1 - ramp(gather, 0.59, 0.86))
  const reach = (48 + 0.44 * distance) * force
  return (u, v, r) => {
    const lead = u * nx + v * ny
    const stretch = reach * (0.82 * Math.max(0, lead) ** 4 + 0.18 * lead)
    const width = r * (1 - 0.14 * force)
    return [u * width + nx * stretch, v * width + ny * stretch]
  }
}

function liquefy(source, t, field) {
  const { radius, points } = source
  const strain = Math.sin(PI * t)
  return join(points.map(p => {
    const melt = smooth(clamp(t + 0.15 * p.lead * strain))
    const [x, y] = field(p.u, p.v, radius * (1 + 0.11 * strain * p.wave))
    return xy(mix(p.x, x, melt), mix(p.y, y, melt))
  }))
}

// All pieces sample the SAME partition of a unit sphere. Adjacent
// edges are traversed in opposite directions, including during precession.
// The first family uses the front arc of a pitched circle of latitude.
function latitude(h, pitch) {
  const r = Math.sqrt(1 - h * h)
  const end = h / Math.cos(pitch)
  const span = Math.acos(end * Math.sin(pitch) / r)
  return {
    angle: Math.asin(end),
    at: t => [r * Math.sin(span * t), h * Math.cos(pitch) + r * Math.sin(pitch) * Math.cos(span * t)],
  }
}

function belt(index, pitch) {
  const top = index === 0 ? null : latitude(CUTS[index - 1], pitch)
  const bottom = index === COUNT - 1 ? null : latitude(CUTS[index], pitch)
  const a = top ? top.angle : -PI / 2
  const b = bottom ? bottom.angle : PI / 2
  return (i) => {
    if (i < 40) return top ? top.at(i / 20 - 1) : [0, -1]
    if (i >= 60 && i < 100) return bottom ? bottom.at(1 - (i - 60) / 20) : [0, 1]
    const right = i < 60
    const theta = mix(a, b, right ? (i - 40) / 20 : (120 - i) / 20)
    return [(right ? 1 : -1) * Math.cos(theta), Math.sin(theta)]
  }
}

// The second family has a moving, off-axis pole. Its meridians spiral
// together instead of stacking from pole to pole.
function wedge(index, phase) {
  const a = index * SECTOR
  const b = a + SECTOR
  const x = 0.36 * Math.cos(phase)
  const y = 0.29 * Math.sin(phase)
  return (i) => {
    const theta = mix(a, b, clamp(i / 40))
    if (i < 40) return [Math.cos(theta), Math.sin(theta)]
    const t = Math.abs(80 - i) / 40
    const edge = i < 80 ? b : a
    return [mix(x, Math.cos(edge), t), mix(y, Math.sin(edge), t)]
  }
}

function wrap(index, pattern, direction, phase, radius, bead, fold, field) {
  const spiral = pattern % 2 === 1
  const pitch = 0.21 + 0.22 * Math.sin(phase)
  const seam = spiral ? wedge(index, phase) : belt(index, pitch)
  const start = spiral ? (index + 0.5) * SECTOR - PI / 3 : -5 * PI / 6
  const twist = [0.88, 2.7, -1.62, -1.85][pattern] * direction
  const points = []
  for (let i = 0; i < 120; i++) {
    const [u, v] = seam(i)
    const phi = start + i * PI / 60
    const [x, y] = field(Math.cos(phi), Math.sin(phi), bead)
    // Differential rotation draws marbling into the surface. The rim
    // stays circular, and neighbouring colours cannot drift apart.
    const depth = Math.max(0, 1 - u * u - v * v)
    const turn = depth * (twist + 0.46 * Math.sin(phase + u * 3 + v * 2)) * fold
    const c = Math.cos(turn), s = Math.sin(turn)
    points.push(xy(
      mix(x, radius * (u * c - v * s), fold),
      mix(y, radius * (v * c + u * s), fold),
    ))
  }
  return join(points)
}

export function sliceFrame(time, stage, index, source, direction, paint, pattern) {
  const now = time * TURN_SECONDS
  const slot = index / (COUNT - 1)
  // Large, distant shapes resist the pull for longer. The last rim must
  // arrive before compression, regardless of the source arrangement.
  const start = 0.08 * slot + 0.09 * source.distance / 600
  const gather = clamp((now - start) / (GATHER - start - 0.09 * (1 - slot)))
  const melt = ramp(gather, 0, 0.54)
  const elapsed = now - RELEASE - (1 - slot) * 0.022
  const open = ramp(elapsed, 0, 0.052)
  const fold = ramp(gather, 0.54, 1) * (1 - open)
  const roll = ramp(now, 0.40, RELEASE)
  const squeeze = clamp((now - GATHER) / (RELEASE - GATHER)) ** 1.68
  const spin = direction * (-54 + 173 * roll + 182 * squeeze)
  const phase = roll * 2 * PI + 1.3 * squeeze
  const radius = 204 - 163 * squeeze + 90 * open
  const progress = clamp((now - REFLOW - slot * 0.20) /
    (TURN_SECONDS - REFLOW - slot * 0.25))
  let x, y, angle, path
  if (elapsed <= 0) {
    const { dx, dy } = source
    const fall = pull(clamp(gather / 0.97))
    const rotation = direction * fall * 1.83
    const c = Math.cos(rotation), s = Math.sin(rotation)
    // Even a nested poster parts into separate streams. Deflect each
    // stream on approach, then close the last gap around the same axis.
    const orbit = spin * PI / 180 + index * SECTOR
    const drift = 79 * melt * (1 - fold)
    x = (dx * c - dy * s) * (1 - fall) + drift * Math.cos(orbit)
    y = (dy * c + dx * s) * (1 - fall) + drift * Math.sin(orbit)
    angle = mix(rotation * 180 / PI, spin, melt)
  } else {
    // Launch along the throws. Clamp on contact with the canvas.
    const { x: dx, y: dy } = paint.destination
    // Project the approach from depth. The centre travels first,
    // then the mass flattens outwards as it hits the surface.
    const flight = clamp(elapsed / BURST_SECONDS)
    const z = flight / (1.64 - 0.64 * flight)
    const reach = 1 - (1 - z) ** 3
    // The pool resists the first tug, accelerates along an arc and
    // carries slightly past the destination before the rim catches up.
    const windup = Math.sin(Math.PI * ramp(progress, 0.02, 0.39))
    const rebound = Math.sin(Math.PI * ramp(progress, 0.64, 0.96))
    const travel = pull(clamp((progress - 0.12) / 0.65))
    const settle = travel - 0.076 * windup + 0.054 * rebound
    const drift = Math.sin(Math.PI * travel)
    const carry = reach * (1 - settle + 0.058 * drift)
    x = paint.velocity.x * carry + dx * settle - direction * paint.velocity.y * 0.21 * drift
    y = paint.velocity.y * carry + dy * settle + direction * paint.velocity.x * 0.15 * drift
    angle = spin
  }
  if (open < 1) {
    const field = tidalField(x, y, angle, gather)
    const bead = elapsed <= 0 ? source.radius : paint.radius
    path = melt < 1 ? liquefy(source, melt, field) :
      wrap(index, pattern, direction, phase, radius, bead, fold, field)
  } else {
    path = paintPath(paint, elapsed, x, y, progress)
    angle = 0
  }
  const offset = `translate(${stage.w / 2 + x}px, ${stage.h / 2 + y}px)`
  return {
    offset,
    transform: `${offset} rotate(${angle}deg)`,
    path,
    fromInk: 1 - ramp(gather, 0.01, 0.18),
    toInk: ramp(progress, 0.82, 0.99),
    seal: 1.45 * ramp(fold, 0.9, 1),
    spray: elapsed > 0 ? sprayPath(paint, elapsed, x, y, progress) : '',
    shade: ramp(gather, 0.38, 0.98) * (1 - 0.68 * open) * (1 - ramp(elapsed, 0.13, 0.34)),
    light: `rotate(${-angle}) scale(${radius})`,
    ink: ramp(now, GATHER + slot * 0.15, GATHER + 0.29 + slot * 0.15),
  }
}
