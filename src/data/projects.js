/*
 * Single source of truth for the project catalog.
 * Colors reference the existing design tokens — never new hex values —
 * so the hero, index, cursor card, and overlays can never drift from the
 * approved palette.
 *
 * COPY PROVENANCE (Z1c/P2): statements, bodies, points, and captions are
 * reconciled from (1) Preston-authored strings > (2) site-copy-draft-v1.md
 * > (3) Claude drafts. Panels carry `bodyDraft: true` and `verify: [...]`
 * markers wherever the string is not Preston-final — the registry in
 * content-state-report.md §4 mirrors them.
 */
/* Re-shoot 2026-11-14 (scripts/reshoot-capture.mjs + compass-capture.mjs):
   2x viewport captures, WebP stills at 1920w (mobile 780w + 480w). */
import summitRefill from '../assets/shots/summit-refill-desktop.webp'
import summitWomens from '../assets/shots/summit-womenshealth-desktop.webp'
import summitOphtho from '../assets/shots/summit-ophthalmology-desktop.webp'
import summitReviews from '../assets/shots/summit-reviews-desktop.webp'
import ourcoConcept from '../assets/shots/ourco-early-concept.webp'
import ourcoNight from '../assets/media/ourco-night.mp4'
import ourcoHome from '../assets/shots/ourco-home-desktop.webp'
import ourcoHomeMobile from '../assets/shots/ourco-home-mobile.webp'
import stellarHome from '../assets/shots/stellar-home-desktop.webp'
import stellarHomeMobile from '../assets/shots/stellar-home-mobile.webp'
import stellarHomeMobileSm from '../assets/shots/stellar-home-mobile-480w.webp'
import stellarNight from '../assets/shots/stellar-night-desktop.webp'
import stellarNightMobile from '../assets/shots/stellar-night-mobile.webp'
import stellarNightMobileSm from '../assets/shots/stellar-night-mobile-480w.webp'
import stellarArcade from '../assets/shots/stellar-arcade-desktop.webp'
import stellarArcadeMobile from '../assets/shots/stellar-arcade-mobile.webp'
import stellarArcadeMobileSm from '../assets/shots/stellar-arcade-mobile-480w.webp'
import ourcoGallery from '../assets/shots/ourco-gallery-desktop.webp'
import ourcoGases from '../assets/shots/ourco-gases-desktop.webp'
import ourcoBrandDirectory from '../assets/shots/ourco-branddirectory-desktop.webp'
import bristolRefill from '../assets/shots/bristol-refill-desktop.webp'
import bristolFaq from '../assets/shots/bristol-faq-desktop.webp'
import pinnacleWomens from '../assets/shots/pinnacle-womenshealth-desktop.webp'
import pinnacleRefillMobile from '../assets/shots/pinnacle-refill-mobile.webp'
import prosourceAbout from '../assets/shots/prosource-about-desktop.webp'
import prosourceDerm from '../assets/shots/prosource-dermatology-desktop.webp'
import prosourceFaq from '../assets/shots/prosource-faq-desktop.webp'
import prosourceRefillMobile from '../assets/shots/prosource-refill-mobile.webp'
import bristolHomeMobile from '../assets/shots/bristol-home-mobile.webp'
import pinnacleHome from '../assets/shots/pinnacle-home-desktop.webp'
import prosourceHome from '../assets/shots/prosource-home-desktop.webp'
// M1: mobile viewport capture for the ProSource homepage still (<700px).
import prosourceHomeMobileSm from '../assets/shots/prosource-home-mobile-480w.webp'
import prosourceHomeMobileLg from '../assets/shots/prosource-home-mobile.webp'
// Compass (Custom CRM) — captured ONLY from the fictional pilot demo, with the
// DEMO · SAMPLE DATA badge in-frame. Unapproved clips are omitted.
import crmToday from '../assets/shots/crm-today-desktop.webp'
import crmReports from '../assets/shots/crm-reports-desktop.webp'
import crmTeam from '../assets/shots/crm-team-desktop.webp'
import crmOffice from '../assets/shots/crm-office-desktop.webp'
// CRM recapture pass (2026-12-12): same fictional demo, badge in-frame.
import crmCoverage from '../assets/shots/crm-coverage-desktop.webp'
import crmNotes from '../assets/shots/crm-notes-desktop.webp'
import crmLogVisitMobile from '../assets/shots/crm-logvisit-mobile.webp'
import crmLogVisitMobileSm from '../assets/shots/crm-logvisit-mobile-480w.webp'
import crmAnalyticsMobile from '../assets/shots/crm-analytics-mobile.webp'
import crmAnalyticsMobileSm from '../assets/shots/crm-analytics-mobile-480w.webp'

/* Processed clip triplets (scripts/process-media.mjs output) — frame-by-frame
   captures, H.264 CRF 21–28 / VP9 CRF 30, all ≤12s and ≤3MB */
