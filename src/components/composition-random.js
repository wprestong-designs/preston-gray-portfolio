import { SCENES } from './poster-scenes.js'

// A seeded walk gives the production player and the browser harness
// the same ordering and enforces a cooldown on similar subjects.
export function makeRng(seed) {
  let t = (seed >>> 0) || 1
  return () => {
    t += 0x6d2b79f5
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

/* The palette axis. Order is irrelevant — the shuffle-bag randomizes it. */
export const SITE_THEMES = [
  'memphis', 'cartoon', 'windbreaker', 'techlab',
  'foodcourt', 'lisafrank', 'arcade', 'splash',
]

// The studio also offers the original alternate colorways.
export const THEMES = [...new Set([
  ...Object.values(SCENES).map(scene => scene.theme),
  ...SITE_THEMES, 'bauhaus', 'orchid',
])]

/* Random walk on the legal-adjacency graph. Each step: neighbors of the current
   state, minus the last `avoidLast` visited, weighted toward least-recently-seen
   so coverage doesn't rut. Falls back gracefully if every neighbor is banned. */
export function makeWalk(graph, rng, { start, avoidLast = 3 } = {}) {
  const first = start ?? Object.keys(graph)[0]
  const history = [first]
  const seenStep = new Map([[first, 0]])
  let step = 0
  const advance = () => {
    step += 1
    const current = history[history.length - 1]
    // Keep related silhouettes apart too. Prefer a legal successor of
    // every recent scene, relaxing the oldest constraint on small rosters.
    const recent = history.slice(-avoidLast)
    const all = graph[current] || []
    let pool = all.filter((s) => s !== current && !recent.includes(s))
    if (!pool.length) pool = all.filter((s) => s !== current)
    for (let i = recent.length - 2; i >= 0; i--) {
      const distinct = pool.filter((s) => graph[recent[i]]?.includes(s))
      if (!distinct.length) break
      pool = distinct
    }
    if (!pool.length) return current
    // LRU weight — larger gap since last seen ⇒ heavier
    const weights = pool.map((s) => step - (seenStep.get(s) ?? -1000))
    const total = weights.reduce((a, b) => a + b, 0) || pool.length
    let r = rng() * total
    let pick = pool[pool.length - 1]
    for (let i = 0; i < pool.length; i += 1) {
      r -= weights[i]
      if (r <= 0) {
        pick = pool[i]
        break
      }
    }
    history.push(pick)
    seenStep.set(pick, step)
    return pick
  }
  return { advance, history }
}

/* Run the walk `steps` times from a fixed seed and tally state visits — the
   coverage proof (evidence the whole roster gets traversed, no starvation). */
export function walkCoverage(graph, seed, steps, start = Object.keys(graph)[0]) {
  const rng = makeRng(seed)
  const walk = makeWalk(graph, rng, { start })
  const counts = {}
  for (const k of Object.keys(graph)) counts[k] = 0
  counts[start] = 1
  for (let i = 0; i < steps; i += 1) counts[walk.advance()] += 1
  return counts
}
