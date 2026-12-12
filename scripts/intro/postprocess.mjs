#!/usr/bin/env node
/*
 * Post-process Blender's FFmpeg output for the web, in place:
 *
 *   node scripts/intro/postprocess.mjs <file.mp4|file.webm> [...]
 *
 * 1. sRGB transfer tag. Blender tags its video BT.709 transfer (1). Chrome
 *    paints a BT.709-transfer <video> through a transfer conversion, so the
 *    painted fills come out up to ~11/255 lighter than the DOM (measured:
 *    #7B2CBF -> rgb(134,49,199)) even though a canvas readback is exact.
 *    Re-tagging transfer = 13 (IEC 61966-2-1, sRGB) makes the painted video
 *    match the tokens within ±1. Patched where Chrome reads it:
 *      MP4  : the avcC SPS VUI transfer_characteristics (the decoder uses the
 *             bitstream) AND the 'colr' nclx box (kept consistent).
 *      WebM : the Matroska Colour/TransferCharacteristics element (VP9 carries
 *             no transfer in its bitstream). AV1 is NOT handled (the tag lives
 *             in its sequence header OBU) — keep WebM on VP9.
 * 2. MP4 faststart: move moov ahead of mdat (Blender has no movflags option),
 *    patching every stco/co64 chunk offset by the moov size.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const SRGB = 13

/* ---------------- ISO BMFF helpers ---------------- */
function boxes(b, start, end) {
  const out = []
  let i = start
  while (i + 8 <= end) {
    let size = b.readUInt32BE(i)
    const type = b.toString('latin1', i + 4, i + 8)
    let header = 8
    if (size === 1) {
      size = Number(b.readBigUInt64BE(i + 8))
      header = 16
    } else if (size === 0) size = end - i
    out.push({ type, start: i, size, header })
    i += size
  }
  return out
}

/* ---------------- H.264 SPS: locate VUI transfer_characteristics ---------------- */
function unescapeRbsp(b) {
  const out = []
  let z = 0
  for (const x of b) {
    if (z >= 2 && x === 3) {
      z = 0
      continue
    }
    out.push(x)
    z = x === 0 ? z + 1 : 0
  }
  return Uint8Array.from(out)
}
function escapeRbsp(b) {
  const out = []
  let z = 0
  for (const x of b) {
    if (z >= 2 && x <= 3) {
      out.push(3)
      z = 0
    }
    out.push(x)
    z = x === 0 ? z + 1 : 0
  }
  return Uint8Array.from(out)
}
class Bits {
  constructor(b) {
    this.b = b
    this.p = 0
  }
  u(n) {
    let v = 0
    for (let k = 0; k < n; k++) {
      v = (v << 1) | ((this.b[this.p >> 3] >> (7 - (this.p & 7))) & 1)
      this.p++
    }
    return v
  }
  ue() {
    let z = 0
    while (this.u(1) === 0) z++
    return (1 << z) - 1 + this.u(z)
  }
  se() {
    const k = this.ue()
    return k & 1 ? (k + 1) / 2 : -(k / 2)
  }
}
const HIGH_PROFILES = new Set([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135])
/** bit position of transfer_characteristics in an SPS RBSP (incl. NAL header byte) */
function spsTransferBit(rbsp) {
  const r = new Bits(rbsp)
  r.u(8)
  const profile = r.u(8)
  r.u(16)
  r.ue()
  if (HIGH_PROFILES.has(profile)) {
    if (r.ue() === 3) r.u(1)
    r.ue()
    r.ue()
    r.u(1)
    if (r.u(1)) throw new Error('SPS scaling matrix present: not handled')
  }
  r.ue()
  const poc = r.ue()
  if (poc === 0) r.ue()
  else if (poc === 1) {
    r.u(1)
    r.se()
    r.se()
    for (let n = r.ue(); n > 0; n--) r.se()
  }
  r.ue()
  r.u(1)
  r.ue()
  r.ue()
  if (!r.u(1)) r.u(1)
  r.u(1)
  if (r.u(1)) for (let k = 0; k < 4; k++) r.ue()
  if (!r.u(1)) throw new Error('SPS has no VUI')
  if (r.u(1) && r.u(8) === 255) r.u(32)
  if (r.u(1)) r.u(1)
  if (!r.u(1)) throw new Error('VUI has no video_signal_type')
  r.u(4)
  if (!r.u(1)) throw new Error('VUI has no colour description')
  return r.p + 8 // skip colour_primaries
}

