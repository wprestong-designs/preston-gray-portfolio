/*
 * ContactLayer (Workstream C) — the contact page as a JOB TICKET: the
 * print-shop intake document. A full-viewport layer (mirrors IndexLayer's
 * inert/focus/ESC pattern) opened from every Contact affordance and from the
 * /#contact hash.
 *
 * Form is primary; a plain visible email is the alternative for form-skeptics.
 * Backend is WEB3FORMS (host-agnostic): the component POSTs FormData straight
 * to api.web3forms.com with a public access key (VITE_WEB3FORMS_KEY) + a
 * honeypot (FormData, not JSON — JSON's CORS preflight is challenged by
 * Web3Forms' bot protection and fails for real visitors).
 * No static form definition, no build-time detection — portable across hosts.
 * The notification inbox is bound to the access key (set when Preston creates
 * it). Replaced Netlify Forms, whose build-time form registration silently
 * failed in production.
 *
 * States (all in the system vocabulary): idle form · submitting · success
 * (stamped "TICKET RECEIVED") · error (inline validation, SR-announced, plus a
 * failure fallback that surfaces the mailto with the message preserved so
 * nothing typed is ever lost). Reduced-motion + keyboard/VoiceOver parity.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { canFocus, focusWhenReady } from '../context/focus.js'

// Backend: WEB3FORMS (host-agnostic — replaced Netlify Forms, which relied on
// build-time form detection that Netlify never registered → prod submissions
// silently failed). The POST goes straight to api.web3forms.com, so there is
// no static form to detect and the response is the real success/failure.
//
// VITE_WEB3FORMS_KEY is set in .env locally and in the Cloudflare Pages env
// vars (before the build that ships it — Vite inlines it). Web3Forms keys are
// public by design (client-side), so shipping it in the bundle is safe.
const REVIEW = import.meta.env.VITE_REVIEW_MODE === '1'
const ACCESS_KEY = import.meta.env.VITE_WEB3FORMS_KEY
const EMAIL = 'w.preston.gray@gmail.com'
const NEEDS = ['Graphic design', 'Copywriting', 'Web design', 'Print marketing', 'Social media', 'Video editing', 'Not sure yet']
const TIMELINE = ['ASAP', 'This quarter', 'Just exploring']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ContactLayer({ open, onClose, returnFocusId }) {
  const reducedMotion = useReducedMotion()
  const uid = useId()
  const closeRef = useRef(null)
  const nameRef = useRef(null)
  const emailRef = useRef(null)
  const messageRef = useRef(null)
  const successRef = useRef(null)
  const errSummaryRef = useRef(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [business, setBusiness] = useState('')
  const [needs, setNeeds] = useState([])
  const [timeline, setTimeline] = useState('')
  const [message, setMessage] = useState('')
  const [botField, setBotField] = useState('')
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | success | error

  // Reopening after a successful send starts a fresh ticket (render-phase
  // adjust — the success state used to persist until reload).
  const [lastOpen, setLastOpen] = useState(open)
  if (lastOpen !== open) {
    setLastOpen(open)
    if (open && status === 'success') {
      setName('')
      setEmail('')
      setBusiness('')
      setNeeds([])
      setTimeline('')
      setMessage('')
      setBotField('')
      setErrors({})
      setStatus('idle')
    }
  }

  const fieldRefs = { name: nameRef, email: emailRef, message: messageRef }

  // Focus: land on the close control once the layer is actually visible,
  // and on close return to the opener (else the Contact utility) once <main>
  // is no longer inert. Both deferred via focusWhenReady — a same-tick
  // .focus() fell to <body> (WCAG 2.4.3).
  const openerRef = useRef(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) {
      wasOpen.current = true
      const active = document.activeElement
      openerRef.current =
        active && active !== document.body && !closeRef.current?.closest('[role="dialog"]')?.contains(active)
          ? active
          : null
      return focusWhenReady(() => closeRef.current)
    }
    if (!wasOpen.current) return undefined
    wasOpen.current = false
    const opener = openerRef.current
    openerRef.current = null
    return focusWhenReady(() =>
      canFocus(opener) ? opener : document.getElementById(returnFocusId),
    )
  }, [open, returnFocusId])

  // ESC closes (only meaningful while open).
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // On success, move focus to the confirmation so it is announced + reachable.
  useEffect(() => {
    if (status === 'success') successRef.current?.focus()
  }, [status])

  const toggleNeed = (n) =>
    setNeeds((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]))

  const validate = () => {
    const e = {}
    if (!name.trim()) e.name = 'Your name, please.'
    if (!email.trim()) e.email = 'An email so I can reply.'
    else if (!EMAIL_RE.test(email.trim())) e.email = "That email doesn't look right."
    if (!message.trim()) e.message = 'Please add a short message.'
    return e
  }

  // Failure fallback: a mailto that carries everything typed (including the
  // sender's email), so a network/backend failure never loses the ticket.
  // Also shown copyable in the UI.
  const mailtoHref = () => {
    const head = [
      history.state?.project && `Project viewed: ${history.state.project}`,
      email.trim() && `Email: ${email.trim()}`,
      business && `Business: ${business}`,
      needs.length > 0 && `Needs: ${needs.join(', ')}`,
      timeline && `Timeline: ${timeline}`,
    ].filter(Boolean)
    const lines = [...head, '', message].join('\n')
    const subject = `Project inquiry — ${name || 'new enquiry'}`
    return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines)}`
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      // Focus the first invalid field (source order), announce the summary.
      const first = ['name', 'email', 'message'].find((k) => errs[k])
      fieldRefs[first]?.current?.focus()
      return
    }
    setErrors({})
    // Honeypot: a bot that fills the hidden field is dropped silently.
    if (botField) {
      setStatus('success')
      return
    }
    if (REVIEW) {
      setStatus('success')
      return
    }
    // No access key configured → don't fire a doomed request or silently
    // no-op. Route straight to the error state so the mailto fallback surfaces
    // and nothing typed is lost.
    if (!ACCESS_KEY) {
      setStatus('error')
      requestAnimationFrame(() => errSummaryRef.current?.focus())
      return
    }
    setStatus('submitting')
    try {
      // FormData, NOT JSON: a JSON body forces a CORS preflight (OPTIONS),
      // and Web3Forms' bot protection challenges that preflight (403,
      // cf-mitigated: challenge) — so every JSON submission died as a
      // network error for real visitors. FormData is a CORS "simple
      // request" with no preflight and goes straight through.
      const fields = {
        access_key: ACCESS_KEY,
        subject: `Project inquiry — ${name || 'new enquiry'}`,
        from_name: name,
        replyto: email,
        ...(history.state?.project ? { project_viewed: history.state.project } : {}),
        name,
        email,
        business,
        needs: needs.join(', '),
        timeline,
        message,
        // Web3Forms server-side honeypot (empty = human). Belt-and-suspenders
        // with the client short-circuit above.
        botcheck: botField,
      }
      const formData = new FormData()
      Object.entries(fields).forEach(([k, v]) => formData.append(k, v))
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw new Error(`submit failed: ${res.status}`)
      setStatus('success')
    } catch {
      setStatus('error')
      requestAnimationFrame(() => errSummaryRef.current?.focus())
    }
  }

  const variants = reducedMotion
    ? { open: { opacity: 1, visibility: 'visible' }, closed: { opacity: 0, transitionEnd: { visibility: 'hidden' } } }
    : { open: { y: 0, visibility: 'visible' }, closed: { y: '-100%', transitionEnd: { visibility: 'hidden' } } }

  const errId = (f) => (errors[f] ? `${uid}-${f}-err` : undefined)

  return (
    <motion.div
      id="contact-layer"
      className="contact-layer"
      role="dialog"
      aria-modal="true"
      aria-label="Contact Preston"
      inert={!open}
      initial={false}
      animate={open ? 'open' : 'closed'}
      variants={variants}
      transition={reducedMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 220, damping: 28 }}
    >
      <div className="contact-layer__chrome">
        <span className="contact-layer__mark">Contact</span>
        <button ref={closeRef} type="button" className="contact-layer__close" aria-label="Close contact" onClick={onClose}>
          &times;
        </button>
      </div>

      <div className="contact-layer__body">
        {status === 'success' ? (
          <section className="ticket-done" aria-live="polite">
            <p className="ticket-done__stamp">{REVIEW ? 'Preview only' : 'Message sent'}</p>
            <h2 ref={successRef} tabIndex={-1} className="ticket-done__title">
              {REVIEW ? 'No message was sent.' : <>Thanks, {name}. I’ll reply within 1–2 business days.</>}
            </h2>
            <p className="ticket-done__sub">
              You can also reach me at{' '}
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
            </p>
            <button type="button" className="ticket-btn" onClick={onClose}>
              Close
            </button>
          </section>
        ) : (
          <>
            <header className="ticket-head">
              <h2 className="ticket-head__title">Tell me about your project</h2>
              {history.state?.project && <p className="ticket-reference">Project example · {history.state.project}</p>}
              <p className="ticket-head__sub">
                I’ll reply within 1–2 business days. Prefer email?{' '}
                <a href={`mailto:${EMAIL}`} className="ticket-head__mail">{EMAIL}</a>
              </p>
            </header>

            {status === 'error' && (
              <div ref={errSummaryRef} tabIndex={-1} className="ticket-fail" role="alert">
                <p>
                  Something went wrong sending that. Nothing&rsquo;s lost — open it in your email app:
                </p>
                <a className="ticket-btn ticket-btn--mail" href={mailtoHref()}>
                  Email it instead
                </a>
                <label className="ticket-field ticket-field--copy">
                  <span className="ticket-label">Or copy your message</span>
                  <textarea className="ticket-input" readOnly rows={4} value={message} aria-label="Your message, copyable" />
                </label>
              </div>
            )}

            {/* Web3Forms: a plain client-side POST (see handleSubmit). No
                host-specific attributes, no build-time detection — the form
                is fully portable across hosts. */}
            <form onSubmit={handleSubmit} noValidate className="ticket-form">
              <p className="ticket-hp" aria-hidden="true">
                <label>
                  Don&rsquo;t fill this out: <input name="botcheck" tabIndex={-1} autoComplete="off" value={botField} onChange={(e) => setBotField(e.target.value)} />
                </label>
              </p>

              <div className="ticket-row">
                <label className="ticket-field" htmlFor={`${uid}-name`}>
                  <span className="ticket-label">Name <b aria-hidden="true">*</b></span>
                  <input
                    ref={nameRef}
                    id={`${uid}-name`}
                    name="name"
                    className={`ticket-input${errors.name ? ' is-invalid' : ''}`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errId('name')}
                    autoComplete="name"
                  />
                  {errors.name && <span id={errId('name')} className="ticket-err">{errors.name}</span>}
                </label>

                <label className="ticket-field" htmlFor={`${uid}-email`}>
                  <span className="ticket-label">Email <b aria-hidden="true">*</b></span>
                  <input
                    ref={emailRef}
                    id={`${uid}-email`}
                    name="email"
                    type="email"
                    inputMode="email"
                    className={`ticket-input${errors.email ? ' is-invalid' : ''}`}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errId('email')}
                    autoComplete="email"
                  />
                  {errors.email && <span id={errId('email')} className="ticket-err">{errors.email}</span>}
                </label>
              </div>

              <label className="ticket-field" htmlFor={`${uid}-message`}>
                <span className="ticket-label">Message <b aria-hidden="true">*</b></span>
                <textarea
                  ref={messageRef}
                  id={`${uid}-message`}
                  name="message"
                  rows={4}
                  className={`ticket-input ticket-textarea${errors.message ? ' is-invalid' : ''}`}
                  placeholder="Who do you want to reach, and what would you like them to do?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errId('message')}
                />
                {errors.message && <span id={errId('message')} className="ticket-err">{errors.message}</span>}
              </label>

              <details className="ticket-more">
                <summary>Add project details (optional)</summary>
                <div className="ticket-options">
                  <label className="ticket-field" htmlFor={`${uid}-business`}>
                    <span className="ticket-label">Business name <em>(optional)</em></span>
                    <input
                      id={`${uid}-business`}
                      name="business"
                      className="ticket-input"
                      value={business}
                      onChange={(e) => setBusiness(e.target.value)}
                      autoComplete="organization"
                    />
                  </label>

                  <fieldset className="ticket-field ticket-chips">
                    <legend className="ticket-label">What can I help with? <em>(pick any)</em></legend>
                    <div className="ticket-chiprow">
                      {NEEDS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`ticket-chip${needs.includes(n) ? ' is-on' : ''}`}
                          aria-pressed={needs.includes(n)}
                          onClick={() => toggleNeed(n)}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="ticket-field ticket-chips">
                    <legend className="ticket-label">Timeline <em>(optional)</em></legend>
                    <div className="ticket-chiprow">
                      {TIMELINE.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`ticket-chip${timeline === t ? ' is-on' : ''}`}
                          aria-pressed={timeline === t}
                          onClick={() => setTimeline((prev) => (prev === t ? '' : t))}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </details>

              <button type="submit" className="ticket-btn ticket-btn--submit" disabled={status === 'submitting'}>
                {status === 'submitting' ? 'Sending…' : 'Send my message'}
              </button>
              <p className="ticket-fineprint">{REVIEW ? 'Preview only. This form won’t send email.' : 'This comes straight to me.'}</p>
            </form>
          </>
        )}
      </div>
    </motion.div>
  )
}
