import { cut, disc, ink } from './poster-pieces.js'

function repeat(count, draw) {
  return Array.from({ length: count }, (_, i) => draw(i)).join('')
}

function spot(x, y, r) {
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0Z`
}

// The sticks and the suspended noodles share a contour. In portrait
// the chopsticks move higher and the noodles make a second bend.
function noodles(tall) {
  const x = tall ? 186 : 452
  const end = tall ? 578 : 1172
  const bottom = tall ? 767 : 395
  const strands = tall ? 'c-76 138 76 138 0 276c-76 138 0 138 0 276' : 'c-76 75 0 75 0 150'
  const ribbon = [x+196, 120]
  const fold = tall ? [[x+120,258,x+272,258,x+196,396],[x+120,534,x+196,534,x+196,672]] :
    [[x+120,195,x+196,195,x+196,270]]
  const edge = fold.at(-1)[5]
  return ink(cut([x-80, 99], [end, 14], [end, 45], [x+196, 88],
    [x+196, 98], [end, 68], [end, 99], ribbon, ...fold, [x+196,bottom], [x,bottom],
    [x,edge], ...(tall ? [[x,534,x-76,534,x,396],[x+76,258,x-76,258,x,120]] :
      [[x,195,x-76,195,x,120]]), [x-80, 135], [x-80,121], [x,109], [x,99], [x-80,113]),
  `M0 0H1200V116L${x+196} 120L${x} 120L0 172Z`,
  repeat(4, i => `M${x+26+46*i} 120${strands}V${bottom}h12V${edge}${tall ? 'c0 -138 -76 -138 0 -276c76 -138 -76 -138 0 -276' : 'c0 -75 -76 -75 0 -150'}Z`) +
    repeat(2, i => `M${end-96+i*24} 8h10l12 98h-10Z`))
}

function swirl(x, y, r) {
  const points = Array.from({ length: 32 }, (_, i) => {
    const a = i * Math.PI / 16
    const radius = i % 2 ? r * 0.9 : r
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)]
  })
  const spiral = (i, width) => {
    const a = i * Math.PI / 40
    const d = (0.04 + i * 0.004 + width) * r
    return `${x + Math.cos(a) * d} ${y + Math.sin(a) * d}`
  }
  return ink(cut(...points), '', 'M' + repeat(165, i => spiral(i, 0.14) + 'L') +
    repeat(165, i => spiral(164-i, 0) + (i === 164 ? 'Z' : 'L')))
}

function egg(x, y, r) {
  // White ring with the yolk off centre.
  const d = r * 0.51
  const yolk = `M${x-d} ${y+12}a${d} ${d} 0 1 1 ${2*d} 0a${d} ${d} 0 1 1 ${-2*d} 0Z`
  return ink(disc(x, y, r * 2), '', spot(x, y, r - 10) + yolk + spot(x-17, y-8, 10))
}

// Staggered rows of traditional wave crests around the porcelain.
function bowl(tall) {
  const x = tall ? 300 : 600
  const y = tall ? 680 : 328
  const w = tall ? 286 : 495
  const foot = tall ? 964 : 541
  const base = tall ? 1001 : 578
  const r = tall ? 74 : 78
  const rows = tall ? 4 : 3
  const spacing = tall ? 53 : 51
  const waves = repeat(rows, j => repeat(tall ? 6 : 9, i => {
    const cx = x + (i * 2 - (tall ? 5 : 8) + j % 2) * r
    const cy = y + 112 + spacing*j
    return repeat(3, k => {
      const d = r - k*20 - 7
      // End each arc inside the following crest, or just above the foot.
      const next = Math.sqrt(Math.max(0, (r-11)**2 - (r-d)**2)) - spacing
      const trim = Math.max(0, j < rows - 1 ? next : cy - foot + 6)
      const outer = Math.sqrt(d*d - trim*trim)
      const inner = Math.sqrt((d-9)**2 - trim*trim)
      return `M${cx-outer} ${cy-trim}a${d} ${d} 0 0 1 ${2*outer} 0h${inner-outer}a${d-9} ${d-9} 0 0 0 ${-2*inner} 0Z`
    })
  }))
  return ink(cut([x-w,y], [x+w,y], [x+w-10,foot-86,x+162,foot,x+115,foot],
    [x+115,base], [x-115,base], [x-115,foot], [x-162,foot,x-w+10,foot-86,x-w,y]),
  `M0 ${y}h1200v18H0Z M0 ${foot}H1200v15H0Z`, waves)
}

function ramen(tall) {
  return {
    fieldintel: tall ?
      ink(cut([94,723], [15,311], [184,262], [217,366], [269,337], [300,722]),
        'M170 244L241 714H205Z', 'M39 338L56 332L92 548Z M72 328L83 325L99 445Z') :
      ink(cut([189,380], [65,150], [243,62], [296,173], [387,139], [450,380]),
        'M243 62L408 377H370Z', 'M108 178L121 169L199 336Z M144 157L153 152L179 225Z'),
    bristol: noodles(tall),
    summit: tall ?
      ink(cut([298,743], [320,572,255,498,302,427], [247,311,347,268,398,321],
        [443,206,584,305,539,397], [616,402,594,533,527,534], [444,560,439,698,421,723]),
      'M394 723Q361 466 459 320Q411 449 422 703Z M386 495L335 372Q390 441 399 477Z',
      'M439 529Q444 462 545 423Q474 470 439 529Z') :
      ink(cut([746,384], [813,285,803,174,886,161], [931,68,1031,109,1030,169],
        [1137,125,1183,256,1096,284], [1105,365,1032,373,948,385]),
      'M821 374Q890 223 1072 204Q945 250 895 378Z M930 250L965 145L957 235Z',
      'M948 297Q975 265 1066 274Q990 286 948 297Z'),
    ourco: tall ? egg(425, 608, 132) : egg(766, 260, 134),
    pinnacle: tall ? swirl(161, 593, 128) : swirl(376, 246, 133),
    prosource: bowl(tall),
  }
}

// A flame and its striped candle travel as a single piece.
function candle(x, y, base) {
  const h = y + 90
  return ink(cut([x+13,y], [x+16,y+30,x+61,y+42,x+41,y+72],
    [x+34,y+84,x+26,y+88,x+9,y+88], [x+9,h+13], [x+58,h+13], [x+58,base],
    [x-58,base], [x-58,h+13], [x-9,h+13], [x-9,y+88], [x-63,y+77,x-61,y+31,x+13,y]),
  `M${x-9} ${h-23}h18v36h-18Z`, `M${x-23} ${y+70}q-17 -24 21 -52q-13 32 -6 52Z` +
    repeat(Math.ceil((base-h)/64), i => `M${x-60} ${h+62+i*64}l120 -50v23l-120 50Z`))
}

function tier(x, y, w, h, count, sprinkles) {
  const step = w/count
  const icing = repeat(count, () => `q${step*0.5} ${step*0.75} ${step} 0`)
  const detail = repeat(count, i => {
    const cx = x + (i+0.5)*step
    return sprinkles ? `M${cx-19} ${y+63}l26 -19l9 12l-26 19Z` + spot(cx-23, y+29, 6) :
      `M${cx} ${y+21}q5 27 26 32q-21 5 -26 32q-5 -27 -26 -32q21 -5 26 -32Z`
  })
  return ink(cut([x,y+h], [x,y+34], [x,y,x+34,y], [x+w-34,y], [x+w,y,x+w,y+34], [x+w,y+h]),
    detail,
    `M${x} ${y+64}${icing}v13${repeat(count, () => `q${-step*0.5} ${step*0.75} ${-step} 0`)}Z` +
      (h > 170 ? `M${x} ${y+h-59}h${w}v16h${-w}Z` : ''))
}

function cake(tall) {
  const x = tall ? 300 : 600
  const gap = tall ? 145 : 204
  const base = tall ? 375 : 239
  return {
    fieldintel: candle(x-gap, tall ? 54 : 19, base+15),
    bristol: candle(x, 6, base+15),
    summit: candle(x+gap, tall ? 54 : 19, base+15),
    ourco: tall ? tier(63,base,474,230,5,false) : tier(296,base,608,120,6,false),
    pinnacle: tall ? tier(39,600,522,217,6,true) : tier(158,356,884,125,9,true),
    prosource: tall ?
      ink(cut([10,797], [590,797], [571,871,371,868], [371,935], [446,945,470,986,470,1018],
        [130,1018], [130,986,154,945,229,935], [229,868], [29,871,10,797]),
      'M229 868H371V891H229Z', 'M179 987H421V998H179Z M58 819H540Q446 850 58 819Z') :
      ink(cut([34,471], [1166,471], [1153,516,940,516], [692,516], [692,546],
        [765,546,803,565,803,590], [397,590], [397,565,435,546,508,546], [508,516], [260,516], [47,516,34,471]),
      'M508 516H692V531H508Z', 'M87 485H1113L978 497H222Z M452 566H748V574H452Z'),
  }
}

export const FOOD = {
  ramen: { landscape: ramen(false), portrait: ramen(true) },
  cake: { landscape: cake(false), portrait: cake(true) },
}
