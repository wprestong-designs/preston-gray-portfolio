import { useId, useMemo } from 'react'
import { motion, useTransform } from 'motion/react'
import { corners, sliceFrame } from './sphere-geometry.js'

/* Projected inside its own anchor. Only the painted face accepts a pointer,
   so a click still belongs to the right project throughout the turn. */
export default function SphereSlice({ turn, stage, index, source, target, fill }) {
  const id = useId()
  const from = useMemo(() => ({ box: source, radii: corners(source) }), [source])
  const to = useMemo(() => ({ box: target, radii: corners(target) }), [target])
  const frame = useTransform(turn.clock, (t) => sliceFrame(t, stage, index, from, to, turn.direction))
  const transform = useTransform(frame, (f) => f.transform)
  const d = useTransform(frame, (f) => f.path)
  const light = useTransform(frame, (f) => f.light)
  const shade = useTransform(frame, (f) => f.shade)
  const ink = useTransform(frame, (f) => `color-mix(in oklch, currentColor, ${fill} ${100 * f.ink}%)`)
  const cap = useTransform(frame, (f) => f.cap)
  const fleck = useTransform(frame, (f) =>
    `translate(${stage.w / 2}px, ${stage.h / 2}px) rotate(${f.flare}rad) translateX(${f.reach}px) scale(${f.fleck})`,
  )

  return (
    <svg aria-hidden="true" className="comp-slice" data-theme={turn.theme} style={{ color: fill }}>
      <defs>
        {/* A stationary light catches the upper left as the globe turns.
            Paired stops cut a crisp crescent out of the lower edge. */}
        <motion.radialGradient id={id} gradientUnits="userSpaceOnUse"
          cx="-0.36" cy="-0.44" r="1.55" gradientTransform={light}>
          <stop offset="0" stopColor="var(--chrome-paper)" stopOpacity="0.42" />
          <stop offset="0.17" stopColor="var(--chrome-paper)" stopOpacity="0.14" />
          <stop offset="0.4" stopColor="var(--chrome-paper)" stopOpacity="0" />
          <stop offset="0.72" stopColor="var(--chrome-ink)" stopOpacity="0.04" />
          <stop offset="0.72" stopColor="var(--chrome-ink)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--chrome-ink)" stopOpacity="0.32" />
        </motion.radialGradient>
      </defs>
      <motion.g data-theme={turn.nextTheme} style={{ fill: ink }}>
        <motion.g style={{ transform, originX: 0, originY: 0, transformBox: 'view-box' }}>
          <motion.path d={d} pointerEvents="visiblePainted" />
          <motion.path d={d} fill={`url(#${id})`} opacity={shade} />
          <motion.path d={cap} fill="var(--chrome-paper)" opacity="0.42" />
        </motion.g>
        <motion.g style={{ transform: fleck, originX: 0, originY: 0, transformBox: 'view-box' }}>
          <rect x="-24" y="-8" width="48" height="16" rx={index % 2 ? 0 : 8} />
          <circle cx="-36" cy="34" r="7" />
        </motion.g>
      </motion.g>
    </svg>
  )
}
