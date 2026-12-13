import { cut, disc, ink } from './poster-pieces.js'

// Place a small drawing, including its ink, in either stage. All control
// points end up in stage space so the six live paint contours stay intact.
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
  return ink(shape(
    [-143, 18], [-164, -18, -137, -55, -102, -39], [-103, -137, -17, -153, -6, -47],
    [27, -170, 144, -101, 63, -28], [96, -22, 124, 5, 133, 30],
    [166, 45], [130, 57], [81, 120, -36, 107, -80, 69], [-129, 88, -169, 56, -143, 18],
  ), path([-143, 19], [-120, -3, -94, -12, -69, 2], [-27, -54, 68, -49, 128, 0],
    [171, 46], [108, 101], [-154, 104], [-159, 51, -143, 19])
    + path([-96, 6], [-132, -10, -117, -31], [-108, -7, -81, -3])
    + dot(-117, -29, 9, 1),
  path([-76, -11], [-93, -61, -61, -86], [-81, -55, -61, -16])
    + path([10, -47], [26, -80, 64, -82], [39, -73, 28, -47])
    + path([-42, -23], [-67, 19, -60, 65, -29, 97], [-4, 102], [-31, 62, -37, 13, -11, -36], [-27, -32, -42, -23])
    + path([21, -39], [-5, 3, 4, 72, 37, 109], [61, 101], [33, 62, 25, 5, 50, -37], [36, -39, 21, -39])
    + dot(-106, 28, 9))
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
  path([-74, 79], [-40, -14, 0, -144], [-24, 4, -74, 79]),
  path([5, -135], [89, -33, 106, 6, 41, 107], [75, 15, 51, -24, 5, -135]))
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

