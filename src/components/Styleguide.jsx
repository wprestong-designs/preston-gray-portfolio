/*
 * Styleguide — dev proof sheet for the 90s Geometric Design System.
 * Renders the whole shape kit and all three pattern densities under every
 * one of the 8 themes. Exclusivity is shown, not triggered: a shape a theme
 * doesn't own draws as a LOCKED tile (never rendered-then-warned), so the
 * console stays clean while the rule stays visible. Phase 4 adds component
 * specimens below the patterns.
 */
import { SHAPES } from './shapes/registry.js'
import {
  THEMES,
  EXCLUSIVE,
  SIGNATURE,
  isShapeAllowed,
  ShapeThemeContext,
} from './shapes/shape-kit.js'
import PatternField from './shapes/PatternField.jsx'
import Specimens from './Specimens.jsx'
import TriMorphProto from './TriMorphProto.jsx'
import { Ornament } from './shapes/ornaments/Ornaments.jsx'

const ORNAMENT_TILES = ['blocks', 'vortex', 'burst', 'arch', 'proofstrips']

const THEME_LABEL = {
  memphis: 'Memphis Playroom',
  cartoon: 'Saturday Morning Cartoon',
  windbreaker: '90s Windbreaker',
  techlab: 'Retro Tech Lab',
  foodcourt: 'Mall Food Court',
  lisafrank: 'Lisa Frank Lightning',
  arcade: 'Neon Arcade',
  splash: 'Nickelodeon Splash',
}
const TIER = {
  memphis: 'Tier 1 · Core',
  cartoon: 'Tier 2 · Product / UI',
  windbreaker: 'Tier 2 · Editorial',
  techlab: 'Tier 2 · Dark / Technical',
  foodcourt: 'Tier 3 · Campaign',
  lisafrank: 'Tier 3 · Campaign',
  arcade: 'Tier 4 · Gated',
  splash: 'Tier 4 · Gated',
}
const SHAPE_LABEL = {
  squiggle: 'Squiggle',
  triangle: 'Confetti Triangle',
  halfCircle: 'Half-circle',
  zigzag: 'Zigzag',
  checkerboard: 'Checkerboard',
  dotCluster: 'Dot Cluster',
  diagonalSlash: 'Diagonal Slash',
  starburst: 'Starburst',
  sparkle: '4-pt Sparkle',
  rainbowArc: 'Rainbow Arc',
  pixelCluster: 'Pixel Cluster',
  splat: 'Splat',
}
const ROLES = ['anchor', 'lead', 'support', 'flash', 'pop-1', 'pop-2', 'signal', 'wildcard']
const SHAPE_NAMES = Object.keys(SHAPES)

/* Pinned proof brand tokens (fixed; never re-theme) — governance doc. */
const PROOF_SETS = [
  { id: 'summit', name: 'Summit', tag: 'Deep Spruce · pharmacy', slots: ['primary', 'on', 'accent', 'ghost', 's1', 's2', 's3'] },
  { id: 'ourco', name: 'Ourco', tag: 'Weld Orange', slots: ['primary', 'on', 'accent', 's1', 's2', 's3'] },
  { id: 'bristol', name: 'Bristol', tag: 'Warm Brick + tan', slots: ['primary', 'on', 'ghost', 's1', 's2', 's3'] },
  { id: 'pinnacle', name: 'Pinnacle', tag: 'Razorback Red', slots: ['primary', 'on', 'ghost', 'black', 's1', 's3'] },
  { id: 'prosource', name: 'ProSource', tag: 'Industrial Red', slots: ['primary', 'accent', 'ghost', 's1', 's2'] },
  { id: 'fieldintel', name: 'Custom CRM', tag: 'CRM Plum', slots: ['primary', 'accent', 's1', 's2', 's3'] },
  { id: 'stellar', name: 'Stellar Leadership', tag: 'Midnight', slots: ['primary', 'on', 'accent', 'accent-ink', 's1', 's2', 's3'] },
]

