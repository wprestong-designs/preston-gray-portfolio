/*
 * ProofMedia (G1) — one overlay media item in a print-shop CSS frame
 * ('browser' | 'phone' | 'plain' — never skeuomorphic device images).
 *
 * Videos: muted, looping, playsinline, no native controls. The <video>
 * element mounts only when its panel is NEAR the viewport (driven by the
 * overlay's scroll progress — native lazy is unreliable under the
 * horizontal transform) and plays only while its panel is ACTIVE. Reduced
 * motion: the poster renders instead, with a subtle play-on-tap affordance —
 * autoplay never happens.
 *
 * WCAG 2.2.2 (pause, stop, hide): every mounted clip carries a visible
 * pause/play toggle (44px, keyboard-operable, name flips with state) and
 * a click on the clip itself toggles too — in every motion mode. A
 * user-paused clip stays paused across panel changes. The video's
 * accessible name is its caption (aria-labelledby).
 *
 * A video item with no sources yet (srcMp4/srcWebm null) renders its
 * poster with a CLIP PENDING mark — the pre-capture placeholder state.
 * A `pendingNote` overrides that mark's wording per item.
 *
 * P2 HARD BLOCK: `crmVerified: false` renders POSTER-ONLY — the <video>
 * element is never emitted until Preston flips the flag in projects.js
 * (synthetic-demo verification, see media-manifest.md checkboxes).
 */