import summitHomeMp4 from '../assets/media/summit-homepage-scroll-desktop.mp4'
import summitHomeWebm from '../assets/media/summit-homepage-scroll-desktop.webm'
import summitHomePoster from '../assets/media/summit-homepage-scroll-desktop-poster.jpg'
import summitRefillMp4 from '../assets/media/summit-rxrefillrequest-scroll-mobile.mp4'
import summitRefillWebm from '../assets/media/summit-rxrefillrequest-scroll-mobile.webm'
import summitRefillPoster from '../assets/media/summit-rxrefillrequest-scroll-mobile-poster.jpg'
import summitRxSubMp4 from '../assets/media/summit-rxsubmission-scroll-desktop.mp4'
import summitRxSubWebm from '../assets/media/summit-rxsubmission-scroll-desktop.webm'
import summitRxSubPoster from '../assets/media/summit-rxsubmission-scroll-desktop-poster.jpg'
import summitDermMp4 from '../assets/media/summit-dermatology-scroll-desktop.mp4'
import summitDermWebm from '../assets/media/summit-dermatology-scroll-desktop.webm'
import summitDermPoster from '../assets/media/summit-dermatology-scroll-desktop-poster.jpg'
import ourcoHomeMp4 from '../assets/media/ourco-homepage-desktop.mp4'
import ourcoHomeWebm from '../assets/media/ourco-homepage-desktop.webm'
import ourcoHomePoster from '../assets/media/ourco-homepage-desktop-poster.jpg'
import bristolHomeMp4 from '../assets/media/bristol-homepage-scroll-desktop.mp4'
import bristolHomeWebm from '../assets/media/bristol-homepage-scroll-desktop.webm'
import bristolHomePoster from '../assets/media/bristol-homepage-scroll-desktop-poster.jpg'
import bristolAboutMp4 from '../assets/media/bristol-about-scroll-mobile.mp4'
import bristolAboutWebm from '../assets/media/bristol-about-scroll-mobile.webm'
import bristolAboutPoster from '../assets/media/bristol-about-scroll-mobile-poster.jpg'
import pinnacleHomeMp4 from '../assets/media/pinnacle-homepage-scroll-mobile.mp4'
import pinnacleHomeWebm from '../assets/media/pinnacle-homepage-scroll-mobile.webm'
import pinnacleHomePoster from '../assets/media/pinnacle-homepage-scroll-mobile-poster.jpg'
import pinnacleAboutMp4 from '../assets/media/pinnacle-about-scroll-desktop.mp4'
import pinnacleAboutWebm from '../assets/media/pinnacle-about-scroll-desktop.webm'
import pinnacleAboutPoster from '../assets/media/pinnacle-about-scroll-desktop-poster.jpg'
import prosourceRefillMp4 from '../assets/media/prosource-rxrefill-scroll-desktop.mp4'
import prosourceRefillWebm from '../assets/media/prosource-rxrefill-scroll-desktop.webm'
import prosourceRefillPoster from '../assets/media/prosource-rxrefill-scroll-desktop-poster.jpg'
/* Complete-proofs pass (2026-11-14) */
import ourcoAboutMp4 from '../assets/media/ourco-about-scroll-desktop.mp4'
import ourcoAboutWebm from '../assets/media/ourco-about-scroll-desktop.webm'
import ourcoAboutPoster from '../assets/media/ourco-about-scroll-desktop-poster.jpg'
import ourcoServicesMp4 from '../assets/media/ourco-services-scroll-desktop.mp4'
import ourcoServicesWebm from '../assets/media/ourco-services-scroll-desktop.webm'
import ourcoServicesPoster from '../assets/media/ourco-services-scroll-desktop-poster.jpg'
import ourcoQuoteMp4 from '../assets/media/ourco-gases-quote-mobile.mp4'
import ourcoQuoteWebm from '../assets/media/ourco-gases-quote-mobile.webm'
import ourcoQuotePoster from '../assets/media/ourco-gases-quote-mobile-poster.jpg'
import bristolDermMp4 from '../assets/media/bristol-dermatology-scroll-desktop.mp4'
import bristolDermWebm from '../assets/media/bristol-dermatology-scroll-desktop.webm'
import bristolDermPoster from '../assets/media/bristol-dermatology-scroll-desktop-poster.jpg'
import pinnacleRxSubMp4 from '../assets/media/pinnacle-rxsubmission-scroll-desktop.mp4'
import pinnacleRxSubWebm from '../assets/media/pinnacle-rxsubmission-scroll-desktop.webm'
import pinnacleRxSubPoster from '../assets/media/pinnacle-rxsubmission-scroll-desktop-poster.jpg'
import prosourceHomeMobMp4 from '../assets/media/prosource-homepage-scroll-mobile.mp4'
import prosourceHomeMobWebm from '../assets/media/prosource-homepage-scroll-mobile.webm'
import prosourceHomeMobPoster from '../assets/media/prosource-homepage-scroll-mobile-poster.jpg'

/* PANEL RULE (re-shoot 2026-11-14): at most ONE browser frame per media
   panel (a phone frame may ride beside it), so desktop stills render
   ≥720px wide at 1440 — see the P7 MEDIA SCALE PASS block in App.css.
   All captions approved by Preston 2026-12-12 (docs/copy-worksheet-phase3.md);
   mark any new caption `captionDraft: true` until he signs it off. */

/*
 * ============================================================
 * VIDEO SPEC (per clip — enforced by scripts/process-media.mjs):
 *   ≤12s · ≤3MB encoded · 1080p max · MP4 (H.264) + WebM + poster JPEG
 * Unapproved CRM clips have no public sources and are filtered from the story.
 * ============================================================
 */

/*
 * ============================================================
 * LIVE SITE LINKS (P7) — the ONE place to add or update real URLs.
 * Everything React-rendered (overlay statement meta, overlay end
 * panels) reads from here via each proof's `liveUrl`. The static cards lead to these case studies.
 *
 * Live client domains. `null` = no link renders ANYWHERE (ProSource stays
 * null until launch per the standing never-a-live-link constraint; Custom CRM is an internal tool with no public URL).
 * ============================================================
 */
export const LIVE_URLS = {
  summit: 'https://summitpharmacycolorado.com',
  ourco: 'https://ourco.net', // live 2026-11 (confirmed by Preston 2026-11-13)
  bristol: 'https://rxbristolokc.com',
  pinnacle: 'https://pinnacle-rx.com',
  prosource: null, // standing constraint: never a live link until launch
  fieldintel: null, // internal tool — no public URL
  stellar: null, // Design preview only. Keep the prototype private.
}

/**
 * @typedef {Object} ProofPalette
 * P7 — the project's REAL brand palette, expressed as CSS var
 * references into the per-project token blocks in index.css (the one
 * place hex values live; all pairings AA-verified there). Cards and
 * proof overlays consume this; the poster composition keeps its own
 * display/colorway system.
 * @property {string} flood     overlay backdrop / card flood
 * @property {string} floodFg   AA body text on `flood`
 * @property {string} accent    brand accent for rules/hovers on the flood
 * @property {string} accentInk accent that passes AA on the site base
 * @property {string} ghost     misregistration ghost tone behind monuments
 * @property {{bg: string, fg: string}[]} surfaces overlay panel surfaces,
 *   cycled in order past the statement panel. LAW: keep one fg polarity
 *   per list — adjacent surfaces sweep under each other's text mid-wipe.
 */

