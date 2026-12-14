// New poster pieces use centres so the axes and pivots stay explicit.
// The renderer, paint contour and hit regions consume the same boxes.
export function plate(cx, cy, w, h, rot = 0, r = '0px 0px 0px 0px') {
  return { x: cx - w / 2, y: cy - h / 2, w, h, rot, r }
}

export function disc(cx, cy, diameter) {
  return plate(cx, cy, diameter, diameter, 0, '50% 50% 50% 50%')
}

// Detail is painted in stage coordinates, under the same mask as the link.
export function ink(piece, dark = '', light = '', underlay = '') {
  return { ...piece, ink: { dark, light, underlay } }
}

// One closed contour for hit testing, the SVG in flight and the CSS at rest.
// Commands use endpoint coordinates with zero, one or two Bézier handles.
export function cut(start, ...segments) {
  const pts = []
  let previous = start
  for (const segment of [...segments, start]) {
    const [x, y] = previous
    const [ex, ey] = segment.slice(-2)
    const [a, b, c, d] = segment
    const line = segment.length === 2
    const samples = Math.ceil(Math.hypot(ex - x, ey - y) / 9)
    const steps = line ? samples : Math.max(22, samples)
    if (!steps) continue
    // Repeat vertices at joins to preserve crisp corners in the wet spline.
    pts.push(previous)
    for (let i = 0; i < steps; i++) {
      const t = i / steps
      const s = 1 - t
      const coord = (v, h1, h2, end) => {
        if (line) return s * v + t * end
        if (segment.length === 4) return s * s * v + 2 * s * t * h1 + t * t * end
        return s ** 3 * v + 3 * s * t * (s * h1 + t * h2) + t ** 3 * end
      }
      pts.push([coord(x, a, c, ex), coord(y, b, d, ey)])
    }
    previous = [ex, ey]
  }

  const xs = pts.map(p => p[0])
  const ys = pts.map(p => p[1])
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const w = Math.max(...xs) - left
  const h = Math.max(...ys) - top
  const area = pts.reduce((sum, [x, y], i) => sum + x * ys[(i + 1) % pts.length] - y * xs[(i + 1) % pts.length], 0)
  if (area < 0) pts.reverse()
  // Match the silhouette to its liquid circle by distance along the edge.
  // The best-fit angle keeps concave edges from twisting across the centre.
  let length = 0
  const outline = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length]
    const point = { x: x - left - w / 2, y: y - top - h / 2, a: length }
    length += Math.hypot(nx - x, ny - y)
    return point
  })
  let dot = 0, cross = 0
  for (const p of outline) {
    p.a *= 2 * Math.PI / length
    dot += p.x * Math.cos(p.a) + p.y * Math.sin(p.a)
    cross += p.y * Math.cos(p.a) - p.x * Math.sin(p.a)
  }
  const rotation = Math.atan2(cross, dot)
  for (const p of outline) p.a += rotation
  const clip = 'polygon(' + pts.map(([x, y]) =>
    ((x - left) * 100 / w).toFixed(3) + '% ' + ((y - top) * 100 / h).toFixed(3) + '%',
  ).join(',') + ')'
  return { ...plate(left + w / 2, top + h / 2, w, h), clip, outline }
}

// Keep every detail attached to the same contour as the paint. Coordinates are
// authored in pairs so we can reflect a wing or resize one for a narrower stage.
export function pose(x, y, sx = 1, sy = Math.abs(sx), angle = 0) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const X = (u, v) => Math.round(x + sx * u * c - sy * v * s)
  const Y = (u, v) => Math.round(y + sx * u * s + sy * v * c)
  const marks = d => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, u, v) => X(u, v) + ',' + Y(u, v))
  return (points, dark = '', light = '') => ink(
    cut(...points.map(p => p.map((a, i) => i % 2 ? Y(p[i - 1], a) : X(a, p[i + 1])))),
    marks(dark), marks(light),
  )
}

export function oval(x, y, r, h = r) {
  const dx = r * .552, dy = h * .552
  return `M${x-r},${y}C${x-r},${y-dy} ${x-dx},${y-h} ${x},${y-h}
    C${x+dx},${y-h} ${x+r},${y-dy} ${x+r},${y}
    C${x+r},${y+dy} ${x+dx},${y+h} ${x},${y+h}
    C${x-dx},${y+h} ${x-r},${y+dy} ${x-r},${y}Z`
}

export const spots = (...dots) => dots.map(p => oval(...p)).join('')
