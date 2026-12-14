/* Live project contours, drawn in stage coordinates on a single clock. */
import { POSTER_IDS } from './poster-scenes.js'
import { BURST_SECONDS, contour, paintPath, sprayPath } from './paint-geometry.js'

// The vibration fades into the melt. One revolution of the falling
// paint feeds straight into the spin, with no ease-out at the handoff.
const VIBRATION_SECONDS = 0.72
const VIBRATION_HZ = 13
const MELT_START = 0.44
const WIND_START = 0.60
const WIND_POWER = 1.8
// Play the middle of the pull faster, keeping its entry and exit velocities.
const CONTACT = 1.57
const ADVANCE = 0.22
export const GATHER = CONTACT - ADVANCE
export const RELEASE = GATHER + 0.74
export const IMPACT = RELEASE + BURST_SECONDS
export const REFLOW = IMPACT + 0.30
export const TURN_SECONDS = REFLOW + 1.88
// Carry the winding speed into the sphere, then add a full revolution
// while still reaching the original launch angle at release.
const ENTRY_ARC = 360 * WIND_POWER * (RELEASE - GATHER) / (CONTACT - WIND_START)
const SPIN_ARC = 360 + 301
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
  // Limit vibration at the frame edge. Use the silhouette’s actual bounds
  // so rotated rings and full-bleed illustrations stay in frame.
  let roomX = stage.w / 2, roomY = stage.h / 2
  for (const p of points) {
    roomX = Math.min(roomX, stage.w / 2 - Math.abs(dx + p.x))
    roomY = Math.min(roomY, stage.h / 2 - Math.abs(dy + p.y))
  }
  const travelX = Math.min(5, Math.max(0, roomX - 1))
  const travelY = Math.min(5, Math.max(0, roomY - 1))
  return { dx, dy, distance, travelX, travelY, radius, points }
}

function join(points) {
  return 'M' + points.join('L') + 'Z'
}

const xy = (x, y) => Math.round(10 * x) / 10 + ' ' + Math.round(10 * y) / 10

// Curl the paint around the shared centre in stage coordinates.
// The near edge falls ahead of the rim. As the radius collapses the lag
// vanishes, so each stream winds onto the same surface without a cut.
function gravity(stage, x, y, angle, now, direction, crush) {
  if (now <= MELT_START || now >= CONTACT) return xy
  const c = Math.cos(angle * PI / 180), s = Math.sin(angle * PI / 180)
  const fall = clamp((now - WIND_START) / (CONTACT - WIND_START))
  const wind = 2 * PI * fall ** WIND_POWER
  const lag = 0.86 * wind * (1 - ramp(fall, 0.49, 0.89))
  const bank = 1 - 0.08 * crush
  const tuck = ramp(now, MELT_START, WIND_START + 0.15)
  // Keep the outside arc in frame along the short side of the stage.
  const room = Math.min(stage.w, stage.h) / 2 - 208 - 5
  const edge = v => Math.abs(v) < 208 ? v :
    mix(v, Math.sign(v) * (208 + room * Math.tanh((Math.abs(v) - 208) / room)), tuck)
  return (u, v) => {
    const a = x + c * u - s * v
    const b = y + s * u + c * v
    const turn = direction * (wind - lag * ramp(Math.hypot(a, b), 40, 415))
    const cos = Math.cos(turn), sin = Math.sin(turn)
    let px = (a * cos - b * sin) * bank
    let py = (b * cos + a * sin) / bank
    if (stage.w < stage.h) px = edge(px)
    else py = edge(py)
    // Convert back to the anchor’s coordinates for both drawing and hit testing.
    return xy((px - x) * c + (py - y) * s, (py - y) * c - (px - x) * s)
  }
}

// The leading edge stretches toward the centre while the back resists.
function tidalField(x, y, angle, gather) {
  const turn = angle * PI / 180
  const c = Math.cos(turn), s = Math.sin(turn)
  const distance = Math.hypot(x, y, 64)
  const nx = -(x * c + y * s) / distance
  const ny = (x * s - y * c) / distance
  const force = ramp(gather, 0.04, 0.38) * (1 - ramp(gather, 0.62, 0.88))
  return (u, v, r) => {
    const lead = u * nx + v * ny
    const stretch = Math.max(0, distance - r) * force * (0.76 * Math.max(0, lead) ** 2 + 0.06 * lead)
    const width = r * (1 - 0.09 * force)
    return [u * width + nx * stretch, v * width + ny * stretch]
  }
}