/**
 * @typedef {Object} Proof
 * @property {string} id        stable project id
 * @property {string} index     two-digit catalog number
 * @property {string} name      display name
 * @property {string} tag       mono-font metadata
 * @property {string} color     project flood color (CSS var reference)
 * @property {string} colorFg   foreground that passes AA on `color` (CSS var)
 * @property {string} colorInk  darker shade for text on tinted surfaces (CSS var)
 * @property {string} colorDisplay poster-register fill (display tier token)
 * @property {string} colorHover ink-in fill — display → flood register
 * @property {string} displayFg  T1 letterform color (display-tier fg token)
 * @property {string|null} liveUrl public URL (LIVE_URLS entry) — null hides
 *                               every live-site affordance for the proof
 * @property {ProofPalette} [palette] real brand palette (P7)
 * @property {string|string[]} monument overlay monument word(s); an array
 *                               renders staggered lines (P1.1)
 * @property {string} slug      legacy spread id (dormant FeaturedWork)
 * @property {string} preview   image used in the cursor proof card
 * @property {OverlayPanel[]} panels rendered in order
 */

/**
 * @typedef {Object} MediaItem
 * @property {'image' | 'video'} kind
 * @property {string} [src]        image source (kind: 'image')
 * @property {string} [srcMp4]     video MP4 source (kind: 'video')
 * @property {string} [srcWebm]    video WebM source (kind: 'video')
 * @property {string} [poster]     poster still — required for videos
 * @property {string} [caption]    mono caption under the frame
 * @property {'browser' | 'phone' | 'plain'} [frame] chrome style
 * @property {boolean} [fit]      preserve the complete captured viewport
 * @property {string} [alt]        REQUIRED in practice — every wired item
 *                                 carries alt; CRM items end "(demo data)"
 * @property {boolean} [crmVerified] false = omit from the public story
 * @property {string} [pendingNote] wording for a source-less video slot
 */

/**
 * @typedef {Object} OverlayPanel
 * @property {'statement' | 'media' | 'points' | 'contact' | 'end'} type
 * @property {string} [statement]   types 'statement' and 'contact'
 * @property {MediaItem[]} [items]  type 'media' — 1 to 3, laid side-by-side
 * @property {string} [body]        Y2 placard: 2–3 sentences beside/below
 *                                  the media, reading face
 * @property {boolean} [bodyDraft]  true = not Preston-final
 * @property {string[]} [verify]    open [VERIFY] flags from the draft file
 * @property {string[]} [points]    type 'points' — short mono lines
 * @property {string} [label]       type 'points' — mono heading override
 */

