import './work.js'
import './small-business.css'

// Keep every example readable as a normal anchor target without JavaScript.
const examples = document.querySelector('.examples')
const links = [...examples.querySelectorAll('a')]
const concepts = links.map(link => document.getElementById(link.hash.slice(1)))

function showExample() {
  const selected = links.find(link => link.hash === location.hash) || links[0]
  links.forEach((link, index) => {
    concepts[index].hidden = link !== selected
    if (link === selected) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  })
  if (location.hash === selected.hash) {
    document.querySelector('.examples-heading').scrollIntoView({ block: 'start', behavior: 'instant' })
  }
}

showExample()
window.addEventListener('hashchange', showExample)
