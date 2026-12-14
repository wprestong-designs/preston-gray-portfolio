// Both renderers use the same drawing and stage coordinates.
export function InkPaths({ piece, fill }) {
  const { dark, light, underlay } = piece.ink
  return (
    <>
      {underlay && <path d={underlay} fill="var(--art-paper)" />}
      {/* Leave a narrow paper edge where a dark detail would disappear
          into a dark paint, e.g. the cat's whiskers on the Signal palette. */}
      {dark && (
        <path d={dark} fill="var(--art-ink)" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke"
          stroke={fill && `oklch(from ${fill} 1 0 0 / clamp(0, (0.46 - l) * 4, 0.86))`} />
      )}
      {light && <path d={light} fill="var(--art-paper)" />}
    </>
  )
}

export default function PosterInk({ piece, fill }) {
  return (
    <svg aria-hidden="true" width="100%" height="100%" preserveAspectRatio="none"
      viewBox={[piece.x, piece.y, piece.w, piece.h].join(' ')}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <InkPaths piece={piece} fill={fill} />
    </svg>
  )
}
