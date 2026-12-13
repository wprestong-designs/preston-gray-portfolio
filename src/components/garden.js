import { cut, disc, ink, pose } from './poster-pieces.js'

// Place a small drawing, including its ink, in either stage. All control
// points end up in stage space so the live paint contours stay intact.
function drawing(cx, cy, scale = 1, degrees = 0) {
  const radians = degrees * Math.PI / 180
  const c = Math.cos(radians) * scale, s = Math.sin(radians) * scale
  const point = (x, y) => [cx + x * c - y * s, cy + x * s + y * c]
  const coords = segment => {
    const result = []
    for (let i = 0; i < segment.length; i += 2) result.push(...point(segment[i], segment[i + 1]))
    return result
  }
  const path = (...segments) => segments.map((segment, i) => {
    const op = i === 0 ? 'M' : { 2: 'L', 4: 'Q', 6: 'C' }[segment.length]
    return op + coords(segment).map(Math.round).join(' ')
  }).join('') + 'Z'
  // Overlapping subpaths must wind the same way under SVG’s nonzero fill rule.
  const dot = (x, y, r, sweep = 0) => {
    const [a, b] = point(x, y).map(Math.round)
    const d = Math.round(r * scale)
    return `M${a - d} ${b}a${d} ${d} 0 1 ${sweep} ${d * 2} 0a${d} ${d} 0 1 ${sweep} ${-d * 2} 0Z`
  }
  return { shape: (...segments) => cut(...segments.map(coords)), path, dot }
}

function bee(cx, cy, scale) {
  const { shape, path, dot } = drawing(cx, cy, scale, -16)
  // The antennae are part of the cut, so only the wings carry blue.
  return ink(shape(
    [-143, 12], [-152, -6, -165, -10], [-183, -6, -183, -34, -163, -28],
    [-158, -26, -156, -21, -157, -17], [-146, -13, -136, 4],
    [-125, -2, -112, -4], [-113, -25, -126, -36],
    [-148, -36, -134, -66, -119, -52], [-115, -48, -115, -43, -118, -39],
    [-100, -22, -101, -4], [-90, -4, -78, 0], [-94, -126, -4, -158, 4, -42],
    [50, -161, 167, -97, 68, -20], [99, -12, 124, 5, 133, 30],
    [166, 45], [130, 57], [81, 120, -36, 107, -80, 69], [-129, 88, -174, 52, -143, 12],
  ), path([-192, -73], [-88, -73], [-76, 2], [-30, -47, 56, -36, 132, 0],
    [175, 46], [108, 120], [-188, 115]),
  path([-55, -24], [-67, -67, -43, -88], [-56, -61, -40, -30])
    + path([27, -48], [44, -80, 85, -82], [57, -71, 46, -46])
    + path([-42, -23], [-67, 19, -60, 65, -29, 97], [-4, 102], [-31, 62, -37, 13, -11, -36], [-27, -32, -42, -23])
    + path([21, -39], [-5, 3, 4, 72, 37, 109], [61, 101], [33, 62, 25, 5, 50, -37], [36, -39, 21, -39])
    + dot(-112, 28, 10))
}

function petals(x, y, radius, phase) {
  const segments = []
  let highlights = ''
  for (let i = 0; i < 9; i++) {
    const angle = (i + phase) * 2 * Math.PI / 9
    const p = (distance, offset) => [
      x + radius * distance * Math.cos(angle + offset),
      y + radius * distance * Math.sin(angle + offset),
    ]
    const half = Math.PI / 9
    if (!i) segments.push(p(0.57, -half))
    segments.push([...p(1.15, -0.44), ...p(1.15, 0.44), ...p(0.57, half)])
    highlights += 'M' + p(0.55, -0.02) + 'Q' + p(0.8, -0.23) + ' ' + p(0.88, -0.03)
      + 'Q' + p(0.81, -0.14) + ' ' + p(0.55, -0.02) + 'Z'
  }
  return ink(cut(...segments), '', highlights)
}

function sunflower(x, y) {
  // Two offset rings of petals and a spiral of seeds.
  const { dot } = drawing(x, y)
  let seeds = ''
  for (let i = 0; i < 66; i++) {
    const r = 11.8 * Math.sqrt(i)
    const a = i * Math.PI * (3 - Math.sqrt(5))
    seeds += dot(r * Math.cos(a), r * Math.sin(a), i < 24 ? 5 : 7)
  }
  return {
    summit: petals(x, y, 300, -0.35),
    ourco: petals(x, y, 221, 0.15),
    pinnacle: ink(disc(x, y, 222), '', seeds),
  }
}