function liquefy(source, t, field, project) {
  const { radius, points } = source
  const strain = Math.sin(PI * t)
  return join(points.map(p => {
    const melt = smooth(clamp(t + 0.15 * p.lead * strain))
    const [x, y] = field(p.u, p.v, radius * (1 + 0.11 * strain * p.wave))
    return project(mix(p.x, x, melt), mix(p.y, y, melt))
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

function wrap(index, pattern, direction, phase, radius, bead, fold, field, project) {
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
    points.push(project(
      mix(x, radius * (u * c - v * s), fold),
      mix(y, radius * (v * c + u * s), fold),
    ))
  }
  return join(points)
}

export function sliceFrame(time, stage, index, source, direction, paint, pattern) {
  const now = time * TURN_SECONDS
  // Smoothly advance the existing poses after the last vibration. The
  // spin and paint still use elapsed seconds relative to their own cues.
  const pullTime = now + ADVANCE * ramp(now, VIBRATION_SECONDS + 0.06, GATHER)
  const slot = index / (COUNT - 1)
  // Distant shapes lag the first tug while the nearest colours start to turn.
  const start = 0.08 * slot + 0.09 * source.distance / 600
  const onset = MELT_START + start * 0.55
  const gather = clamp((pullTime - onset) / (CONTACT - onset - 0.04 * (1 - slot)))
  const melt = ramp(gather, 0, 0.42)
  const elapsed = now - RELEASE - (1 - slot) * 0.022
  const open = ramp(elapsed, 0, 0.052)
  const fold = ramp(gather, 0.65, 0.905) * (1 - open)
  const roll = ramp(pullTime, MELT_START + 0.46, RELEASE + ADVANCE)
  const run = clamp((now - GATHER) / (RELEASE - GATHER))
  const squeeze = run ** 2.6
  const spin = direction * (-360 + ENTRY_ARC * run + (SPIN_ARC - ENTRY_ARC) * squeeze)
  const phase = roll * 2 * PI + 1.3 * squeeze
  // A quick compression as the last edges snap into the sphere.
  const crush = now < GATHER ? Math.sin(PI * ramp(pullTime, CONTACT - 0.22, CONTACT)) : 0
  const radius = 204 - 163 * squeeze + 90 * open - 14 * crush
  const progress = clamp((now - REFLOW - slot * 0.20) /
    (TURN_SECONDS - REFLOW - slot * 0.25))
  let x, y, angle, path
  if (elapsed <= 0) {
    const { dx, dy } = source
    const fall = pull(clamp(gather / 0.91))
    // Keep colours from nested shapes visible as they peel apart.
    const orbit = index * SECTOR
    const drift = (106 - 92 * ramp(source.distance, 55, 310)) * melt * (1 - fold)
    x = dx * (1 - fall) + drift * Math.cos(orbit)
    y = dy * (1 - fall) + drift * Math.sin(orbit)
    angle = now < GATHER ? 0 : spin

    // Vibrate about each piece’s centre without rocking the illustration.
    // Offset the phases so neighbouring colours move independently.
    const t = (now - start * 0.32) / VIBRATION_SECONDS
    if (t > 0 && t < 1) {
      const gain = ramp(t, 0, 0.42) * (1 - ramp(t, 0.76, 1))
      const wave = 2 * PI * VIBRATION_HZ * now + 3 * orbit
      x += source.travelX * gain * Math.sin(wave)
      y += source.travelY * gain * 0.55 * Math.cos(wave)
    }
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
    const project = gravity(stage, x, y, angle, pullTime, direction, crush)
    const field = tidalField(x, y, angle, gather)
    const bead = elapsed <= 0 ? source.radius : paint.radius
    path = melt < 1 ? liquefy(source, melt, field, project) :
      wrap(index, pattern, direction, phase, radius, bead, fold, field, project)
  } else {
    path = paintPath(paint, elapsed, x, y, progress)
    angle = 0
  }
  const offset = `translate(${stage.w / 2 + x}px, ${stage.h / 2 + y}px)`
  return {
    offset,
    transform: `${offset} rotate(${angle}deg)`,
    path,
    fromInk: 1 - ramp(gather, 0.055, 0.18),
    toInk: ramp(progress, 0.82, 0.99),
    seal: 1.45 * ramp(fold, 0.9, 1),
    spray: elapsed > 0 ? sprayPath(paint, elapsed, x, y, progress) : '',
    shade: ramp(gather, 0.66, 0.96) * (1 - 0.68 * open) * (1 - ramp(elapsed, 0.13, 0.34)),
    light: `rotate(${-angle}) scale(${radius})`,
    ink: ramp(now, GATHER + slot * 0.15, GATHER + 0.29 + slot * 0.15),
  }
}
