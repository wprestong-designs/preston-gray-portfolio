import { useEffect, useRef, useState } from 'react'
import ProofMedia from './ProofMedia.jsx'
import './OurcoFeature.css'

// In the stack the phone can leave the screen before its illustration does.
function FeatureClip({ active, ...props }) {
  const frame = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={frame} className="ourco-clip">
      <ProofMedia {...props} active={active && visible} />
    </div>
  )
}

export default function OurcoFeature({ panel, active, near }) {
  const stage = useRef(null)
  const [choice, setChoice] = useState(0)
  const [night, setNight] = useState(false)
  const { feature, title, items } = panel
  const comparison = feature === 'comparison'
  const choices = comparison ? items : panel.views
  const selected = choices?.[choice] ?? panel
  const [film, delivery] = items
  const link = selected.link ?? panel.link

  return (
    <section className={`ov-panel ourco-feature ourco-${feature}`}>
      <h3>{title}</h3>
      <div className="ourco-stage" ref={stage}>
        {comparison ? (
          <ProofMedia item={selected} />
        ) : (
          <FeatureClip
            key={night ? 'night' : 'original'}
            item={night ? {
              ...film, srcMp4: panel.night, srcWebm: null,
              caption: 'Houston from sunset to night',
              alt: 'The sky over Houston darkens and stars appear above the highway.',
            } : film}
            startOnRequest={night}
            crop={panel.views?.[choice]}
            active={active}
            near={near}
          />
        )}
        {choices && (
          <div className="ourco-options" role="group" aria-label={comparison ? 'Homepage versions' : 'Houston scene views'}>
            {choices.map(({ label, caption }, index) => (
              <button type="button" key={label ?? caption} aria-pressed={choice === index}
                onClick={() => setChoice(index)}>
                {label ?? caption}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ourco-notes">
        <p aria-live="polite" aria-atomic="true">{night && selected.nightBody ? selected.nightBody : selected.body}</p>
        {panel.night && (
          <button className="ourco-sequence" type="button" onClick={() => {
            setNight(!night)
            if (stage.current.getBoundingClientRect().top < 0) {
              stage.current.scrollIntoView({ block: 'center', inline: 'nearest' })
            }
          }}>
            {night ? '↩ Return to dusk loop' : '▶ Play sunset to night · 22s'}
          </button>
        )}
        {link && <a href={panel.href} target="_blank" rel="noopener noreferrer">{link} ↗</a>}
      </div>
      {feature === 'quote' && <ProofMedia item={delivery} />}
    </section>
  )
}
