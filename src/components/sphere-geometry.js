/*
 * Orthographic cross-sections of the poster ball. One section per real
 * project, painted from bottom to top. The same curves describe both
 * the flat poster and the turned section, including the elliptical corners
 * of pinwheel. Only the control points move. No mesh, texture or clip mask.
 */
import { BURST_SECONDS, paintPath, sprayPath } from './paint-geometry.js'

export const GATHER = 1.04
export const RELEASE = GATHER + 0.82
export const IMPACT = RELEASE + BURST_SECONDS
export const REFLOW = IMPACT + 1.55
export const TURN_SECONDS = REFLOW + 1.88
const CUTS = [-1, -0.72, -0.46, -0.13, 0.21, 0.54, 1]
const K = 4 * (Math.SQRT2 - 1) / 3 // cubic quarter ellipse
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

// A horizontal cut of a tilted sphere is an ellipse. Its front arc meets
// the outside silhouette at y = h / cos(pitch). Fit each half with a cubic
// from the centre of the rim to that tangent, mirrored left and right.
function rim(h, neighbor, radius, sin, cos) {
  if (Math.abs(h) === 1) {
    // At a pole the outside arc runs all the way to the next rim.
    // The straight side of a flat tile shrinks to a single tangent.
    const delta = Math.acos(h * neighbor / cos)
    const x = radius * Math.sin(delta)
    const y = h * radius * Math.cos(delta)
    const d = (4 / 3) * Math.tan(delta / 4)
    return { x, y, mid: h * radius, dx: radius * d, cx: x - h * y * d, cy: y + h * x * d }
  }
  const r = radius * Math.sqrt(1 - h * h)
  const y = radius * h / cos
  const x = Math.sqrt(radius * radius - y * y)
  const mid = radius * h * cos + r * sin
  const angle = Math.acos(y * sin / r)
  const dx = r * (4 / 3) * Math.tan(angle / 4)
  return { x, y, mid, dx, cx: x - dx * Math.cos(angle), cy: y + dx * sin * Math.sin(angle) }
}

// Four corners and two side arcs meet in the same winding order for any
// layout. This keeps even the nested and diamond layouts solid throughout.
function section(box, radii, a, b, back, radius, t) {
  const w = box.w / 2
  const h = box.h / 2
  const side = 4 / 3 * Math.tan((Math.asin(b.y / radius) - Math.asin(a.y / radius)) / 4)
  const ease = Math.sin(Math.PI * t)
  const round = (v) => mix(v, Math.min(w, h), ease)
  const corner = (i, sx, sy, edge, inner = false) => {
    const rx = round(radii[i][0])
    const ry = round(radii[i][1])
    const straight = (2 * h - ry - round(radii[3 - i][1])) / 3
    const x = sx * mix(w, edge.x, t)
    const y = mix(sy * (h - ry), edge.y, t)
    // Rotate both handles on the same tangent. Interpolating the handles
    // independently puts a kink where a flat side turns into a circular arc.
    const angle = t * Math.asin(edge.y / radius)
    const ux = sx * sy * Math.sin(angle)
    const uy = -sy * Math.cos(angle)
    const incoming = mix(K * ry, Math.hypot(edge.x - edge.cx, edge.y - edge.cy), t)
    const outgoing = mix(straight, side * radius, t)
    return {
      start: [sx * (w - rx) * (1 - t), mix(sy * h, edge.mid, t)],
      c1: [sx * mix(w - rx + K * rx, edge.dx, t), mix(sy * h, edge.mid, t)],
      c2: inner
        ? [sx * mix(w, edge.cx, t), mix(sy * (h - ry + K * ry), edge.cy, t)]
        : [x - ux * incoming, y - uy * incoming],
      end: [x, y],
      side: [x + ux * outgoing, y + uy * outgoing],
    }
  }
  const left = corner(0, -1, -1, back)
  const right = corner(1, 1, -1, back)
  const tl = corner(0, -1, -1, a, true)
  const tr = corner(1, 1, -1, a, true)
  const br = corner(2, 1, 1, b)
  const bl = corner(3, -1, 1, b)
  // The back rim and front rim share their endpoints at every frame.
  // The cut face can't detach, even as an asymmetric tile folds up.
  const upper = `M${left.end} C${left.c2} ${left.c1} ${left.start} L${right.start} C${right.c1} ${right.c2} ${right.end}`
  return {
    path: `${upper} C${right.side} ${br.side} ${br.end} C${br.c2} ${br.c1} ${br.start}
      L${bl.start} C${bl.c1} ${bl.c2} ${bl.end} C${bl.side} ${left.side} ${left.end}Z`,
    cap: a === back ? '' : `${upper} C${tr.c2} ${tr.c1} ${tr.start} L${tl.start} C${tl.c1} ${tl.c2} ${tl.end}Z`,
  }
}