import { useEffect, useId, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { useLightbox } from './lightbox-context.js'

/* Intrinsic size of a proof still, read from the capture naming convention
   in src/assets/shots (verified against the files: desktop shots are 1920×1200
   except for the 1920×960 Ourco gallery, every phone shot 780×1688 and its -480w derivative 480×1038).
   Works on the dev path and the hashed build name alike. Giving the <img>
   width/height means the lazy image (and the "Expand" button wrapping it)
   holds its real aspect ratio before it loads — no 0-height focus target,
   no layout shift. Unknown names return {} and fall back to natural size. */
function intrinsicSize(src) {
  const name = String(src ?? '').split('/').pop()
  if (/-480w[-.]/.test(name)) return { width: 480, height: 1038 }
  if (/-mobile[-.]/.test(name)) return { width: 780, height: 1688 }
  if (/^ourco-gallery-desktop[-.]/.test(name)) return { width: 1920, height: 960 }
  if (/-desktop[-.]/.test(name)) return { width: 1920, height: 1200 }
  return {}
}

export default function ProofMedia({ item, active = false, near = false, crop, startOnRequest = false }) {
  const reducedMotion = useReducedMotion()
  const { open: openLightbox } = useLightbox()
  const videoRef = useRef(null)
  const [tapPlay, setTapPlay] = useState(startOnRequest)
  const [mounted, setMounted] = useState(false)
  // C: the viewer's own say over playback (non-reduced motion). 'auto'
  // follows the panel (play while active); 'paused' sticks until they
  // press play; 'playing' is a play pressed on a not-yet-active panel and
  // falls back to 'auto' the next time the panel's activity changes.
  const [userPlay, setUserPlay] = useState('auto')
  const [lastActive, setLastActive] = useState(active)
  if (lastActive !== active) {
    setLastActive(active)
    if (!active && tapPlay) setTapPlay(false)
    if (userPlay === 'playing') setUserPlay('auto')
  }
  const captionId = useId()

  const gated = item.crmVerified === false
  const hasVideo =
    item.kind === 'video' && !gated && (item.srcMp4 || item.srcWebm)
  const wantsVideo = hasVideo && (reducedMotion ? tapPlay : near)
  const shouldPlay =
    hasVideo &&
    (reducedMotion
      ? tapPlay
      : userPlay === 'auto'
        ? active
        : userPlay === 'playing')
  const togglePlay = () => {
    if (reducedMotion) setTapPlay((p) => !p)
    else setUserPlay(shouldPlay ? 'paused' : 'playing')
  }
  const clipName = item.caption ?? item.alt ?? 'project video'

  // Render-phase latch: once wanted, keep the element mounted so loops
  // don't restart on panel exit/enter — we only pause it.
  if (wantsVideo && !mounted) setMounted(true)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (shouldPlay) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [shouldPlay, mounted])

  const frame = item.frame ?? 'plain'

  return (
    <figure className={`pm pm--${frame}${item.fit ? ' pm--fit' : ''}`}>
      <div className="pm__frame">
        {frame === 'browser' && (
          <div className="pm__chrome">
            <span className="pm__dots">
              <i />
              <i />
              <i />
            </span>
            {item.caption && (
              <span className="pm__url" id={`${captionId}-cap`}>
                {item.caption}
              </span>
            )}
          </div>
        )}

        {item.kind === 'image' && (
          // M1: a <picture> serves the approved mobile CROP under 700px (real
          // asset + srcset, never a scaled desktop file) and the desktop still
          // otherwise. Tap/enter opens the full image in the lightbox (M2).
          <button
            type="button"
            className="pm__open"
            aria-label={`Expand: ${item.caption ?? item.alt ?? 'image'}`}
            onClick={(e) => openLightbox({ ...item, lightboxSrc: item.src }, e.currentTarget)}
          >
            <picture>
              {item.mobile && (
                <source
                  media="(max-width: 700px)"
                  srcSet={item.mobile.srcSet}
                  sizes="100vw"
                  {...intrinsicSize(item.mobile.srcSet.split(/[\s,]+/)[0])}
                />
              )}
              <img
                src={item.src}
                alt={item.alt ?? item.caption ?? ''}
                loading="lazy"
                {...intrinsicSize(item.src)}
              />
            </picture>
            {/* A: phones — a quiet "opens larger" mark on the frame (CSS
                shows it in the phone stack only; the button already carries
                the accessible name) */}
            <span className="pm__zoom" aria-hidden="true" />
          </button>
        )}

        {item.kind === 'video' && !hasVideo && (
          <div className="pm__pending-wrap">
            <img src={item.poster} alt={item.alt ?? item.caption ?? ''} loading="lazy" />
            <span className="pm__pending">
              {gated ? 'Pending verification' : item.pendingNote ?? 'Clip pending'}
            </span>
          </div>
        )}

        <ClipWindow crop={crop}>
          {hasVideo && !mounted && (
            <div className="pm__pending-wrap">
              <img src={item.poster} alt={item.alt ?? item.caption ?? ''} loading="lazy" />
              {reducedMotion && (
                <button
                  type="button"
                  className="pm__play"
                  aria-label={`Play clip: ${item.caption ?? 'project video'}`}
                  onClick={() => setTapPlay(true)}
                >
                  &#9654;
                </button>
              )}
            </div>
          )}

          {hasVideo && mounted && (
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="none"
              poster={item.poster}
              // C: named by its caption (browser frames carry it in the URL
              // bar, others in the figcaption); alt as the fallback name.
              aria-labelledby={item.caption ? `${captionId}-cap` : undefined}
              aria-label={item.caption ? undefined : item.alt}
              // Pointer toggle in every mode; keyboard users get the button
              // below (Enter/Space), so the video itself is not a tab stop.
              onClick={togglePlay}
            >
              {/* Source order = smaller encode first so the browser picks the
                  lighter file. Default webm-first; item.mp4First flips it for
                  the clips whose mp4 encoded smaller than the webm (measured). */}
              {item.mp4First ? (
                <>
                  {item.srcMp4 && <source src={item.srcMp4} type="video/mp4" />}
                  {item.srcWebm && <source src={item.srcWebm} type="video/webm" />}
                </>
              ) : (
                <>
                  {item.srcWebm && <source src={item.srcWebm} type="video/webm" />}
                  {item.srcMp4 && <source src={item.srcMp4} type="video/mp4" />}
                </>
              )}
            </video>
          )}
        </ClipWindow>

        {hasVideo && mounted && (
          <button
            type="button"
            className="pm__toggle"
            aria-label={`${shouldPlay ? 'Pause' : 'Play'} clip: ${clipName}`}
            data-state={shouldPlay ? 'playing' : 'paused'}
            onClick={togglePlay}
          >
            <i aria-hidden="true" />
          </button>
        )}
      </div>
      {item.caption && frame !== 'browser' && (
        <figcaption className="pm__caption" id={`${captionId}-cap`}>
          {item.caption}
        </figcaption>
      )}
    </figure>
  )
}

// The crop moves only the picture. Browser chrome and playback stay fixed.
function ClipWindow({ crop, children }) {
  if (!crop) return children
  return (
    <div className="pm-crop" style={{ '--scale': crop.scale, '--origin': crop.origin }}>
      {children}
    </div>
  )
}
