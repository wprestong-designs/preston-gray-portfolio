import { cut, disc, ink, plate } from './poster-pieces.js'

function panel(x, y, w, h, r) {
  return plate(x, y, w, h, 0, Array(4).fill(r + 'px').join(' '))
}

function spot(x, y, r) {
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`
}

function circleLine(x, y, r, weight) {
  const t = r - weight
  return spot(x, y, r) + `M${x-t} ${y}a${t} ${t} 0 1 1 ${2*t} 0a${t} ${t} 0 1 1 ${-2*t} 0Z`
}

function repeat(n, draw) {
  return Array.from({ length: n }, (_, i) => draw(i)).join('')
}

function cushion(x, y) {
  return ink(panel(x, y, 136, 314, 58), '',
    `M${x-42} ${y-87}q0 -43 39 -49q-24 18 -24 48v171q0 28 24 49q-39 -8 -39 -49Z`)
}

function eighthNote(x, y) {
  return ink(cut([x+118, y-145], [x+118, y-320], [x+168, y-320],
    [x+178, y-235, x+309, y-247, x+241, y-117], [x+244, y-182, x+168, y-195],
    [x+168, y-90], [x+168, y+9, x+17, y+30, x-7, y-47],
    [x-39, y-136, x+59, y-171, x+118, y-145]),
  '', `M${x+11} ${y-66}q-3 -49 66 -58q-44 19 -47 58Z`)
}

const headphones = {
  landscape: {
    fieldintel: ink(cut([124, 383], [124, -106, 1076, -106, 1076, 383], [940, 383],
      [940, 85, 260, 85, 260, 383]), '',
    'M196 223Q293 34 579 46Q289 61 196 223Z M804 100Q909 129 980 220Q883 129 804 100Z'),
    bristol: ink(cut([294, 293], [2, 293, 2, 549, 294, 549]),
      'M193 292H209V558H193Z M233 292H242V558H233Z', 'M119 418Q122 363 169 343L139 418Z'),
    summit: ink(cut([906, 293], [1198, 293, 1198, 549, 906, 549]),
      'M991 292H1007V558H991Z M958 292H967V558H958Z', 'M1031 343Q1078 363 1081 418H1061Z'),
    ourco: cushion(350, 421),
    pinnacle: cushion(850, 421),
    prosource: eighthNote(472, 548),
  },
  portrait: {
    fieldintel: ink(cut([18, 476], [18, 324], [18, -62, 582, -62, 582, 324],
      [582, 476], [447, 476], [447, 323], [447, 124, 153, 124, 153, 323], [153, 476]),
    '', 'M53 284Q79 55 309 61Q114 80 53 284Z M341 64Q504 87 542 249Q477 104 341 64Z'),
    bristol: ink(cut([163, 371], [-40, 371, -40, 635, 163, 635]),
      'M82 367H98V640H82Z M118 367H126V640H118Z', 'M32 488Q35 442 65 425L45 488Z'),
    summit: ink(cut([437, 371], [640, 371, 640, 635, 437, 635]),
      'M502 367H518V640H502Z M474 367H482V640H474Z', 'M535 425Q565 442 568 488H555Z'),
    ourco: cushion(217, 503),
    pinnacle: cushion(383, 503),
    prosource: eighthNote(173, 1005),
  },
}

function dPad(x, y) {
  return ink(disc(x, y, 208),
    `M${x-29} ${y-84}h58v55h55v58h-55v55h-58v-55h-55v-58h55Z`,
    spot(x, y, 13) + `M${x-13} ${y-50}l13 -19l13 19Z M${x-13} ${y+50}l13 19l13 -19Z
    M${x-50} ${y-13}l-19 13l19 13Z M${x+50} ${y-13}l19 13l-19 13Z`)
}

function buttons(x, y) {
  return ink(disc(x, y, 208),
    spot(x-48, y, 35) + spot(x+48, y, 35) + spot(x, y-48, 30) + spot(x, y+48, 30),
    spot(x-48, y, 12) + circleLine(x+48, y, 19, 8) +
    `M${x-13} ${y-38}l13 -24l13 24Z M${x-11} ${y+37}h22v22h-22Z`)
}

function alien(x, y) {
  return ink(panel(x, y, 206, 172, 30),
    `M${x-42} ${y-70}h14v14h-14Z M${x+28} ${y-70}h14v14h-14Z
    M${x-28} ${y-56}h14v14h28v-14h14v14h28v14h14v14h14v56h-14v-28h-14v28h-14v-14h-84v14h-14v-28h-14v28h-14v-56h14v-14h14v-14h28Z
    M${x-42} ${y+42}h28v14h-28Z M${x+14} ${y+42}h28v14h-28Z`,
    `M${x-42} ${y-14}h14v14h-14Z M${x+28} ${y-14}h14v14h-14Z`)
}

// A split handgrip controller unfolds into a pocket arcade on tall screens.
const gamepad = {
  landscape: {
    fieldintel: ink(cut([128, 220], [149, 74, 234, 38, 336, 38], [864, 38],
      [966, 38, 1051, 74, 1072, 220], [1082, 410], [118, 410]),
    'M449 103H751V352H449Z M273 34H397V70H273Z M803 34H927V70H803Z',
    'M449 81H751V90H449Z M516 369H581V387H516Z M619 369H684V387H619Z'),
    bristol: ink(cut([143, 189], [49, 433], [3, 565, 183, 636, 286, 500],
      [399, 326], [470, 127, 238, 27, 143, 189]),
    'M99 311L327 476L321 490L93 325Z M86 339L313 505L298 541L68 373Z'),
    summit: ink(cut([1057, 189], [1151, 433], [1197, 565, 1017, 636, 914, 500],
      [801, 326], [730, 127, 962, 27, 1057, 189]),
    'M1101 311L873 476L879 490L1107 325Z M1114 339L887 505L902 541L1132 373Z'),
    ourco: dPad(278, 236),
    pinnacle: buttons(922, 236),
    prosource: alien(600, 228),
  },
  portrait: {
    fieldintel: ink(panel(300, 508, 550, 952, 82),
      'M61 126H539V536H61Z M199 856H266V879H199Z M334 856H401V879H334Z',
      'M95 79H190V94H95Z M62 564H538V574H62Z M98 168H207V179H98Z M98 190H152V201H98Z' +
      spot(445, 86, 10) + spot(482, 86, 10) + spot(143, 315, 8) + spot(445, 220, 9) +
      repeat(10, i => `M${105+i*40} 454h30v26h-30Z`)),
    bristol: ink(cut([25, 653], [254, 653], [254, 767], [198, 821, 158, 1004],
      [44, 1032, 25, 931, 25, 884]), 'M0 823H199V839H0Z M0 855H199V887H0Z'),
    summit: ink(cut([575, 653], [346, 653], [346, 767], [402, 821, 442, 1004],
      [556, 1032, 575, 931, 575, 884]), 'M401 823H600V839H401Z M401 855H600V887H401Z'),
    ourco: dPad(167, 708),
    pinnacle: buttons(433, 708),
    prosource: alien(300, 307),
  },
}

function skateWheel(x, y) {
  return ink(disc(x, y, 198), circleLine(x, y, 87, 16) + spot(x, y, 40),
    circleLine(x, y, 60, 7) + spot(x, y, 15))
}

function starPatch(x, y) {
  return ink(disc(x, y, 188), circleLine(x, y, 84, 8),
    `M${x} ${y-67}l17 47h53l-42 31l16 51l-44 -31l-44 31l16 -51l-42 -31h53Z`)
}

const rollerskate = {
  landscape: {
    fieldintel: ink(cut([184, 26], [566, 26], [581, 151, 650, 178, 801, 189],
      [955, 193, 1043, 210, 1043, 314], [156, 346], [136, 218, 212, 170, 184, 26]),
    'M153 7H581V57H153Z M476 99L625 62L633 83L485 119Z M516 151L661 106L673 126L526 174Z M564 201L706 141L722 161L580 222Z M639 238L771 153L790 171L655 259Z',
    'M130 217L285 265L501 215L438 271L286 301L130 260Z M869 218Q991 219 998 290Q962 242 869 242Z'),
    bristol: ink(cut([149, 301], [1053, 301], [1045, 393, 959, 426, 832, 426], [149, 426]),
      'M140 365H1055V379H140Z', 'M140 323H1055V344H140Z'),
    summit: ink(cut([944, 385], [1050, 351], [1124, 475], [973, 553], [907, 428]),
      'M916 509L1113 409L1121 423L924 523Z'),
    ourco: skateWheel(297, 485),
    pinnacle: skateWheel(772, 485),
    prosource: starPatch(340, 165),
  },
  portrait: {
    fieldintel: ink(cut([63, 44], [396, 44], [343, 464, 361, 514, 481, 559],
      [562, 585, 579, 621, 579, 695], [38, 717], [10, 551, 113, 477, 63, 44]),
    'M50 39H400V113H50Z' + repeat(5, i => `M232 ${345 + i*43}l175 -35v21l-175 35Z`) +
      'M308 563L433 503L445 519L319 583Z M343 603L470 537L481 557L355 623Z',
    'M57 129H399V148H57Z M16 497L155 577L288 536L153 616L16 548Z M418 585Q517 588 546 658Q482 607 418 611Z'),
    bristol: ink(cut([26, 681], [587, 681], [587, 795, 472, 816, 369, 816], [26, 816]),
      'M20 756H600V769H20Z', 'M20 706H600V731H20Z'),
    summit: ink(cut([424, 775], [542, 748], [588, 924], [432, 969], [390, 825]),
      'M414 920L594 871L594 886L414 935Z'),
    ourco: skateWheel(121, 908),
    pinnacle: skateWheel(318, 908),
    prosource: starPatch(210, 258),
  },
}

function goggle(x, y) {
  return ink(disc(x, y, 205), spot(x, y, 72),
    spot(x-23, y-24, 22) + spot(x+23, y+23, 10))
}

function dial(x, y) {
  return ink(disc(x, y, 190), circleLine(x, y, 79, 14),
    `M${x-7} ${y-48}h14v41h41v14h-41v41h-14v-41h-41v-14h41Z`)
}

function grille(x, y) {
  return ink(panel(x, y, 335, 135, 59),
    repeat(8, i => `M${x-134+36*i} ${y-40}h16v80h-16Z`))
}

const robot = {
  landscape: {
    fieldintel: ink(cut([236, 434], [236, 223], [236, 125, 333, 125], [569, 125], [569, 87],
      [520, -5, 680, -5, 631, 87], [631, 125], [867, 125], [964, 125, 964, 223],
      [964, 434], [964, 572, 816, 572], [384, 572], [236, 572, 236, 434]),
    'M473 104H727V146H473Z M420 154H780V166H420Z' + spot(600, 53, 21),
    'M266 249Q266 164 367 155Q295 176 287 249Z M916 430H932Q932 500 871 523Q912 488 916 430Z'),
    bristol: dial(172, 343),
    summit: dial(1028, 343),
    ourco: goggle(442, 290),
    pinnacle: goggle(758, 290),
    prosource: grille(600, 468),
  },
  portrait: {
    fieldintel: ink(cut([26, 218], [26, 141, 103, 141], [269, 141], [269, 98],
      [210, 0, 390, 0, 331, 98], [331, 141], [497, 141], [574, 141, 574, 218],
      [574, 458], [574, 585, 440, 585], [405, 585], [405, 638], [483, 638],
      [483, 905], [454, 905], [454, 957], [514, 957, 514, 1013], [312, 1013], [312, 905],
      [288, 905], [288, 1013], [86, 1013], [86, 957, 146, 957], [146, 905], [117, 905],
      [117, 638], [195, 638], [195, 585], [160, 585], [26, 585, 26, 458]),
    'M161 585H439V622H161Z M132 905H467V931H132Z M219 673H381V820H219Z' + spot(300, 62, 20),
    'M49 253Q49 165 139 165Q69 185 66 253Z M234 793L259 747L288 762L311 690L326 751L341 731L368 781L342 759L321 788L308 748L291 790L265 771Z' +
    repeat(5, i => spot(228 + 36*i, 861, 10))),
    bristol: dial(108, 737),
    summit: dial(492, 737),
    ourco: goggle(170, 294),
    pinnacle: goggle(430, 294),
    prosource: grille(300, 480),
  },
}

// The fretboard stays perpendicular to the strings in each orientation.
const guitar = {
  landscape: {
    fieldintel: ink(cut([206, 23], [310, 23, 306, 121, 426, 89], [523, 55, 595, 113, 595, 191],
      [595, 440], [595, 526, 548, 582, 415, 540], [287, 468, 305, 577, 206, 577],
      [-51, 577, -51, 23, 206, 23]),
    'M130 205H164V395H130Z' + repeat(6, i => `M164 ${257+i*16}h137v6H164Z`),
    'M62 293Q44 99 210 57Q93 117 87 293Z'),
    bristol: ink(cut([244, 407], [369, 501, 390, 288, 527, 305],
      [595, 320, 598, 489, 543, 520], [481, 552, 413, 483, 360, 483], [299, 470, 281, 537, 244, 407]),
    spot(468, 457, 12) + spot(529, 427, 12)),
    summit: ink(plate(710, 300, 480, 147),
      repeat(8, i => `M${505+i*54} 225h8v150h-8Z`),
      repeat(6, i => `M466 ${257+i*16}h491v6H466Z`)),
    ourco: ink(cut([903, 227], [1065, 164], [1171, 164], [1171, 436], [1065, 436], [903, 373]),
      repeat(3, i => spot(979+i*70, 253, 21) + spot(979+i*70, 347, 21)),
      repeat(3, i => spot(979+i*70, 253, 8) + spot(979+i*70, 347, 8))),
    pinnacle: ink(disc(364, 300, 215), spot(364, 300, 89),
      repeat(6, i => `M281 ${257+i*16}h166v6H281Z`)),
    prosource: ink(cut([702, 29], [948, 29], [866, 113], [918, 113],
      [790, 194], [618, 194], [724, 121], [619, 121]), '', 'M668 107L712 60H794Z'),
  },
  portrait: {
    fieldintel: ink(cut([22, 841], [22, 747, 114, 735, 73, 629], [44, 549, 114, 478, 198, 478],
      [402, 478], [486, 478, 556, 549, 527, 629], [486, 735, 578, 747, 578, 841],
      [578, 1082, 22, 1082, 22, 841]),
    'M205 871H395V906H205Z' + repeat(6, i => `M${257+i*16} 705h6v167h-6Z`),
    'M62 825Q77 930 211 967Q58 939 62 825Z'),
    bristol: ink(cut([393, 946], [434, 782, 311, 630, 376, 540],
      [425, 484, 532, 542, 492, 659], [460, 756, 560, 737, 554, 861], [549, 907, 511, 936, 393, 946]),
    spot(485, 872, 12) + spot(454, 815, 12)),
    summit: ink(plate(300, 363, 147, 386),
      repeat(6, i => `M225 ${211+i*54}h150v8H225Z`),
      repeat(6, i => `M${257+i*16} 175h6v386h-6Z`)),
    ourco: ink(cut([227, 223], [164, 85], [164, 21], [436, 21], [436, 85], [373, 223]),
      repeat(3, i => spot(253, 57+i*60, 20) + spot(347, 57+i*60, 20)),
      repeat(3, i => spot(253, 57+i*60, 8) + spot(347, 57+i*60, 8))),
    pinnacle: ink(disc(300, 652, 231), spot(300, 652, 89),
      repeat(6, i => `M${257+i*16} 569h6v166h-6Z`)),
    prosource: ink(cut([19, 215], [199, 215], [146, 305], [201, 305],
      [45, 465], [79, 354], [19, 354]), '', 'M37 234H110L37 286Z'),
  },
}

function vinyl(x, y, radius) {
  return ink(disc(x, y, radius*2),
    circleLine(x, y, radius-18, 10) + circleLine(x, y, radius-40, 5) + spot(x, y, 0.45*radius),
    spot(x, y, 10) + circleLine(x, y, radius*0.53, 6) +
    `M${x-35} ${y-0.58*radius}l-12 -32l-39 17Z M${x+35} ${y+0.58*radius}l12 32l39 -17Z`)
}

function selector(x, y) {
  return ink(panel(x, y, 420, 126, 21),
    `M${x-191} ${y-43}h382v86h-382Z`,
    repeat(10, i => `M${x-177+i*36} ${y-29}h28v58h-28Z`))
}

function base(x, y) {
  return ink(panel(x, y, 582, 136, 14), '',
    repeat(14, i => `M${x-252+i*38} ${y-45}h10v90h-10Z`))
}

const jukebox = {
  landscape: {
    fieldintel: vinyl(285, 317, 247),
    bristol: vinyl(915, 317, 247),
    summit: base(600, 506),
    ourco: ink(cut([317, 440], [317, 281], [317, -64, 883, -64, 883, 281], [883, 440]),
      'M389 440V300C389 -5 811 -5 811 300V440Z',
      'M338 415V288C338 -34 862 -34 862 288V415H849V288C849 -15 351 -15 351 288V415Z'),
    pinnacle: vinyl(600, 221, 136),
    prosource: selector(600, 355),
  },
  portrait: {
    fieldintel: vinyl(170, 851, 157),
    bristol: vinyl(430, 851, 157),
    summit: base(300, 738),
    ourco: ink(cut([20, 670], [20, 330], [20, -57, 580, -57, 580, 330], [580, 670]),
      'M88 670V333C88 44 512 44 512 333V670Z',
      'M42 646V330C42 -18 558 -18 558 330V646H545V330C545 0 55 0 55 330V646Z' +
      repeat(5, i => `M117 ${555+i*21}h366v10h-366Z`)),
    pinnacle: vinyl(300, 298, 176),
    prosource: selector(300, 465),
  },
}

export const PLAYTHINGS = { headphones, gamepad, rollerskate, robot, guitar, jukebox }
