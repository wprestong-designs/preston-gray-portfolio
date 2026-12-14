// Back to front, also the paint order on the rotating sphere. Each new
// project needs a theme role here and a piece in both views of every scene.
export const POSTER_ROLE = {
  fieldintel: '--wildcard',
  bristol: '--pop-1',
  summit: '--lead',
  ourco: '--pop-2',
  pinnacle: '--support',
  prosource: '--signal',
  stellar: '--spark',
}
export const POSTER_IDS = Object.keys(POSTER_ROLE)

// The full studio catalogue stays available to the composer and visual tests.
export const SCENES = {
  sunflower: { theme: 'marigold', family: 'garden' },
  octopus: { theme: 'coral', family: 'ocean' },
  castle: { theme: 'storybook', family: 'city' },
  headphones: { theme: 'stereo', family: 'music' },
  panda: { theme: 'bamboo', family: 'animal' },
  ramen: { theme: 'umami', family: 'food' },
  windmill: { theme: 'tulipfield', family: 'garden' },
  rollerskate: { theme: 'disco', family: 'object' },
  peacock: { theme: 'plumage', family: 'bird' },
  gondola: { theme: 'alpine', family: 'travel' },
  guitar: { theme: 'encore', family: 'music' },
  elephant: { theme: 'parade', family: 'animal' },
  bridge: { theme: 'goldengate', family: 'city' },
  robot: { theme: 'circuit', family: 'object' },
  owl: { theme: 'moonrise', family: 'bird' },
  cake: { theme: 'confetti', family: 'food' },
  camper: { theme: 'roadtrip', family: 'travel' },
  gamepad: { theme: 'pixel', family: 'object' },
  seahorse: { theme: 'kelp', family: 'ocean' },
  jukebox: { theme: 'vinyl', family: 'music' },
  planetarium: { theme: 'starlight', family: 'planet' },
  toucan: { theme: 'papaya', family: 'bird' },
  lighthouse: { theme: 'beacon', family: 'coast' },
  sundae: { theme: 'sherbet', family: 'food' },
  butterfly: { theme: 'memphis', family: 'wings' },
  balloon: { theme: 'sorbet', family: 'travel' },
  tulips: { theme: 'florist', family: 'garden' },
  fox: { theme: 'poppy', family: 'animal' },
  rocket: { theme: 'riso', family: 'travel' },
  whale: { theme: 'ocean', family: 'ocean' },
  dawn: { theme: 'solstice', family: 'planet' },
  citrus: { theme: 'zest', family: 'food' },
  cabin: { theme: 'alpenglow', family: 'mountains' },
  jupiter: { theme: 'cartoon', family: 'planet' },
  camera: { theme: 'press', family: 'object' },
  frog: { theme: 'pond', family: 'animal' },
  lotus: { theme: 'lagoon', family: 'garden' },
  train: { theme: 'express', family: 'travel' },
  beach: { theme: 'keylime', family: 'coast' },
  cat: { theme: 'saffron', family: 'animal' },
  earth: { theme: 'volt', family: 'planet' },
  mushrooms: { theme: 'toadstool', family: 'garden' },
  skyline: { theme: 'regatta', family: 'city' },
  fish: { theme: 'reef', family: 'ocean' },
  sneaker: { theme: 'neon', family: 'object' },
  volcano: { theme: 'lava', family: 'mountains' },
  icegiants: { theme: 'cyanotype', family: 'planet' },
  pup: { theme: 'bubblegum', family: 'animal' },
  sail: { theme: 'signal', family: 'coast' },
  mars: { theme: 'planetred', family: 'planet' },
  desert: { theme: 'mojave', family: 'mountains' },
  orbit: { theme: 'arcade', family: 'planet' },
  boombox: { theme: 'splash', family: 'object' },
  pika: { theme: 'wildflower', family: 'animal' },
  elk: { theme: 'aspen', family: 'herd' },
  hawk: { theme: 'thermal', family: 'bird' },
  bear: { theme: 'headwaters', family: 'animal' },
  bighorn: { theme: 'granite', family: 'herd' },
}

export const POSTER_STATES = Object.keys(SCENES)

// The first entry opens each layout, including when motion is reduced.
// Adding an illustration to the catalogue never puts it on the homepage.
export const POSTER_ROTATIONS = {
  portrait: [
    'camper', 'toucan', 'rocket', 'citrus', 'panda', 'sail', 'gamepad', 'orbit', 'headphones',
  ],
  landscape: [
    'sunflower', 'hawk', 'sneaker', 'fish', 'toucan', 'gamepad',
    'cat', 'orbit', 'octopus', 'rocket', 'citrus', 'headphones',
  ],
}