/** @type {Proof[]} */
export const projects = [
  {
    id: 'summit',
    index: '01',
    name: 'Summit Pharmacy',
    tag: 'Web design · Copy · Print',
    color: 'var(--summit-flood)', // PINNED brand (proof surfaces); composition uses colorDisplay
    colorFg: 'var(--summit-flood-fg)',
    colorInk: 'var(--accent-deep)',
    colorDisplay: 'var(--display-green)',
    colorHover: 'var(--accent)',
    displayFg: 'var(--display-green-fg)',
    liveUrl: LIVE_URLS.summit,
    /* P7 — deep spruce anchor, panels ride a sunny sunset ramp
       (yellow tint → sunny yellow → orange) */
    palette: {
      flood: 'var(--summit-flood)',
      floodFg: 'var(--summit-flood-fg)',
      accent: 'var(--summit-accent)',
      accentInk: 'var(--summit-accent-ink)',
      ghost: 'var(--summit-ghost)',
      surfaces: [
        { bg: 'var(--summit-surface-1)', fg: 'var(--summit-surface-1-fg)' },
        { bg: 'var(--summit-surface-2)', fg: 'var(--summit-surface-2-fg)' },
        { bg: 'var(--summit-surface-3)', fg: 'var(--summit-surface-3-fg)' },
      ],
    },
    // P1.1 (oneshot): full-name monument, two staggered lines. Reversible:
    // a plain string renders single-line (renderer supports both).
    monument: ['Summit', 'Pharmacy'],
    slug: 'pg-01',
    preview: summitHomePoster,
    coverAlt: 'Summit Pharmacy’s sunrise illustration and homepage headline',
    panels: [
      {
        type: 'statement',
        statement: 'How do you put the feeling of a neighborhood pharmacy on a screen? I started with a Colorado sunrise and a line about a breath of fresh air.',
      },
      {
        type: 'media',
        wipe: 'diagonal', // U2: seam geometry INTO this panel (data-declared)
        body: 'Summit is a full-service independent pharmacy in Centennial, Colorado. The site rebuild gave it a front door to match the counter: calm type, honest copy, and navigation that gets a patient or a provider where they’re going in one move.',
        // C7: provider-materials line — a standalone note rendered under the body.
        bodyAdd:
          'The work continues in print. I designed price sheets for the offices that prescribe through Summit.',
        bodyDraft: true,
        verify: ['Centennial, Colorado — public description'],
        items: [
          {
            kind: 'video',
            srcMp4: summitHomeMp4,
            srcWebm: summitHomeWebm,
            poster: summitHomePoster,
            frame: 'browser',
            caption: 'Homepage — the full scroll',
            alt: 'Scrolling the Summit Pharmacy homepage: hero, services, and specialty links',
          },
        ],
      },
      {
        type: 'media',
        wipe: 'half-circle',
        body: 'A returning patient shouldn’t have to read the whole homepage again. I put refill requests and status checks where people can get to them quickly on a phone.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: summitRefillMp4,
            srcWebm: summitRefillWebm,
            poster: summitRefillPoster,
            frame: 'phone',
            caption: 'Rx refill, without the phone call',
            alt: 'Filling out Summit’s online Rx refill form on a phone',
          },
          {
            kind: 'video',
            srcMp4: summitRxSubMp4,
            srcWebm: summitRxSubWebm,
            poster: summitRxSubPoster,
            frame: 'browser',
            caption: 'Provider Rx submission — one form',
            alt: 'Scrolling Summit’s provider Rx submission form on desktop',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: summitRefill,
            frame: 'browser',
            caption: 'The refill form',
            alt: 'Summit Pharmacy Rx refill request form page',
          },
        ],
      },
      {
        type: 'media',
        wipe: 'quarter-round',
        body: 'Dermatology, ophthalmology, women’s health, general Rx: each specialty got its own page, written for the providers who prescribe and the patients who ask.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: summitDermMp4,
            srcWebm: summitDermWebm,
            poster: summitDermPoster,
            frame: 'browser',
            caption: 'Specialty pages: dermatology to women’s health',
            alt: 'Scrolling Summit’s dermatology specialty page',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: summitWomens,
            frame: 'browser',
            caption: 'Women’s health specialty page',
            alt: 'Summit Pharmacy women’s health specialty page',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: summitOphtho,
            frame: 'browser',
            caption: 'Ophthalmology specialty page',
            alt: 'Summit Pharmacy ophthalmology specialty page',
          },
        ],
      },
      {
        type: 'media',
        body: 'Patient reviews sit up front, the ethics statement is in plain language, and the fine print is rewritten until a person in a hurry can read it.',
        bodyDraft: true,
        items: [
          {
            kind: 'image',
            src: summitReviews,
            frame: 'browser',
            caption: 'Reviews, ethics, and the fine print — made readable',
            alt: 'Summit Pharmacy patient reviews section: 4.9 stars from 1,032 Google reviews',
          },
        ],
      },
      {
        type: 'points',
        // Draft-file details (bodyDraft register); third line carries a
        // [VERIFY] on the routing claim.
        points: [
          'Website design and copywriting',
          'Printed price sheets for referring offices',
          'Refill requests from a phone',
        ],
      },
      { type: 'end' },
    ],
  },
  {
    id: 'ourco',
    index: '02',
    name: 'Ourco',
    tag: 'Brand & web design · Houston',
    color: 'var(--ourco-flood)', // PINNED brand
    colorFg: 'var(--ourco-flood-fg)',
    colorInk: 'var(--orange-deep)',
    colorDisplay: 'var(--display-orange)',
    colorHover: 'var(--flood-orange)',
    displayFg: 'var(--display-orange-fg)',
    liveUrl: LIVE_URLS.ourco,
    /* P7 — burnt-orange flood; panels keep the measured orange ramp */
    palette: {
      flood: 'var(--ourco-flood)',
      floodFg: 'var(--ourco-flood-fg)',
      accent: 'var(--ourco-accent)',
      accentInk: 'var(--ourco-accent-ink)',
      ghost: 'var(--ourco-ghost)',
      surfaces: [
        { bg: 'var(--ourco-surface-1)', fg: 'var(--ourco-surface-1-fg)' },
        { bg: 'var(--ourco-surface-2)', fg: 'var(--ourco-surface-2-fg)' },
        { bg: 'var(--ourco-surface-3)', fg: 'var(--ourco-surface-3-fg)' },
      ],
    },
    monument: 'Ourco',
    slug: 'pg-02',
    preview: ourcoHome,
    panels: [
      {
        type: 'statement',
        statement: '“Built to weld.” I wanted a Houston welder to recognize their city and their trade before reading a word. Then I wanted them one tap away from the gases they came for.',
      },
      {
        type: 'media',
        feature: 'scene',
        title: 'Houston after hours.',
        href: 'https://ourco.net/',
        link: 'Explore the live homepage',
        night: ourcoNight,
        views: [
          {
            label: 'Full scene', scale: 1, origin: '50% 50%',
            body: 'I put the welder on the left and downtown Houston on the right. The highway connects them. Watch for the orange truck.',
          },
          {
            label: 'Skyline', scale: 1.85, origin: '82% 48%',
            body: 'On the live homepage, sunset slowly gives way to a starry night. This clip catches Houston at dusk.',
            nightBody: 'Watch the last light fade behind downtown Houston and the stars come out over the highway.',
            link: 'Watch the full transition',
          },
          {
            label: 'Traffic', scale: 1.85, origin: '95% 88%',
            body: 'Follow the cars across the bayou and you’ll spot an Ourco delivery truck. I wanted to show what happens after an order leaves the shop.',
          },
          {
            label: 'Sparks', scale: 2.1, origin: '13% 89%',
            body: 'The sky changes on its own. At the steel beam, visitors can trigger a burst of welding sparks.',
            link: 'Try the weld',
          },
        ],
        items: [
          {
            kind: 'video',
            srcMp4: ourcoHomeMp4,
            fit: true,
            mp4First: true, // mp4 < webm (measured)
            srcWebm: ourcoHomeWebm,
            poster: ourcoHomePoster,
            frame: 'browser',
            caption: 'Houston at dusk in motion',
            alt: 'Welding sparks fly as an orange Ourco truck crosses the highway beneath the Houston skyline at sunset.',
          },
        ],
      },
      {
        type: 'media',
        feature: 'comparison',
        title: 'A highway of their own.',
        items: [
          {
            kind: 'image',
            src: ourcoConcept,
            frame: 'browser',
            caption: 'Early concept',
            body: 'The first sketch had a welder, a skyline and a quiet highway. Setting the traffic in motion made the city feel alive. Putting Ourco’s truck in that traffic made it theirs.',
            alt: 'Early Ourco homepage concept with a welder at left, a quiet Houston highway and a Let’s Connect button.',
          },
          {
            kind: 'image',
            src: ourcoHome,
            frame: 'browser',
            caption: 'Finished homepage',
            body: 'The early design put “Let’s Connect” first. I gave “View Industrial Gases” the spotlight so buyers could see exactly where that first tap would take them.',
            alt: 'Ourco’s “Built to Weld” homepage with a steel frame around the welder, highway and painted Houston skyline.',
          },
          {
            kind: 'image',
            src: ourcoHomeMobile,
            frame: 'browser',
            caption: 'On a phone',
            body: 'The scene gets smaller. The next step stays in sight, right beneath “Built to Weld.”',
            alt: 'Ourco’s mobile homepage with a welder, a Houston sunset and a View Industrial Gases button beneath “Built to Weld.”',
          },
        ],
      },
      {
        type: 'media',
        feature: 'quote',
        title: 'A quote from the job site.',
        body: 'A buyer who needs oxygen and argon can select both on a phone. The quote bar keeps count as they go, so they can review their choices before requesting a price.',
        href: 'https://ourco.net/gases/',
        link: 'Try the gas selector',
        items: [
          {
            kind: 'video',
            srcMp4: ourcoQuoteMp4,
            mp4First: true,
            srcWebm: ourcoQuoteWebm,
            poster: ourcoQuotePoster,
            frame: 'phone',
            caption: 'Pick the gases, build the quote',
            alt: 'On a phone, tapping acetylene, oxygen and argon on the Ourco gases page; a quote bar counts the picks',
          },
          {
            kind: 'image',
            src: ourcoGases,
            fit: true,
            frame: 'browser',
            caption: 'Industrial gas delivery',
            alt: 'A worker wheels orange cylinders toward an Ourco truck in front of five tanks spelling OURCO.',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'video',
            srcMp4: ourcoAboutMp4,
            mp4First: true,
            srcWebm: ourcoAboutWebm,
            poster: ourcoAboutPoster,
            fit: true,
            frame: 'browser',
            caption: 'About — Meet the people behind the counter',
            alt: 'The Ourco About page scrolls past the Houston facility sign, company values and neon welder illustration.',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: ourcoGallery,
            fit: true,
            frame: 'browser',
            caption: 'Showroom — Inside the Houston shop',
            alt: 'Ourco about page gallery, “The shop, the floor, the yard”: the mural, showroom and customer counter',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'video',
            srcMp4: ourcoServicesMp4,
            srcWebm: ourcoServicesWebm,
            poster: ourcoServicesPoster,
            frame: 'browser',
            caption: 'Services — How Ourco supports a crew',
            alt: 'Scrolling the Ourco services page from the hero into the seven services',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: ourcoBrandDirectory,
            frame: 'browser',
            caption: 'Brands — Browse by trade',
            alt: 'Ourco brand directory: Lincoln Electric, Miller, ESAB, Hobart, DeWalt, Milwaukee and more, grouped by trade',
          },
        ],
      },
      {
        type: 'points',
        points: ['Houston skyline, moving traffic and interactive weld', 'Mobile gas selection and quote requests'],
      },
      {
        type: 'end',
        closer: 'A buyer can go straight to a quote and miss the truck entirely. Stay a few seconds and you’ll see Ourco making a delivery in its own hometown.',
      },
    ],
  },
  /* Y1: the Pharmacy Network split into its three brands — each a proof
     of its own. P1.2 families: bristol → sage, pinnacle → teal-adjacent
     (sky tier), prosource → press-red. */
  {
    id: 'bristol',
    index: '03',
    name: 'Bristol Pharmacy',
    // "Oklahoma City" is Preston-era copy (approved network points);
    // blended with the draft file's characterization.
    tag: 'Community pharmacy · Oklahoma City',
    /* P7: bristol moves to its REAL brand palette — warm brick red on
       light tan (red/white/black/tan, healthcare-friendly register).
       The poster shape keeps the sage display family (colorDisplay
       below) — the studio's own colorway art — but arming ink-in and
       the overlay land on the brand red. Prior tier preserved for
       reversal: flood-sage / sage-deep. */
    color: 'var(--bristol-flood)',
    colorFg: 'var(--bristol-flood-fg)',
    colorInk: 'var(--bristol-accent-ink)',
    colorDisplay: 'var(--display-sage)',
    colorHover: 'var(--bristol-flood)',
    displayFg: 'var(--display-sage-fg)',
    liveUrl: LIVE_URLS.bristol,
    palette: {
      flood: 'var(--bristol-flood)',
      floodFg: 'var(--bristol-flood-fg)',
      accent: 'var(--bristol-accent)',
      accentInk: 'var(--bristol-accent-ink)',
      ghost: 'var(--bristol-ghost)',
      surfaces: [
        { bg: 'var(--bristol-surface-1)', fg: 'var(--bristol-surface-1-fg)' },
        { bg: 'var(--bristol-surface-2)', fg: 'var(--bristol-surface-2-fg)' },
        { bg: 'var(--bristol-surface-3)', fg: 'var(--bristol-surface-3-fg)' },
      ],
    },
    monument: 'Bristol',
    slug: 'pg-03',
    preview: bristolHomePoster,
    panels: [
      {
        type: 'statement',
        statement: 'What would you want to know before switching pharmacies? I wrote Bristol’s site around practical questions about insurance, refills and the people behind the counter.',
      },
      {
        type: 'media',
        body: 'Bristol is run by the same family that owns Summit — years behind the counter in Oklahoma City before Colorado. The site keeps that counter voice: plain language, the services patients actually use, and the insurance realities of OKC. No corporate gloss.',
        bodyDraft: true,
        verify: ['called-by-name characterization'],
        items: [
          {
            kind: 'video',
            srcMp4: bristolHomeMp4,
            srcWebm: bristolHomeWebm,
            poster: bristolHomePoster,
            frame: 'browser',
            caption: 'Homepage — the counter, online',
            alt: 'Scrolling the Bristol pharmacy homepage on desktop',
          },
          {
            // Was a desktop still of the same page as the clip beside it —
            // now the phone view, so the pair shows two viewports.
            kind: 'image',
            src: bristolHomeMobile,
            frame: 'phone',
            caption: 'Homepage — Oklahoma City',
            alt: 'Bristol pharmacy homepage on a phone',
          },
        ],
      },
      {
        type: 'media',
        body: 'The about page carries the real pitch: the pharmacists, the techs, and the years behind the counter. On a phone, where most patients will meet it, the team shows up before the second scroll.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: bristolAboutMp4,
            srcWebm: bristolAboutWebm,
            poster: bristolAboutPoster,
            frame: 'phone',
            caption: 'About — the team, front and center',
            alt: 'Scrolling Bristol’s about page on a phone',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'video',
            srcMp4: bristolDermMp4,
            srcWebm: bristolDermWebm,
            poster: bristolDermPoster,
            frame: 'browser',
            caption: 'Specialty pages — dermatology',
            alt: 'Scrolling Bristol’s dermatology specialty page on desktop',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: bristolRefill,
            frame: 'browser',
            caption: 'The refill form',
            alt: 'Bristol pharmacy Rx refill request form on desktop',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: bristolFaq,
            frame: 'browser',
            caption: 'FAQ — plain answers',
            alt: 'Bristol pharmacy FAQ page: common questions about prescriptions, delivery and costs',
          },
        ],
      },
      {
        type: 'points',
        points: ['A patient FAQ written in everyday language', 'A personal introduction to the Oklahoma City team'],
      },
      { type: 'end' },
    ],
  },
  {
    id: 'pinnacle',
    index: '04',
    name: 'Pinnacle Rx',
    // "Little Rock" is Preston-era copy; blended with the draft file's tag.
    tag: 'Copywriting · Little Rock',
    /* P7: pinnacle moves to its REAL brand palette — Razorback Red
       with Apple Blossom white and Neutral Black, restrained. Under the
       90s Geometric system its role is Support (Pool Blue); the actual
       brand hexes are documented as content in the SpecPanel swatches.
       The poster shape keeps the sky display family (the
       studio colorway art); arming ink-in and the overlay land on
       Razorback. Prior tier preserved for reversal: flood-sky /
       sky-deep. */
    color: 'var(--pinnacle-flood)',
    colorFg: 'var(--pinnacle-flood-fg)',
    colorInk: 'var(--pinnacle-accent-ink)',
    colorDisplay: 'var(--display-sky)',
    colorHover: 'var(--pinnacle-flood)',
    displayFg: 'var(--display-sky-fg)',
    liveUrl: LIVE_URLS.pinnacle,
    palette: {
      flood: 'var(--pinnacle-flood)',
      floodFg: 'var(--pinnacle-flood-fg)',
      accent: 'var(--pinnacle-accent)',
      accentInk: 'var(--pinnacle-accent-ink)',
      ghost: 'var(--pinnacle-ghost)',
      surfaces: [
        { bg: 'var(--pinnacle-surface-1)', fg: 'var(--pinnacle-surface-1-fg)' },
        { bg: 'var(--pinnacle-surface-2)', fg: 'var(--pinnacle-surface-2-fg)' },
        { bg: 'var(--pinnacle-surface-3)', fg: 'var(--pinnacle-surface-3-fg)' },
      ],
    },
    monument: 'Pinnacle',
    slug: 'pg-04',
    preview: pinnacleHome,
    panels: [
      {
        type: 'statement',
        statement: '“Locally owned” became “locally operated.” The new copy introduces the Little Rock team and spells out how to pick up a prescription in person.',
      },
      {
        type: 'media',
        body: 'The pharmacists work in Arkansas and the owners live in Colorado. I rewrote the site around the people patients actually see at the counter and made the pickup options clear.',
        bodyDraft: true,
        verify: ['Arkansas / copy-pass framing'],
        items: [
          {
            kind: 'video',
            srcMp4: pinnacleHomeMp4,
            srcWebm: pinnacleHomeWebm,
            poster: pinnacleHomePoster,
            frame: 'phone',
            caption: 'Homepage — team-first, jargon-free',
            alt: 'Scrolling the Pinnacle pharmacy homepage on a phone',
          },
        ],
      },
      {
        type: 'media',
        body: 'The about page does the selling a homepage can’t: names, faces, and plain answers about transfers, refills, and delivery. A first-time patient knows exactly what happens next.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: pinnacleAboutMp4,
            srcWebm: pinnacleAboutWebm,
            poster: pinnacleAboutPoster,
            frame: 'browser',
            caption: 'The about page that does the selling',
            alt: 'Scrolling Pinnacle’s about page highlighting the team',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: pinnacleRefillMobile,
            frame: 'phone',
            caption: 'Rx refill, on a phone',
            alt: 'Pinnacle pharmacy Rx refill form on a phone',
          },
          {
            kind: 'image',
            src: pinnacleHome,
            frame: 'browser',
            caption: 'Homepage — Little Rock',
            alt: 'Pinnacle pharmacy homepage: refill, Rx status and contact buttons over a red Arkansas landscape',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'video',
            srcMp4: pinnacleRxSubMp4,
            srcWebm: pinnacleRxSubWebm,
            poster: pinnacleRxSubPoster,
            frame: 'browser',
            caption: 'Provider Rx submission — one page',
            alt: 'Scrolling Pinnacle’s provider Rx submission page on desktop',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: pinnacleWomens,
            frame: 'browser',
            caption: 'Women’s health specialty page',
            alt: 'Pinnacle pharmacy women’s health and OBGYN specialty page',
          },
        ],
      },
      {
        type: 'points',
        points: ['Copy and messaging overhaul', 'Clear language about local staffing and pickup'],
      },
      { type: 'end' },
    ],
  },
  {
    id: 'prosource',
    index: '05',
    name: 'ProSource Pharmacy',
    // Standing constraint outranks the draft tag: Prosource is not live —
    // 'in progress', NEVER a live link anywhere on the site.
    tag: 'Las Vegas · in progress',
    color: 'var(--prosource-flood)', // PINNED brand
    colorFg: 'var(--prosource-flood-fg)',
    colorInk: 'var(--red-deep)',
    colorDisplay: 'var(--display-red)',
    colorHover: 'var(--flood-red)',
    displayFg: 'var(--display-red-fg)',
    liveUrl: LIVE_URLS.prosource,
    /* P7 — white/black/red, bolder and more industrial: panels alternate
       vivid red and near-black, both white-fg (single polarity holds:
       white passes on BOTH members, so mid-wipe overlaps stay legible) */
    palette: {
      flood: 'var(--prosource-flood)',
      floodFg: 'var(--prosource-flood-fg)',
      accent: 'var(--prosource-accent)',
      accentInk: 'var(--prosource-accent-ink)',
      ghost: 'var(--prosource-ghost)',
      surfaces: [
        { bg: 'var(--prosource-surface-1)', fg: 'var(--prosource-surface-1-fg)' },
        { bg: 'var(--prosource-surface-2)', fg: 'var(--prosource-surface-2-fg)' },
      ],
    },
    monument: 'ProSource',
    slug: 'pg-05',
    preview: prosourceHome,
    panels: [
      {
        type: 'statement',
        statement: 'The Las Vegas team already had a signature red. I used it to tie the site to the Nevada landscape. The design is complete and awaiting launch.',
      },
      {
        type: 'media',
        body: 'Patients and prescribers visit for different reasons. I gave each group its own starting point and kept the most common actions near the top.',
        bodyDraft: true,
        verify: ['red-brand / Vegas-pace characterization'],
        items: [
          {
            kind: 'image',
            src: prosourceHome,
            mobile: { srcSet: `${prosourceHomeMobileSm} 480w, ${prosourceHomeMobileLg} 780w` },
            frame: 'browser',
            caption: 'Homepage — ProSource red',
            alt: 'ProSource Pharmacy homepage in brand red',
          },
          {
            kind: 'video',
            srcMp4: prosourceHomeMobMp4,
            srcWebm: prosourceHomeMobWebm,
            poster: prosourceHomeMobPoster,
            frame: 'phone',
            caption: 'Homepage on a phone',
            alt: 'Scrolling the ProSource Pharmacy homepage on a phone',
          },
        ],
      },
      {
        type: 'media',
        body: 'Picture someone with a prescription bottle in one hand and a phone in the other. I kept the refill instructions short so it’s easy to see what to do next.',
        bodyDraft: true,
        items: [
          {
            // Captured from the LOCAL pharmacy-sites build — ProSource is not
            // public and never gets a live link.
            kind: 'video',
            srcMp4: prosourceRefillMp4,
            srcWebm: prosourceRefillWebm,
            poster: prosourceRefillPoster,
            frame: 'browser',
            caption: 'Requesting a refill',
            alt: 'Scrolling ProSource’s Rx refill request form on desktop',
          },
          {
            kind: 'image',
            src: prosourceRefillMobile,
            frame: 'phone',
            caption: 'The same form on a phone',
            alt: 'ProSource Pharmacy Rx refill form on a phone',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: prosourceAbout,
            frame: 'browser',
            caption: 'About — built for Nevada',
            alt: 'ProSource Pharmacy about page: “Built for Nevada. Here for the Long Haul.”',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: prosourceDerm,
            frame: 'browser',
            caption: 'Dermatology specialty page',
            alt: 'ProSource Pharmacy dermatology prescription support page',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: prosourceFaq,
            frame: 'browser',
            caption: 'FAQ — plain answers',
            alt: 'ProSource Pharmacy frequently asked questions page',
          },
        ],
      },
      {
        type: 'points',
        // Draft's "Zero phone-tag refills" withheld pending Preston's
        // claim-comfort call (no-invented-metrics adjacency).
        points: ['12+ page build', 'Separate paths for patients and prescribers'],
      },
      { type: 'end' },
    ],
  },
  {
    id: 'fieldintel',
    index: '06',
    name: 'Custom CRM',
    tag: 'Built for sales reps',
    color: 'var(--fieldintel-flood)', // PINNED brand
    colorFg: 'var(--fieldintel-flood-fg)',
    colorInk: 'var(--purple-deep)',
    colorDisplay: 'var(--display-purple)',
    colorHover: 'var(--flood-purple)',
    displayFg: 'var(--display-purple-fg)',
    liveUrl: LIVE_URLS.fieldintel,
    /* P7 — Custom CRM keeps its plum system (ink · orange · tan lives
       in the product; the portfolio treatment stays plum) */
    palette: {
      flood: 'var(--fieldintel-flood)',
      floodFg: 'var(--fieldintel-flood-fg)',
      accent: 'var(--fieldintel-accent)',
      accentInk: 'var(--fieldintel-accent-ink)',
      ghost: 'var(--fieldintel-ghost)',
      surfaces: [
        { bg: 'var(--fieldintel-surface-1)', fg: 'var(--fieldintel-surface-1-fg)' },
        { bg: 'var(--fieldintel-surface-2)', fg: 'var(--fieldintel-surface-2-fg)' },
      ],
    },
    monument: 'Custom CRM',
    slug: 'pg-06',
    preview: crmToday,
    panels: [
      {
        type: 'statement',
        statement: 'I built this tool for my own sales territory. Before I walk into an office I can see our last conversation, the visit history and what to follow up on.',
      },
      /* Re-shoot 2026-11-14: every Compass asset below comes from the
         FICTIONAL pilot demo (fictional offices/prescribers/reps, synthetic
         notes) with the DEMO · SAMPLE DATA badge in-frame. Keep the week, analytics and accounts clips
         unimported and crmVerified:false until Preston approves them.
         When approved, restore each clip and its poster together. */
      {
        type: 'media',
        body: 'Nothing off the shelf understood a day spent between dermatology offices. The Today dashboard shows the whole day in one view: visits, follow-ups, and what’s moving.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: null,
            mp4First: true, // mp4 < webm (measured)
            srcWebm: null,
            poster: null,
            frame: 'phone',
            caption: 'Today dashboard — the day at a glance',
            alt: 'Custom CRM Home on a phone, stepping through each day’s route (demo data)',
            crmVerified: false,
          },
          {
            kind: 'image',
            src: crmToday,
            frame: 'browser',
            caption: 'Home on desktop — the next stop first',
            alt: 'Custom CRM Home on desktop: the next stop, the day’s three stops and follow-ups due (demo data)',
          },
        ],
      },
      {
        type: 'media',
        body: 'Every visit becomes data: territory coverage, account activity, momentum by practice. The analytics view turns a season of windshield time into a plan for next week.',
        bodyDraft: true,
        items: [
          {
            kind: 'video',
            srcMp4: null,
            srcWebm: null,
            poster: null,
            frame: 'browser',
            caption: 'Analytics — a season, measured',
            alt: 'Scrolling the Custom CRM analytics page: fills vs last month, what changed, this week’s focus (demo data)',
            crmVerified: false,
          },
          {
            kind: 'image',
            src: crmAnalyticsMobile,
            mobile: { srcSet: `${crmAnalyticsMobileSm} 480w, ${crmAnalyticsMobile} 780w` },
            frame: 'phone',
            caption: 'Analytics on a phone',
            alt: 'Custom CRM analytics on a phone: total fills this month and what changed (demo data)',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'video',
            srcMp4: null,
            srcWebm: null,
            poster: null,
            frame: 'browser',
            caption: 'Accounts — every office, one search',
            alt: 'Scrolling the Custom CRM accounts list: offices with visit status, fills and next actions (demo data)',
            crmVerified: false,
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: crmReports,
            frame: 'browser',
            caption: 'Field notes + device sync',
            alt: 'Custom CRM visit reports with field notes and the “All saved” sync status (demo data)',
          },
          {
            kind: 'image',
            src: crmLogVisitMobile,
            mobile: { srcSet: `${crmLogVisitMobileSm} 480w, ${crmLogVisitMobile} 780w` },
            frame: 'phone',
            caption: 'Log visit — from the parking lot',
            alt: 'Custom CRM Log visit sheet on a phone: outcome, who you spoke with and a short note (demo data)',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: crmNotes,
            frame: 'browser',
            caption: 'Office notes — what the next rep should know',
            alt: 'Custom CRM office notes: a pinned drop-off note plus parking, lunch and email notes (demo data)',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: crmTeam,
            frame: 'browser',
            caption: 'Team — the week, rep by rep',
            alt: 'Custom CRM manager Team view: this week’s stops, conversations and reach by rep (demo data)',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: crmCoverage,
            frame: 'browser',
            caption: 'Route — coverage by area',
            alt: 'Custom CRM route page: the day’s stops, then coverage by area and offices reached week by week (demo data)',
          },
        ],
      },
      {
        type: 'media',
        items: [
          {
            kind: 'image',
            src: crmOffice,
            frame: 'browser',
            caption: 'Office page — before you walk in',
            alt: 'Custom CRM office page: last visit, cadence, recent attempts and quick actions (demo data)',
          },
        ],
      },
      {
        type: 'points',
        points: [
          'Designed and built solo, for daily real use',
          'Demo shown with synthetic data',
          'Web + iOS design system (ink · orange · tan)',
        ],
      },
      { type: 'end' },
    ],
  },
  {
    id: 'stellar',
    index: '07',
    name: 'Stellar Leadership',
    tag: 'Design in progress',
    color: 'var(--stellar-flood)',
    colorFg: 'var(--stellar-flood-fg)',
    colorInk: 'var(--stellar-accent-ink)',
    colorDisplay: 'var(--spark)',
    colorHover: 'var(--stellar-flood)',
    displayFg: 'var(--anchor-fg)',
    liveUrl: LIVE_URLS.stellar,
    palette: {
      flood: 'var(--stellar-flood)',
      floodFg: 'var(--stellar-flood-fg)',
      accent: 'var(--stellar-accent)',
      accentInk: 'var(--stellar-accent-ink)',
      ghost: 'var(--stellar-ghost)',
      surfaces: [
        { bg: 'var(--stellar-surface-1)', fg: 'var(--stellar-surface-fg)' },
        { bg: 'var(--stellar-surface-2)', fg: 'var(--stellar-surface-fg)' },
        { bg: 'var(--stellar-surface-3)', fg: 'var(--stellar-surface-fg)' },
      ],
    },
    monument: ['Stellar', 'Leadership'],
    slug: 'pg-07',
    preview: stellarHome,
    panels: [
      {
        type: 'statement',
        statement: 'For John and Natalie Saiz, I’m designing a leadership site with a city above the clouds. See how the same skyline changes from day to night.',
        statementDraft: true,
      },
      {
        type: 'media',
        body: 'I wanted the homepage to feel like the cover of an old science fiction paperback. A flying car cuts across the foreground, with a whole city moving behind it.',
        bodyDraft: true,
        items: [{
          kind: 'image',
          frame: 'browser',
          src: stellarHome,
          fit: true,
          mobile: { srcSet: `${stellarHomeMobileSm} 480w, ${stellarHomeMobile} 780w` },
          caption: 'Daylight over the city',
          captionDraft: true,
          alt: 'Stellar Leadership by day, with a red flying car, saucer-shaped towers and a ringed planet above the clouds.',
        }],
      },
      {
        type: 'media',
        body: 'Visitors can switch from day to night. The sky fills with stars and the headline turns cream so it stays readable.',
        bodyDraft: true,
        items: [{
          kind: 'image',
          frame: 'browser',
          src: stellarNight,
          fit: true,
          mobile: { srcSet: `${stellarNightMobileSm} 480w, ${stellarNightMobile} 780w` },
          caption: 'The same view after dark',
          captionDraft: true,
          alt: 'Night mode on the Stellar Leadership homepage, with cream lettering and a starry navy sky.',
        }],
      },
      {
        type: 'media',
        body: 'Further down the page, I tucked in an arcade game. Players take aim at scope creep and silos with the keyboard, or use their thumbs on a phone.',
        bodyDraft: true,
        items: [{
          kind: 'image',
          frame: 'browser',
          src: stellarArcade,
          fit: true,
          mobile: { srcSet: `${stellarArcadeMobileSm} 480w, ${stellarArcadeMobile} 780w` },
          caption: 'Clear the threat board',
          captionDraft: true,
          alt: 'A miniature arcade cabinet with rows of pixel icons, a rocket and a bright orange start button.',
        }],
      },
      {
        type: 'points',
        label: 'In this design preview',
        points: ['An illustrated city in 3D', 'Day and night themes', 'An arcade game for keyboard and touch'],
      },
      { type: 'end' },
    ],
  },
]