function tulip(cx, cy, scale, angle) {
  const { shape, path } = drawing(cx, cy, scale, angle)
  return ink(shape(
    [0, 164], [-165, 141, -143, -44, -151, -142],
    [-94, -114, -73, -94], [-33, -149, 0, -178], [47, -133, 73, -94],
    [98, -121, 151, -142], [143, -42, 165, 141, 0, 164],
  ), path([-142, -137], [-79, -107, -24, -58, 0, -12], [-38, -37, -69, -104, -142, -137])
    + path([141, -137], [42, -86, -23, 11, -11, 145], [1, 12, 42, -63, 141, -137]),
  path([-108, -40], [-105, 40, -82, 101, -25, 120], [-63, 90, -75, 15, -76, -10]))
}

function lotusPetal(x, y, scale, angle) {
  const { shape, path } = drawing(x, y, scale, angle)
  return ink(shape([0, 184], [-207, 45, -136, -66, 0, -204],
    [128, -80, 206, 52, 0, 184]),
  '',
  path([5, -135], [89, -33, 106, 6, 41, 107], [75, 15, 51, -24, 5, -135]))
}

// The open notch and curved outer rim are part of the pad itself.
function lilyPad(x, y, sx, sy) {
  return pose(x, y, sx, sy)([
    [376, 169], [6, 130], [24, 49, 232, 0, 500, 0],
    [782, 0, 1000, 63, 1000, 150], [1000, 233, 782, 300, 500, 300],
    [281, 300, 102, 255, 36, 195],
  ], '', 'M559,273Q844,250 928,167Q903,259 559,273Z')
}

function dragonfly(cx, cy, scale) {
  const { shape, path, dot } = drawing(cx, cy, scale, -18)
  return ink(shape([0, -64], [34, -67, 22, -28], [197, -152, 232, -14, 59, -10],
    [198, 45, 114, 123, 17, 20], [11, 149, -15, 149, -17, 20],
    [-114, 123, -198, 45, -59, -10], [-232, -14, -197, -152, -22, -28],
    [-34, -67, 0, -64]),
  dot(0, -46, 26) + path([-11, -30], [-18, 124], [18, 124], [11, -30]),
  dot(-10, -48, 5) + dot(10, -48, 5)
    + path([18, -13], [120, -84, 148, -47], [90, -55, 18, -13])
    + path([-18, -13], [-120, -84, -148, -47], [-90, -55, -18, -13])
    + path([-12, 35], [12, 35], [12, 40], [-12, 40])
    + path([-12, 62], [12, 62], [12, 67], [-12, 67]))
}

function mushroom(x, y, scale, angle) {
  const { shape, path, dot } = drawing(x, y, scale, angle)
  const stem = ink(shape([-61, -24], [60, -24], [57, 32, 76, 106, 113, 192],
    [162, 319, -169, 307, -115, 193], [-62, 96, -54, 38, -61, -24]),
  path([-141, -10], [142, -10], [88, 82], [-98, 32]),
  path([-37, 83], [-46, 146, -97, 213, -58, 240], [-79, 214, -19, 132, -37, 83])
    + path([-7, 134], [3, 217, -22, 243], [-13, 225, -27, 177, -7, 134]))
  const cap = ink(shape([-228, -17], [-187, -112, -119, -247, 5, -247],
    [134, -247, 212, -102, 238, -18], [271, 64, -266, 68, -228, -17]),
  path([-240, -5], [-144, -39, 153, -39, 247, -5], [197, 65, -195, 66, -240, -5]),
  dot(-121, -86, 31) + dot(-62, -190, 21) + dot(9, -117, 43) + dot(90, -179, 19)
    + dot(142, -85, 24) + dot(84, -60, 11) + dot(-59, -59, 12)
    + path([-184, -3], [-77, -29, 84, -29, 191, -3], [72, -16, -82, -13, -184, -3]))
  return [stem, cap]
}