export const GARDEN = {
  sunflower: {
    landscape: {
      fieldintel: ink(cut([552, 516], [255, 645, 47, 464, 12, 76], [299, 88, 486, 225, 552, 516]),
        'M66 143Q160 320 492 504Q290 442 159 282Q104 214 66 143Z M159 276L152 407L135 248Z M226 347L290 485L202 321Z',
        'M69 109Q201 140 301 256Q184 160 69 109Z M192 288L239 201L208 298Z'),
      bristol: ink(cut([601, 515], [833, 381, 984, 258, 1193, 328], [1042, 596, 838, 633, 601, 515]),
        'M647 522Q948 495 1135 357Q950 465 647 522Z M969 447L1057 451L994 432Z',
        'M1077 336Q959 330 852 417Q966 349 1077 336Z M865 485L935 523L882 477Z'),
      ...sunflower(535, 300),
      prosource: bee(970, 162, 1.1),
    },
    portrait: {
      fieldintel: ink(cut([313, 1017], [101, 990, 15, 865, 7, 650], [231, 678, 304, 816, 313, 1017]),
        'M42 705Q184 826 285 985Q134 818 42 705Z M180 851L173 768L198 872Z',
        'M47 746Q117 923 236 971Q100 936 47 746Z'),
      bristol: ink(cut([279, 1023], [275, 627], [328, 630], [322, 850],
        [386, 736, 486, 732, 590, 704], [572, 975, 430, 983, 279, 1023]),
        'M316 993Q386 859 551 753Q382 838 316 993Z M418 852L511 848L435 837Z',
        'M544 819Q516 902 398 962Q525 918 544 819Z'),
      ...sunflower(299, 469),
      prosource: bee(401, 141, 1.09),
    },
  },
  tulips: {
    landscape: {
      fieldintel: ink(cut([463, 341], [737, 341], [734, 389], [861, 497, 705, 590, 683, 590],
        [517, 590], [437, 544, 393, 449, 466, 389]),
        'M420 395H761V417H420Z M389 560H790V574H389Z',
        'M408 461Q451 411 494 461T580 461T666 461T752 461T838 461V493Q795 443 752 493T666 493T580 493T494 493T408 493Z'),
      bristol: ink(cut([514, 380], [310, 227], [327, 201], [524, 338],
        [410, 166, 480, 54], [601, 174, 585, 379]),
        'M478 96Q495 246 562 334Q479 253 478 96Z'),
      summit: ink(cut([689, 382], [893, 236], [872, 206], [682, 340],
        [799, 174, 730, 58], [582, 215, 617, 379]),
        '', 'M736 112Q702 255 628 335Q717 252 736 112Z'),
      ourco: tulip(239, 228, 1.04, -40),
      pinnacle: tulip(600, 156, 0.84, 0),
      prosource: tulip(961, 228, 1.04, 40),
    },
    portrait: {
      fieldintel: ink(cut([160, 639], [440, 639], [429, 695], [586, 824, 512, 981, 401, 1027],
        [199, 1027], [77, 974, 22, 808, 171, 695]),
        'M109 713H490V749H109Z M54 947H539V969H54Z',
        'M54 815Q94 744 135 815T217 815T299 815T381 815T463 815T545 815V861Q504 932 463 861T381 861T299 861T217 861T135 861T53 861Z'),
      bristol: ink(cut([204, 661], [105, 390], [137, 362], [231, 602], [158, 359, 266, 147], [315, 412, 284, 660]),
        'M256 262Q225 481 267 606Q202 465 256 262Z'),
      summit: ink(cut([398, 660], [494, 390], [461, 364], [367, 603], [435, 346, 324, 147], [284, 401, 317, 660]),
        '', 'M339 267Q368 474 329 603Q401 466 339 267Z'),
      ourco: tulip(139, 359, 0.77, -16),
      pinnacle: tulip(300, 153, 0.81, 0),
      prosource: tulip(461, 359, 0.77, 16),
    },
  },
  lotus: {
    landscape: {
      fieldintel: ink(cut([-20, 421], [150, 337, 236, 501, 434, 442],
        [736, 352, 923, 442, 1220, 364], [1220, 620], [-20, 620]),
        'M-20 492Q70 445 254 518Q66 469 -20 514Z M858 544Q1053 441 1240 459Q1075 461 858 544Z',
        'M-20 538Q178 494 400 599Q155 520 -20 556Z M814 566Q1120 490 1244 500Q1126 469 814 566Z'),
      bristol: ink(cut([442, 483], [-27, 378], [248, 238, 984, 256, 1015, 419],
        [1046, 624, 222, 645, 15, 469]), 'M100 501Q405 618 812 542Q455 640 100 501Z',
        'M638 502L888 504L683 490Z M750 478L981 411L811 475Z'),
      summit: lotusPetal(494, 252, 1.14, 0),
      ourco: lotusPetal(324, 327, 1.23, -56),
      pinnacle: lotusPetal(660, 327, 1.23, 56),
      prosource: dragonfly(950, 162, 1.21),
    },
    portrait: {
      fieldintel: ink(cut([-20, 663], [199, 619, 407, 716, 620, 610], [620, 1060], [-20, 1060]),
        'M-20 950Q166 893 393 977Q136 919 -20 975Z M620 886Q515 852 361 901Q524 828 620 864Z',
        'M-22 904Q153 864 305 918Q136 882 -22 933Z M502 988Q569 984 620 932L620 904Q592 953 502 988Z'),
      bristol: ink(cut([251, 751], [7, 686], [76, 554, 538, 566, 583, 700],
        [649, 869, 66, 925, 8, 768]), 'M74 798Q248 887 492 793Q277 921 74 798Z',
        'M352 759L525 742L379 739Z M424 704L531 661L467 700Z'),
      summit: lotusPetal(300, 448, 1.18, 0),
      ourco: lotusPetal(191, 567, 1.05, -36),
      pinnacle: lotusPetal(409, 567, 1.05, 36),
      prosource: dragonfly(326, 186, 1.43),
    },
  },
  mushrooms: {
    landscape: mushrooms([580, 285, 1.09, -6], [225, 359, 0.84, -21], [943, 338, 0.91, 18]),
    portrait: mushrooms([299, 285, 1.07, 4], [188, 600, 0.77, -18], [405, 811, 0.79, 24]),
  },
  citrus: {
    landscape: {
      fieldintel: ink(cut([455, 345], [214, 352, 85, 230, 26, 28], [265, -8, 432, 140, 455, 345]),
        'M73 55Q287 126 397 300Q251 126 73 55Z', 'M253 141L180 34L278 166Z M170 103L145 190L190 106Z'),
      bristol: ink(cut([547, 153], [715, -4, 938, -7, 1133, 48], [1053, 243, 732, 282, 547, 153]),
        'M672 143Q882 136 1082 78Q890 158 672 143Z M973 110L1043 137L944 121Z'),
      summit: ink(disc(445, 262, 504), '', 'M265 211Q279 90 452 61Q320 77 265 211Z'),
      ourco: slice(554, 357, 234, 10, 0.36),
      pinnacle: slice(898, 363, 224, 9, -0.23),
      prosource: slice(174, 445, 144, 7, 0.91),
    },
    portrait: {
      fieldintel: ink(cut([314, 284], [116, 263, 33, 179, 12, 12], [273, 8, 339, 116, 314, 284]),
        'M39 33Q193 76 267 206Q169 98 39 33Z', 'M154 95L108 39L178 106Z M129 91L103 143L147 102Z'),
      bristol: ink(cut([253, 284], [319, 123, 447, 53, 588, 53], [557, 235, 447, 302, 253, 284]),
        'M332 241Q412 152 555 86Q467 158 332 241Z M491 127L468 140L485 87Z'),
      summit: ink(disc(359, 373, 452), '', 'M428 211Q524 245 542 375Q543 236 428 211Z'),
      ourco: slice(221, 475, 209, 10, 0.36),
      pinnacle: slice(387, 813, 204, 9, -0.23),
      prosource: slice(144, 742, 142, 7, 0.91),
    },
  },
}