/* Y1: the about SHAPE is retired from the composition — About opens from
   the wordmark and the Index row. The About OVERLAY below is unchanged. */

/*
 * About overlay (R5) — a non-proof entry on the same panel system.
 * Cream backdrop with ink text (10.43:1). Excluded from the Next-proof
 * ring by design; reachable from the wordmark, the index layer, and
 * the last project's end-panel link. Voice register: plainspoken, owner-friendly —
 * statements/points are PLACEHOLDER copy for the G2 pass.
 */
export const aboutOverlay = {
  id: 'about',
  index: '—',
  name: 'About Preston',
  tag: 'Denver, Colorado',
  monument: 'HELLO!',
  // N2 fix: `color` is the overlay ground (--ov). The migration left it as
  // --flood-green-fg (= --ink = black), so About rendered black-on-black. About
  // is a site-owned paper document: light ground, ink text (AA 10.4:1).
  color: 'var(--paper)',
  colorFg: 'var(--ink)',
  // P5: reconciled to site-copy-draft-v1.md (draft priority). Lines where
  // the draft left an open [VERIFY] hole (RuneScape year, dog's name)
  // keep the prior working copy — flagged in content-state-report §6.
  panels: [
    {
      // About v3: HELLO! + interleaved 5-beat scroll (monument → profile photo →
      // beat 1 → Machu photo → beat 2 → mono links), rendered by the statement
      // case's isAbout branch. Verbatim-approved copy.
      type: 'statement',
      beats: [
        'I’m Preston Gray, a graphic designer and copywriter in Denver. I also work in field sales. Walking into businesses and talking with owners has taught me to listen for the details they take for granted. Those are often the things customers care about most.',
        'I like figuring out which words to keep, which image tells the story and what can go. I bring that same eye to video editing, from a quick social clip to a long interview. Off the clock, my wife and I get outside whenever we can. That’s us at Machu Picchu.',
      ],
    },
  ],
}

/** @param {string} id */
export const getProof = (id) => projects.find((p) => p.id === id) ?? null

/** @param {string} slug spread id, e.g. "pg-01" */
export const getProofBySlug = (slug) =>
  projects.find((p) => p.slug === slug) ?? null
