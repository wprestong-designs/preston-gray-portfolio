/*
 * PosterIntro — the pre-rendered "paste-up" clip (scripts/intro/) that plays
 * once per browser session over the poster stage, then hands off to the live
 * DOM poster. Owner-approved exception to the Framer-only motion rule: the
 * clip is a video; the handoff itself is a motion/react MICRO fade (0.2s).
 *
 * Contract with the clip: its frame IS the stage rectangle plus CLIP_BLEED
 * on every side (same fit transform as .comp__stage) and its last ~6 frames are a still of the
 * opening poster (registration × memphis), so a 0.2s cross-fade is the whole
 * handoff. The layer is an opaque paper cover over the stage wrapper; the
 * poster renders fully underneath it from the first paint (links in the DOM,
 * focusable). The layer never takes pointer events.
 *
 * The <video> decodes but is not rendered (display: none); its frames are
 * painted into a <canvas> with the stage's fit transform. A rendered <video>
 * this size becomes Chrome's LCP element on phones (measured: 5 of 6 loads
 * at 390×844, at any opacity), displacing the headline; a canvas is never
 * an LCP candidate.
 *
 * Gating lives in Poster.jsx (shouldPlayIntro), which also marks the session.
 *
 * Never blank: no start within START_TIMEOUT_MS, a rejected play(), a media
 * error or a mid-clip stall past STALL_MS all abandon to the same fade.
 */
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import landscapeWebm from '../assets/intro/intro-landscape.webm'
import landscapeMp4 from '../assets/intro/intro-landscape.mp4'
import portraitWebm from '../assets/intro/intro-portrait.webm'
import portraitMp4 from '../assets/intro/intro-portrait.mp4'

const SOURCES = {
  landscape: { webm: landscapeWebm, mp4: landscapeMp4 },
  portrait: { webm: portraitWebm, mp4: portraitMp4 },
}

const START_TIMEOUT_MS = 800
const STALL_MS = 400
const END_MARGIN_S = 0.1
const FADE_S = 0.2 // MICRO content fade
// Design px the clip extends past the stage on every side. The DOM poster
// bleeds shapes up to 20px past the stage into the wrapper's gutters; a clip
// rendered with that margin covers them too. 0 = the clip is exactly the stage.
const CLIP_BLEED = 20 // = the exported geometry's `bleed` (scripts/intro)

export default function PosterIntro({ orientation, stage, fit, fitMeasured, skip, onDone }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  // The clip is chosen once; an orientation change mid-intro skips it.
  const [clipOrientation] = useState(orientation)
  const [fading, setFading] = useState(false)
  const rotated = orientation !== clipOrientation
  const leaving = fading || skip || rotated

  // Drive playback: play as soon as it can, paint each frame, abandon on any
  // failure, hand off on the final still.
  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    // React sets `muted` as a property only; muted-autoplay policies (iOS
    // Safari) are happiest with the attribute present too.
    video.defaultMuted = true
    video.muted = true
    let done = false
    let started = false
    let lastTime = -1
    let lastProgress = 0
    let painted = -1
    let raf = 0
    const paint = () => {
      if (!ctx || video.readyState < 2 || video.currentTime === painted) return
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      painted = video.currentTime
    }
    const finish = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      clearTimeout(startTimer)
      setFading(true)
    }
    const startTimer = setTimeout(() => {
      if (!started) finish()
    }, START_TIMEOUT_MS)
    const tick = (now) => {
      paint()
      if (done) {
        // keep painting through the fade until the clip rests on its still
        if (!video.ended && !video.paused) raf = requestAnimationFrame(tick)
        return
      }
      const t = video.currentTime
      const dur = video.duration
      if (started) {
        if (Number.isFinite(dur) && dur > 0 && t >= dur - END_MARGIN_S) {
          finish()
        } else if (t !== lastTime) {
          lastTime = t
          lastProgress = now
        } else if (now - lastProgress > STALL_MS) {
          finish()
        }
      }
      raf = requestAnimationFrame(tick)
    }
    const onPlaying = () => {
      if (started) return
      started = true
      lastTime = video.currentTime
      lastProgress = performance.now()
      clearTimeout(startTimer)
    }
    video.addEventListener('playing', onPlaying)
    video.addEventListener('ended', finish)
    video.addEventListener('error', finish)
    // With <source> children a failed load errors on the LAST source, not
    // the video (source errors don't bubble).
    const lastSource = video.querySelector('source:last-of-type')
    lastSource?.addEventListener('error', finish)
    // play() is requested at once rather than on canplay: iOS Safari does
    // not buffer for preload until playback is asked for, so waiting on
    // canplay there would always hit the start timeout. The promise resolves
    // when playback can actually start.
    const p = video.play()
    if (p && typeof p.catch === 'function') p.catch(finish)
    raf = requestAnimationFrame(tick)
    return () => {
      done = true
      cancelAnimationFrame(raf)
      clearTimeout(startTimer)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('ended', finish)
      video.removeEventListener('error', finish)
      lastSource?.removeEventListener('error', finish)
    }
  }, [])

  // Any input skips at once: nobody waits on an animation. Pointer-events
  // stay off the layer, so the same input still reaches the poster.
  useEffect(() => {
    if (leaving) return undefined
    const skipNow = () => setFading(true)
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    events.forEach((e) => window.addEventListener(e, skipNow, { capture: true, passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, skipNow, { capture: true }))
  }, [leaving])

  const src = SOURCES[clipOrientation]
  return (
    <motion.div
      className="poster-intro"
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: FADE_S, ease: 'linear' }}
      onAnimationComplete={(def) => {
        if (def.opacity === 0) onDone()
      }}
    >
      <video
        ref={videoRef}
        className="poster-intro__video"
        muted
        playsInline
        preload="auto"
        tabIndex={-1}
        disablePictureInPicture
        aria-hidden="true"
      >
        <source src={src.webm} type="video/webm" />
        <source src={src.mp4} type="video/mp4" />
      </video>
      {/* .comp__stage's fit transform (less the bleed); hidden until the
          wrapper is measured (fit starts at scale 1) and after a rotation.
          Until the first frame is painted the canvas is paper, like the
          clip's own frame 1. */}
      <canvas
        ref={canvasRef}
        className="poster-intro__clip"
        style={{
          width: stage.w + 2 * CLIP_BLEED,
          height: stage.h + 2 * CLIP_BLEED,
          transform: `translate(${fit.x - CLIP_BLEED * fit.scale}px, ${fit.y - CLIP_BLEED * fit.scale}px) scale(${fit.scale})`,
          visibility: fitMeasured && !rotated ? 'visible' : 'hidden',
        }}
      />
    </motion.div>
  )
}