function mushrooms(a, b, c) {
  const [fieldintel, bristol] = mushroom(...a)
  const [summit, ourco] = mushroom(...b)
  const [pinnacle, prosource] = mushroom(...c)
  return { fieldintel, bristol, summit, ourco, pinnacle, prosource }
}

// Cut citrus, divided by narrow white pith.
function slice(x, y, r, segments, phase) {
  const { dot } = drawing(x, y)
  let light = dot(0, 0, 0.085 * r)
  let dark = ''
  const p = (a, d) => [x + d * r * Math.cos(a), y + d * r * Math.sin(a)]
  for (let i = 0; i < segments; i++) {
    const a = (i + phase) * 2 * Math.PI / segments
    const b = a + Math.PI / segments
    light += 'M' + p(a + 0.024, 0.87) + 'L' + p(a - 0.024, 0.87)
      + 'L' + p(a - 0.4, 0.07) + 'L' + p(a + 0.4, 0.07) + 'Z'
    light += 'M' + p(b - 0.2, 0.72) + 'Q' + p(b, 0.88) + ' ' + p(b + 0.2, 0.72)
      + 'Q' + p(b, 0.79) + ' ' + p(b - 0.2, 0.72) + 'Z'
    if (i % 3) dark += 'M' + p(b, 0.23) + 'Q' + p(b - 0.22, 0.51) + ' ' + p(b, 0.53)
      + 'Q' + p(b + 0.22, 0.51) + ' ' + p(b, 0.23) + 'Z'
  }
  const ring = Math.round(r * 0.9)
  const inner = Math.round(ring - 0.05 * r)
  light += dot(0, 0, ring)
    + `M${x - inner} ${y}a${inner} ${inner} 0 1 1 ${2 * inner} 0a${inner} ${inner} 0 1 1 ${-2 * inner} 0Z`
  return ink(disc(x, y, 2 * r), dark, light)
}

// A single tapered midrib follows the arc of each leaf. The highlight
// follows its outer edge, leaving a clean margin inside the silhouette.
function leaf(x, y, sx, sy) {
  return pose(x, y, sx, sy)([
    [0, 0], [237, 11, 443, 125, 508, 357], [244, 415, 55, 296, 0, 0],
  ], 'M51,45Q218,217 467,341Q207,253 51,45Z',
  'M80,34Q232,49 331,163Q234,83 80,34Z')
}

