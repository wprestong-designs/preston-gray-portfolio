// Run before first paint on every entry, including the static error page.
;(() => {
  const root = document.documentElement
  const toolbar = document.querySelector('meta[name="theme-color"]')
  const preview = new URLSearchParams(location.search).get('appearance')
  const morning = 7
  const evening = 19
  let timer

  function apply(night) {
    root.toggleAttribute('data-night', night)
    root.style.colorScheme = night ? 'dark' : 'light'
    toolbar.content = night ? '#10111b' : '#ffffff'
  }

  // An explicit preview lasts only for this URL. No geolocation or storage needed.
  if (preview === 'day' || preview === 'night') {
    apply(preview === 'night')
    return
  }

  function sync() {
    clearTimeout(timer)
    const now = new Date()
    const hour = now.getHours()
    apply(hour < morning || hour >= evening)

    // Construct the next boundary in local calendar time, even across DST.
    const next = new Date(now)
    if (hour >= evening) next.setDate(next.getDate() + 1)
    next.setHours(hour >= morning && hour < evening ? evening : morning, 0, 0, 0)
    timer = setTimeout(sync, next - now)
  }

  sync()
  window.addEventListener('pageshow', sync)
  window.addEventListener('focus', sync)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync()
  })
})()