function ProofTokens() {
  return (
    <section className="sg-proof" data-theme="memphis">
      <header className="sg-theme__head">
        <h2 className="sg-theme__name">Pinned proof tokens</h2>
        <p className="sg-theme__meta">
          The clients&rsquo; real brand colors — FIXED, never inside a <code>[data-theme]</code>{' '}
          block. Rule: theme roles never reach inside a proof; proof brand never leaks onto site
          chrome. The frame is site-owned; the work inside is the client&rsquo;s.
        </p>
      </header>
      <div className="sg-proof-grid">
        {PROOF_SETS.map((p) => (
          <div key={p.id} className="sg-proof-set">
            <p className="sg-proof-name">
              {p.name} <span>{p.tag}</span>
            </p>
            <div className="sg-proof-chips">
              {p.slots.map((s) => (
                <div key={s} className="sg-proof-chip">
                  <span
                    className="sg-proof-swatch"
                    style={{ background: `var(--proof-${p.id}-${s})` }}
                  />
                  <span className="sg-proof-slot">{s}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function ShapeCell({ name, theme }) {
  const Shape = SHAPES[name]
  const allowed = isShapeAllowed(name, theme)
  const excl = EXCLUSIVE[name]
  const isSignature = SIGNATURE[theme] === name
  return (
    <figure className={`sg-cell${isSignature ? ' sg-cell--signature' : ''}`}>
      <div className="sg-cell__art">
        {allowed ? (
          <Shape />
        ) : (
          <span className="sg-lock" aria-hidden="true">
            {excl.join(' / ')} only
          </span>
        )}
      </div>
      <figcaption className="sg-cell__cap">
        {SHAPE_LABEL[name]}
        {isSignature && <b className="sg-tagline"> · signature</b>}
        {excl && !isSignature && <span className="sg-tagline sg-tagline--excl"> · exclusive</span>}
      </figcaption>
    </figure>
  )
}

function ThemeSection({ theme }) {
  return (
    <section className="sg-theme" data-theme={theme}>
      <ShapeThemeContext.Provider value={theme}>
        <header className="sg-theme__head">
          <h2 className="sg-theme__name">{THEME_LABEL[theme]}</h2>
          <p className="sg-theme__meta">
            {TIER[theme]} · <code>data-theme=&quot;{theme}&quot;</code> · signature:{' '}
            {SHAPE_LABEL[SIGNATURE[theme]]}
          </p>
        </header>

        <div className="sg-roles">
          {ROLES.map((r) => (
            <div key={r} className="sg-role">
              <span className="sg-role__chip" style={{ background: `var(--${r})` }} />
              <span className="sg-role__name">{r}</span>
            </div>
          ))}
        </div>

        <h3 className="sg-subhead">Shape kit</h3>
        <div className="sg-grid">
          {SHAPE_NAMES.map((name) => (
            <ShapeCell key={name} name={name} theme={theme} />
          ))}
        </div>

        <h3 className="sg-subhead">Pattern densities</h3>
        <div className="sg-patterns">
          {['whisper', 'chatter', 'shout'].map((d) => (
            <div key={d} className="sg-pattern">
              <PatternField theme={theme} density={d} width={360} height={200} seed={11} debug />
            </div>
          ))}
        </div>

        <h3 className="sg-subhead">Components</h3>
        <Specimens />

        <h3 className="sg-subhead">Ornament tiles</h3>
        <div className="sg-ornaments">
          {ORNAMENT_TILES.map((t) => (
            <figure key={t} className="sg-orn">
              <div className="sg-orn__row">
                <Ornament tile={t} size={110} />
                <Ornament tile={t} size={190} />
              </div>
              <figcaption>{t}</figcaption>
            </figure>
          ))}
        </div>
      </ShapeThemeContext.Provider>
    </section>
  )
}

export default function Styleguide() {
  return (
    <div className="sg">
      <header className="sg-masthead" data-theme="memphis">
        <p className="sg-kicker">90s Geometric Design System</p>
        <h1 className="sg-title">Styleguide</h1>
        <p className="sg-lede">
          Every shape and density rendered under all eight themes. Structure is constant; color is
          the variable.
        </p>
      </header>
      <section className="sg-proof" data-theme="memphis">
        <header className="sg-theme__head">
          <h2 className="sg-theme__name">Phase 2.5b — triangle morph prototype</h2>
          <p className="sg-theme__meta">
            Rounded-rect ↔ triangle via equal-vertex clip-path interpolation, same node, same
            MORPH spring — no cover, no visibility gap. The right swatch is the border-radius
            at-rest target (no-pop check).
          </p>
        </header>
        <TriMorphProto />
      </section>
      <ProofTokens />
      <section className="sg-proof" data-theme="memphis">
        <header className="sg-theme__head">
          <h2 className="sg-theme__name">S2 — ornament placement proposals</h2>
          <p className="sg-theme__meta">
            Preview only — NOT applied to any live page. Preston art-directs these at review.
            Never place an ornament inside a client proof surface.
          </p>
        </header>

        <h3 className="sg-subhead">proofstrips — section divider (recommended)</h3>
        <div className="sg-orn-demo sg-orn-demo--divider">
          <Ornament tile="proofstrips" size="100%" style={{ width: '100%', height: 220 }} />
        </div>

        <h3 className="sg-subhead">burst — section-corner accent</h3>
        <div className="sg-orn-demo">
          <Ornament
            tile="burst"
            size={130}
            style={{ position: 'absolute', top: -22, right: -22 }}
          />
          <p className="sg-orn-demo__text">A section heading with a burst tucked into the corner.</p>
        </div>

        <h3 className="sg-subhead">arch — quiet backdrop behind a heading</h3>
        <div className="sg-orn-demo sg-orn-demo--clip">
          <Ornament
            tile="arch"
            size={280}
            style={{ position: 'absolute', bottom: -60, left: -40, opacity: 0.55 }}
          />
          <h3 className="sg-orn-demo__heading">Heading over an arch backdrop</h3>
        </div>

        <p className="sg-theme__meta">
          <b>vortex</b> is omitted from the proposals on purpose — it&rsquo;s the most visually
          dominant tile and needs the most caution; it earns a placement only where it can own the
          whole field.
        </p>
      </section>
      {THEMES.map((t) => (
        <ThemeSection key={t} theme={t} />
      ))}
    </div>
  )
}