export const GARDEN = {
  sunflower: {
    landscape: {
      fieldintel: leaf(22, 192, 1.145, 1.01),
      bristol: leaf(1178, 222, -1.145, .93),
      ...sunflower(600, 296),
      prosource: bee(1006, 117, .89),
    },
    portrait: {
      fieldintel: leaf(7, 692, .57, .89),
      bristol: pose(593, 692, -.57, .89)([
        [0, 0], [186, 11, 384, 100, 476, 259], [476, -50], [548, -50],
        [548, 357], [244, 415, 55, 296, 0, 0],
      ], 'M51,45Q218,217 467,341Q207,253 51,45Z',
      'M80,34Q232,49 331,163Q234,83 80,34Z'),
      ...sunflower(299, 496),
      prosource: bee(414, 130, .94),
    },
  },
  tulips: {
    landscape: {
      fieldintel: ink(cut([463, 341], [737, 341], [734, 389], [861, 497, 705, 590, 683, 590],
        [517, 590], [437, 544, 393, 449, 466, 389]),
        'M420 395H761V417H420Z M389 560H790V574H389Z',
        'M408 461Q451 411 494 461T580 461T666 461T752 461T838 461V493Q795 443 752 493T666 493T580 493T494 493T408 493Z'),
      // Two lateral stalks follow the tilt of the cups. The central
      // stalk continues behind the gold bloom and all three meet the rim.
      bristol: ink(cut([475, 341], [392, 332, 324, 308, 261, 259], [280, 233],
        [349, 289, 431, 306, 483, 308], [405, 256, 390, 163, 414, 78],
        [502, 141, 543, 227, 548, 315], [581, 329], [581, 227], [619, 227], [619, 341]),
        '', 'M431 131Q454 239 522 292Q473 233 431 131Z'),
      summit: ink(cut([725, 341], [808, 332, 876, 308, 939, 259], [920, 233],
        [851, 289, 769, 306, 717, 308], [795, 256, 810, 163, 786, 78],
        [698, 141, 657, 227, 652, 315], [619, 329], [619, 341]),
        '', 'M769 131Q746 239 678 292Q727 233 769 131Z'),
      ourco: tulip(205, 190, .89, -48),
      pinnacle: tulip(600, 143, .76, 0),
      prosource: tulip(995, 190, .89, 48),
    },
    portrait: {
      fieldintel: ink(cut([160, 639], [440, 639], [429, 695], [586, 824, 512, 981, 401, 1027],
        [199, 1027], [77, 974, 22, 808, 171, 695]),
        'M109 713H490V749H109Z M54 947H539V969H54Z',
        'M54 815Q94 744 135 815T217 815T299 815T381 815T463 815T545 815V861Q504 932 463 861T381 861T299 861T217 861T135 861T53 861Z'),
      bristol: ink(cut([201, 639], [145, 455], [178, 435], [231, 598],
        [184, 448, 249, 308], [277, 406, 269, 594], [282, 612],
        [282, 238], [318, 238], [318, 639]),
        '', 'M244 363Q217 476 254 571Q232 469 244 363Z'),
      summit: ink(cut([399, 639], [455, 455], [422, 435], [369, 598],
        [416, 448, 351, 308], [323, 406, 331, 594], [318, 612], [318, 639]),
        '', 'M356 363Q383 476 346 571Q368 469 356 363Z'),
      ourco: tulip(137, 377, .7, -17),
      pinnacle: tulip(300, 157, .81, 0),
      prosource: tulip(463, 377, .7, 17),
    },
  },
  lotus: {
    landscape: {
      fieldintel: ink(cut([-20, 429], [174, 385, 274, 456, 474, 424],
        [760, 379, 985, 455, 1220, 402], [1220, 620], [-20, 620]), '',
        'M-20 465Q37 453 174 482Q49 467 -20 487Z M-20 534Q54 508 253 573Q56 532 -20 553Z M818 577Q1015 507 1167 525Q1000 533 818 577Z M977 586Q1145 547 1220 565Q1102 564 977 586Z'),
      bristol: lilyPad(14, 304, .985, .87),
      summit: lotusPetal(494, 252, 1.14, 0),
      ourco: lotusPetal(324, 327, 1.23, -56),
      pinnacle: lotusPetal(660, 327, 1.23, 56),
      prosource: dragonfly(974, 139, 1.13),
    },
    portrait: {
      fieldintel: ink(cut([-20, 680], [199, 619, 407, 716, 620, 665], [620, 1060], [-20, 1060]), '',
        'M-20 951Q166 893 393 977Q136 919 -20 975Z M608 893Q515 873 364 912Q524 850 608 869Z M55 892Q163 864 313 910Q183 882 55 892Z M418 992Q569 967 620 927L620 948Q563 991 418 992Z'),
      bristol: lilyPad(10, 606, .58, .81),
      summit: lotusPetal(300, 448, 1.18, 0),
      ourco: lotusPetal(191, 567, 1.05, -36),
      pinnacle: lotusPetal(409, 567, 1.05, 36),
      prosource: dragonfly(336, 141, 1.25),
    },
  },
  mushrooms: {
    landscape: mushrooms([580, 285, 1.09, -6], [225, 359, 0.84, -21], [943, 338, 0.91, 18]),
    portrait: mushrooms([299, 285, 1.07, 4], [188, 600, 0.77, -18], [405, 811, 0.79, 24]),
  },
  citrus: {
    landscape: {
      fieldintel: leaf(24, 33, .84, .83),
      bristol: leaf(1136, 36, -1.12, .57),
      summit: ink(disc(445, 262, 504), '', 'M265 211Q279 90 452 61Q320 77 265 211Z'),
      ourco: slice(554, 357, 234, 10, 0.36),
      pinnacle: slice(898, 363, 224, 9, -0.23),
      prosource: slice(174, 445, 144, 7, 0.91),
    },
    portrait: {
      fieldintel: leaf(14, 8, .66, .72),
      bristol: leaf(586, 36, -.58, .63),
      summit: ink(disc(359, 373, 452), '', 'M428 211Q524 245 542 375Q543 236 428 211Z'),
      ourco: slice(221, 475, 209, 10, 0.36),
      pinnacle: slice(387, 813, 204, 9, -0.23),
      prosource: slice(144, 742, 142, 7, 0.91),
    },
  },
}