function tagMp4(buf) {
  const msgs = []
  // SPS(s) inside avcC
  const a = buf.indexOf('avcC', 0, 'latin1')
  if (a < 0) throw new Error('no avcC')
  let p = a + 4 + 5
  const nSps = buf[p] & 0x1f
  p++
  for (let k = 0; k < nSps; k++) {
    const len = buf.readUInt16BE(p)
    const sps = buf.subarray(p + 2, p + 2 + len)
    const rbsp = unescapeRbsp(sps)
    const bit = spsTransferBit(rbsp)
    const before = new Bits(rbsp)
    before.p = bit
    const old = before.u(8)
    for (let i = 0; i < 8; i++) {
      const pos = bit + i
      const on = (SRGB >> (7 - i)) & 1
      rbsp[pos >> 3] = (rbsp[pos >> 3] & ~(1 << (7 - (pos & 7)))) | (on << (7 - (pos & 7)))
    }
    const esc = escapeRbsp(rbsp)
    if (esc.length !== len) throw new Error('SPS length changed after re-tag')
    Buffer.from(esc).copy(buf, p + 2)
    msgs.push(`SPS transfer ${old} -> ${SRGB}`)
    p += 2 + len
  }
  const c = buf.indexOf('colrnclx', 0, 'latin1')
  if (c >= 0) {
    msgs.push(`colr transfer ${buf.readUInt16BE(c + 10)} -> ${SRGB}`)
    buf.writeUInt16BE(SRGB, c + 10)
  }
  return msgs
}

function tagWebm(buf) {
  // Colour (0x55B0) > TransferCharacteristics (0x55BA), 1-byte uint
  const colour = buf.indexOf(Buffer.from([0x55, 0xb0]))
  if (colour < 0) throw new Error('no Matroska Colour element')
  const t = buf.indexOf(Buffer.from([0x55, 0xba, 0x81]), colour)
  if (t < 0 || t > colour + 64) throw new Error('no TransferCharacteristics in Colour')
  const old = buf[t + 3]
  buf[t + 3] = SRGB
  if (buf.indexOf('V_AV1', 0, 'latin1') >= 0) throw new Error('AV1: transfer lives in the bitstream; use VP9')
  return [`Colour transfer ${old} -> ${SRGB}`]
}

function faststart(buf) {
  const top = boxes(buf, 0, buf.length)
  const moov = top.find((x) => x.type === 'moov')
  const mdat = top.find((x) => x.type === 'mdat')
  if (!moov || !mdat) throw new Error('no moov/mdat')
  if (moov.start < mdat.start) return { buf, msg: 'already faststart' }
  const moovBuf = Buffer.from(buf.subarray(moov.start, moov.start + moov.size))
  const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf'])
  let patched = 0
  const patch = (b, start, end) => {
    for (const x of boxes(b, start, end)) {
      const body = x.start + x.header
      if (CONTAINERS.has(x.type)) patch(b, body, x.start + x.size)
      else if (x.type === 'stco' || x.type === 'co64') {
        const n = b.readUInt32BE(body + 4)
        for (let k = 0; k < n; k++) {
          if (x.type === 'stco') {
            const at = body + 8 + k * 4
            b.writeUInt32BE(b.readUInt32BE(at) + moov.size, at)
          } else {
            const at = body + 8 + k * 8
            b.writeBigUInt64BE(b.readBigUInt64BE(at) + BigInt(moov.size), at)
          }
        }
        patched += n
      }
    }
  }
  patch(moovBuf, 0, moovBuf.length)
  const out = Buffer.concat([
    buf.subarray(0, mdat.start),
    moovBuf,
    buf.subarray(mdat.start, moov.start),
    buf.subarray(moov.start + moov.size),
  ])
  return { buf: out, msg: `faststart: moov ahead of mdat (${patched} chunk offsets patched)` }
}

for (const path of process.argv.slice(2)) {
  let buf = readFileSync(path)
  const msgs = []
  if (path.endsWith('.mp4')) {
    const fs = faststart(buf)
    buf = fs.buf
    msgs.push(fs.msg, ...tagMp4(buf))
  } else if (path.endsWith('.webm')) {
    msgs.push(...tagWebm(buf))
  } else throw new Error(`unknown container: ${path}`)
  writeFileSync(path, buf)
  console.log(`${path}: ${msgs.join('; ')}`)
}
