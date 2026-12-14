import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { getProof } from './data/projects.js'
import Poster from './components/Poster.jsx'
import IndexLayer from './components/IndexLayer.jsx'
import ContactLayer from './components/ContactLayer.jsx'
import MotionTunePanel from './components/MotionTunePanel.jsx'
import ProjectOverlay from './components/ProjectOverlay.jsx'
import { FloodProvider } from './context/FloodColor.jsx'
import { OverlayProvider } from './context/OverlayProvider.jsx'
import { useProofOverlay } from './context/overlay-context.js'
import { LightboxProvider } from './components/Lightbox.jsx'
import './App.css'

/*
 * R1: the homepage is the poster — the former sections (Navbar, ProofIndex,
 * FeaturedWork, Services, About, ContactCTA) are UNMOUNTED, not deleted;
 * their content feeds the overlays, the IndexLayer, and the coming /work/
 * subpage (S1). ProofIndex itself lives on inside the IndexLayer.
 *
 * Layering: main (poster) is inert while the IndexLayer (z-100, inside
 * #root) is open; the project overlay (z-200, portaled to body) inerts all
 * of #root — including the layer — so a row-opened overlay closes back to
 * a still-open index with focus restored to the row.
 */
function OverlayRoot() {
  const { openId, finalizeClose } = useProofOverlay()
  return createPortal(
    <AnimatePresence onExitComplete={finalizeClose}>
      {openId && <ProjectOverlay key="project-overlay" />}
    </AnimatePresence>,
    document.body,
  )
}

function PageChrome() {
  const { layerOpen, setLayerOpen, contactOpen, setContactOpen, openId, open, close } = useProofOverlay()
  const previous = useRef('')

  // A shared URL should open the same project on a fresh visit or a reload.
  // One history entry covers the whole tour, including Next and Contact.
  useEffect(() => {
    function readLocation() {
      const hash = window.location.hash
      const match = hash.match(/^#proof-([a-z]+)$/)
      const id = match?.[1] === 'network' ? 'bristol' : match?.[1]
      setContactOpen(hash === '#contact')
      if (id === 'about' || getProof(id)) open(id, null, null)
      else close()
    }
    readLocation()
    window.addEventListener('hashchange', readLocation)
    return () => window.removeEventListener('hashchange', readLocation)
  }, [open, close, setContactOpen])

  useEffect(() => {
    const hash = contactOpen ? '#contact' : openId ? `#proof-${openId}` : ''
    const last = previous.current
    previous.current = hash
    if (hash === location.hash) return
    if (hash) {
      if (last || location.hash.startsWith('#proof-') || location.hash === '#contact') {
        history.replaceState(history.state, '', hash)
      } else {
        history.pushState({ poster: true }, '', hash)
      }
      return
    }
    if (!last || last !== location.hash) return

    // A real back navigation restores the referring card and scroll offset.
    const ref = document.referrer && new URL(document.referrer)
    const fromList = ref && ref.origin === location.origin &&
      ['/work/', '/small-business/', '/colophon/'].includes(ref.pathname)
    if (history.length > 1 && (history.state?.poster || fromList)) {
      history.back()
    } else if (last.startsWith('#proof-') || history.state?.project) {
      location.replace('/work/')
    } else {
      history.replaceState(null, '', location.pathname + location.search)
    }
  }, [contactOpen, openId])

  return (
    <>
      <main inert={layerOpen || contactOpen}>
        <Poster />
      </main>
      {/* Focus return lives in the layers (deferred until <main> is no
          longer inert): back to the opener, else these utilities. */}
      <IndexLayer
        open={layerOpen}
        returnFocusId="index-util"
        onClose={() => setLayerOpen(false)}
      />
      <ContactLayer
        open={contactOpen}
        returnFocusId="contact-util"
        onClose={() => setContactOpen(false)}
      />
      <OverlayRoot />
      {/* §2 dev-only close-feel tuner (?tune=1). */}
      {import.meta.env.DEV &&
        new URLSearchParams(window.location.search).get('tune') === '1' && (
          <MotionTunePanel />
        )}
    </>
  )
}

function App() {
  return (
    <LayoutGroup>
      <FloodProvider>
        <OverlayProvider>
          <LightboxProvider>
            <PageChrome />
          </LightboxProvider>
        </OverlayProvider>
      </FloodProvider>
    </LayoutGroup>
  )
}

export default App
