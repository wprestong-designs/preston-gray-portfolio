import { useId, useMemo } from 'react'
import { motion, useTransform } from 'motion/react'
import { preparePaint } from './paint-geometry.js'
import { InkPaths } from './PosterInk.jsx'
import { corners, prepareSource, sliceFrame } from './sphere-geometry.js'

/* Projected inside its own anchor. Only the painted face accepts a pointer,
   so a click still belongs to the right project throughout the turn. */
export default function SphereSlice({ turn, stage, index, source, target, velocity, fill }) {
  const id = useId()
  const from = useMemo(() => prepareSource(source, stage, index), [source, stage, index])
  const to = useMemo(() => ({ box: target, radii: corners(target) }), [target])
  const paint = useMemo(() => preparePaint(to, velocity, index), [to, velocity, index])
  const frame = useTransform(turn.clock, (t) => sliceFrame(t, stage, index, from, turn.direction, paint, turn.pattern))
  const transform = useTransform(frame, (f) => f.transform)
  const d = useTransform(frame, (f) => f.path)
  const light = useTransform(frame, (f) => f.light)
  const shade = useTransform(frame, (f) => f.shade)
  const ink = useTransform(frame, (f) => `color-mix(in oklch, currentColor, ${fill} ${100 * f.ink}%)`)
  const fromInk = useTransform(frame, (f) => f.fromInk)
  const toInk = useTransform(frame, (f) => f.toInk)
  const seal = useTransform(frame, (f) => f.seal)
  const cap = useTransform(frame, (f) => f.cap)
  const spray = useTransform(frame, (f) => f.spray)
  const offset = useTransform(frame, (f) => f.offset)

  return (
    <svg aria-hidden="true" className="comp-slice" data-theme={turn.theme} style={{ color: fill }}>
      <defs>
        {(source.ink || target.ink) && <clipPath id={id + '-cut'}><motion.path d={d} /></clipPath>}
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
          <motion.path d={d} pointerEvents="visiblePainted" stroke={ink} strokeWidth={seal} strokeLinejoin="round" />
          <motion.path d={d} fill={`url(#${id})`} opacity={shade} />
          <motion.path d={cap} fill="var(--chrome-paper)" opacity="0.42" />
          {(source.ink || target.ink) && (
            <g clipPath={'url(#' + id + '-cut)'}>
              {source.ink && (
                <motion.g opacity={fromInk} data-theme={turn.theme} transform={`translate(${-source.x - source.w / 2} ${-source.y - source.h / 2})`}>
                  <InkPaths piece={source} fill={fill} />
                </motion.g>
              )}
              {target.ink && (
                <motion.g opacity={toInk} transform={`translate(${-target.x - target.w / 2} ${-target.y - target.h / 2})`}>
                  <InkPaths piece={target} fill={fill} />
                </motion.g>
              )}
            </g>
          )}
        </motion.g>
        <motion.path className="comp-spray" d={spray} style={{ transform: offset }} />
      </motion.g>
    </svg>
  )
}
