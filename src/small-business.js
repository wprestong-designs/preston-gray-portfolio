import './work.js'
import './small-business.css'

// Keep every example readable as a normal anchor target without JavaScript.
const examples = document.querySelector('.examples')
const links = [...examples.querySelectorAll('a')]
const concepts = links.map(link => document.getElementById(link.hash.slice(1)))

function showExample() {
  if (location.hash === '#ai') document.getElementById('ai').open = true

  // Following a link to a service should preserve the project being viewed.
  const hash = location.hash === '#restaurant' ? '#ice-cream' : location.hash
  const selected = links.find(link => link.hash === hash)
    || examples.querySelector('[aria-current]')
    || links[0]
  links.forEach((link, index) => {
    concepts[index].hidden = link !== selected
    if (link === selected) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  })
  if (hash === selected.hash) {
    document.querySelector('.examples-heading').scrollIntoView({ block: 'start', behavior: 'instant' })
  }
}

showExample()
window.addEventListener('hashchange', showExample)
