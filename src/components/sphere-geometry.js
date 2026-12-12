/*
 * Orthographic cross-sections of the poster ball. One section per real
 * project, painted from bottom to top. The same curves describe both
 * the flat poster and the turned section, including the elliptical corners
 * of pinwheel. Only the control points move. No mesh, texture or clip mask.
 */
export const TURN_SECONDS = 1.25
const CUTS = [-1, -0.72, -0.46, -0.13, 0.21, 0.54, 1]
const K = 4 * (Math.SQRT2 - 1) / 3 // cubic quarter ellipse
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v) => Math.max(0, Math.min(1, v))
const smooth = (t) => t * t * (3 - 2 * t)
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)))

// CSS Backgrounds §4.5: scale all four corners together where they overlap.
export function corners({ r, w, h }) {
  const radii = r.split(' ').map((v) => {
    const n = parseFloat(v)
    return v.endsWith('%') ? [w * n / 100, h * n / 100] : [n, n]
  })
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

export function sliceFrame(time, stage, index, from, to, direction) {
  // Half a second to gather, a quarter turn under compression, then a
  // quick throw and a short recoil. Offsets disappear at the seams.
  const launch = time >= 0.5
  const { box, radii } = launch ? to : from
  const slot = index / (CUTS.length - 2)
  const gather = ramp(time, slot * 0.09, 0.36 + slot * 0.04)
  const out = clamp((time - 0.6 - (1 - slot) * 0.04) / (0.36 + slot * 0.04))
  const release = 1 - (1 - out) ** 3
  const fold = gather * (1 - smooth(release))
  const recoil = Math.sin(out * Math.PI) * (1 - out)
  const travel = 1 - gather + release + 0.24 * recoil
  const roll = ramp(time, 0.18, 0.8)
  const spin = direction * mix(-60, 67, roll)
  const pitch = (12 + 11 * Math.sin(roll * Math.PI)) * Math.PI / 180
  const sin = Math.sin(pitch)
  const cos = Math.cos(pitch)
  const radius = 198 - 42 * ramp(time, 0.39, 0.56) + 64 * ramp(time, 0.56, 0.69)
  const top = CUTS[index]
  const bottom = CUTS[index + 1]
  const a = rim(top, bottom, radius, sin, cos)
  const b = rim(bottom, top, radius, sin, cos)
  const back = top === -1 ? a : rim(top, bottom, radius, -sin, cos)
  const angle = mix(box.rot, spin, fold)
  // The centre travels on a curved path. On launch, give even a concentric
  // destination six distinct outward trajectories before the shapes settle.
  const dx = box.x + box.w / 2 - stage.w / 2
  const dy = box.y + box.h / 2 - stage.h / 2
  const arc = direction * (launch ? -1 : 1) * 0.46 * fold * (1 - fold)
  const flare = (index * Math.PI / 3) - Math.PI / 2
  const kick = 225 * recoil
  const x = stage.w / 2 + dx * travel - dy * arc + kick * Math.cos(flare)
  const y = stage.h / 2 + dy * travel + dx * arc + kick * Math.sin(flare)
  return {
    transform: `translate(${x}px, ${y}px) rotate(${angle}deg)`,
    ...section(box, radii, a, b, back, radius, fold),
    shade: smooth(fold),
    light: `rotate(${-angle}) scale(${radius})`,
    ink: ramp(time, 0.39 + slot * 0.1, 0.49 + slot * 0.1),
    // A short arc of small, printed shapes travels ahead of each section.
    fleck: Math.sin(Math.PI * clamp(out / 0.84)),
    flare: flare + direction * 0.32 * release,
    reach: 150 + 370 * release,
  }
}