// Inertia on the approach: drift a little at first, then accelerate into
// the centre. The tangent returns to zero as each piece seats in the ball.
function pull(t) {
  return t ** 3 * (4 - 3 * t)
}

export function sliceFrame(time, stage, index, from, to, direction, paint) {
  const now = time * TURN_SECONDS
  const slot = index / (CUTS.length - 2)
  const start = 0.125 * slot
  const gather = pull(clamp((now - start) / (GATHER - start - 0.07 * (1 - slot))))
  const elapsed = now - RELEASE - (1 - slot) * 0.022
  const open = ramp(elapsed, 0, 0.052)
  const fold = gather * (1 - open)
  // The spin accelerates as the mass contracts. A small precession tips
  // the pole toward the viewer before the last squeeze and release.
  const roll = ramp(now, 0.39, GATHER + 0.78)
  const pressure = clamp((now - GATHER) / (RELEASE - GATHER))
  // The ball winds up as its radius falls to a fifth of its original
  // size. Keep the centre fixed until the instant the pressure lets go.
  const squeeze = pressure ** 1.68
  const spin = direction * (-54 + 173 * roll + 182 * squeeze)
  const pitch = (12 + 10 * Math.sin(roll * 2 * Math.PI) + 9 * squeeze) * Math.PI / 180
  const radius = 204 - 163 * squeeze + 90 * open

  // Only surface tension and gravity act on the splat until REFLOW.
  const progress = clamp((now - REFLOW - slot * 0.20) /
    (TURN_SECONDS - REFLOW - slot * 0.25))
  let x, y, angle, path, cap
  if (elapsed <= 0) {
    const { box } = from
    const dx = box.x + (box.w - stage.w) / 2
    const dy = box.y + (box.h - stage.h) / 2
    // The inward pull has some angular momentum. All six slots are
    // exactly concentric before the final squeeze and palette change.
    const arc = direction * 1.32 * gather * (1 - gather)
    x = dx * (1 - gather) - dy * arc
    y = dy * (1 - gather) + dx * arc
    angle = mix(box.rot, spin, gather)
  } else {
    // Launch along the six throws, carrying the paint past its mark
    // before it catches and pulls into the receiving project.
    const { x: dx, y: dy } = paint.destination
    // Project the approach from depth. The centre travels first,
    // then the mass flattens outwards as it hits the surface.
    const flight = clamp(elapsed / BURST_SECONDS)
    const z = flight / (1.64 - 0.64 * flight)
    const reach = 1 - (1 - z) ** 3 + 0.09 * Math.sin(Math.PI * ramp(flight, 0.36, 1))
    // The pool resists the first tug, accelerates along an arc and
    // carries slightly past the destination before the rim catches up.
    const windup = Math.sin(Math.PI * ramp(progress, 0.02, 0.39))
    const rebound = Math.sin(Math.PI * ramp(progress, 0.64, 0.96))
    const travel = pull(clamp((progress - 0.12) / 0.65))
    const settle = travel - 0.076 * windup + 0.054 * rebound
    const drift = Math.sin(Math.PI * travel)
    const carry = reach * (1 - settle + 0.058 * drift)
    x = paint.velocity.x * carry + dx * settle - direction * paint.velocity.y * 0.21 * drift
    y = paint.velocity.y * carry + dy * settle + direction * paint.velocity.x * 0.15 * drift + 16 * ramp(elapsed, BURST_SECONDS, 1.94) * (1 - settle)
    angle = spin
  }
  if (open < 1) {
    // Each section first contracts to a bead. Its circular perimeter is
    // shared with the paint spline on the first liquid frame.
    const sin = Math.sin(pitch)
    const cos = Math.cos(pitch)
    const top = CUTS[index]
    const bottom = CUTS[index + 1]
    const a = rim(top, bottom, radius, sin, cos)
    const b = rim(bottom, top, radius, sin, cos)
    const back = top === -1 ? a : rim(top, bottom, radius, -sin, cos)
    const { box, radii } = elapsed <= 0 ? from : paint.bead
    const face = section(box, radii, a, b, back, radius, fold)
    path = face.path
    cap = face.cap
  } else {
    const face = paintPath(paint, elapsed, x, y, progress)
    path = face.path
    cap = face.glints
    angle = 0
  }
  const offset = `translate(${stage.w / 2 + x}px, ${stage.h / 2 + y}px)`
  return {
    offset,
    transform: `${offset} rotate(${angle}deg)`,
    path, cap,
    spray: elapsed > 0 ? sprayPath(paint, elapsed, x, y, progress) : '',
    shade: smooth(gather) * (1 - 0.68 * open) * (1 - ramp(elapsed, 0.13, 0.34)),
    light: `rotate(${-angle}) scale(${radius})`,
    ink: ramp(now, GATHER + slot * 0.15, GATHER + 0.29 + slot * 0.15),
  }
}
