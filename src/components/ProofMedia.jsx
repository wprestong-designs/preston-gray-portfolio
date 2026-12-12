/*
 * ProofMedia (G1) — one overlay media item in a print-shop CSS frame
 * ('browser' | 'phone' | 'plain' — never skeuomorphic device images).
 *
 * Videos: muted, looping, playsinline, no controls. The <video> element
 * mounts only when its panel is NEAR the viewport (driven by the overlay's
 * scroll progress — native lazy is unreliable under the horizontal
 * transform) and plays only while its panel is ACTIVE. Reduced motion:
 * the poster renders instead, with a subtle play-on-tap affordance —
 * autoplay never happens.
 *
 * A video item with no sources yet (srcMp4/srcWebm null) renders its
 * poster with a CLIP PENDING mark — the pre-capture placeholder state.
 * A `pendingNote` overrides that mark's wording per item.
 *
 * P2 HARD BLOCK: `crmVerified: false` renders POSTER-ONLY — the <video>
 * element is never emitted until Preston flips the flag in projects.js
 * (synthetic-demo verification, see media-manifest.md checkboxes).
 */
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { useLightbox } from './lightbox-context.js'

/* Intrinsic size of a proof still, read from the capture naming convention
   in src/assets/shots (verified against the files: every desktop shot is
   1920×1200, every phone shot 780×1688 and its -480w derivative 480×1038).
   Works on the dev path and the hashed build name alike. Giving the <img>
   width/height means the lazy image (and the "Expand" button wrapping it)
   holds its real aspect ratio before it loads — no 0-height focus target,
   no layout shift. Unknown names return {} and fall back to natural size. */
function intrinsicSize(src) {
  const name = String(src ?? '').split('/').pop()
  if (/-480w[-.]/.test(name)) return { width: 480, height: 1038 }
  if (/-mobile[-.]/.test(name)) return { width: 780, height: 1688 }
  if (/-desktop[-.]/.test(name)) return { width: 1920, height: 1200 }
  return {}
}

export default function ProofMedia({ item, active = false, near = false }) {
  const reducedMotion = useReducedMotion()
  const { open: openLightbox } = useLightbox()
  const videoRef = useRef(null)
  const [tapPlay, setTapPlay] = useState(false)
  const [mounted, setMounted] = useState(false)

  const gated = item.crmVerified === false
  const hasVideo =
    item.kind === 'video' && !gated && (item.srcMp4 || item.srcWebm)
  const wantsVideo = hasVideo && (reducedMotion ? tapPlay : near)
  const shouldPlay = hasVideo && (reducedMotion ? tapPlay : active)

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
    <figure className={`pm pm--${frame}`}>
      <div className="pm__frame">
        {frame === 'browser' && (
          <div className="pm__chrome">
            <span className="pm__dots">
              <i />
              <i />
              <i />
            </span>
            {item.caption && <span className="pm__url">{item.caption}</span>}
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
            onClick={reducedMotion ? () => setTapPlay((p) => !p) : undefined}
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
      </div>
      {item.caption && frame !== 'browser' && (
        <figcaption className="pm__caption">{item.caption}</figcaption>
      )}
    </figure>
  )
}
