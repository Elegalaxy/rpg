// Shared PNG codec and value noise for the map painting scripts.
import { readFileSync } from 'node:fs'
import { deflateSync, inflateSync, crc32 } from 'node:zlib'

export function decode(path) {
  const buf = readFileSync(path)
  let pos = 8
  let width = 0
  let height = 0
  let channels = 3
  let palette = null
  let type = 2
  const data = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const name = buf.toString('latin1', pos + 4, pos + 8)
    const body = buf.subarray(pos + 8, pos + 8 + len)
    if (name === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      type = body[9]
      if (body[8] !== 8 || body[12] !== 0) throw new Error('unsupported PNG')
      channels = { 2: 3, 3: 1, 6: 4 }[type]
    }
    if (name === 'PLTE') palette = body
    if (name === 'IDAT') data.push(body)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[y * stride + x - channels] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0
      const p = a + b - c
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      const add = [0, a, b, (a + b) >> 1, paeth][filter]
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255
    }
  }
  const get = (x, y) => {
    const i = y * stride + x * channels
    if (type === 3) return [palette[out[i] * 3], palette[out[i] * 3 + 1], palette[out[i] * 3 + 2]]
    return [out[i], out[i + 1], out[i + 2]]
  }
  return { width, height, get }
}

export function encode(width, height, pixels) {
  const chunk = (name, body) => {
    const head = Buffer.concat([Buffer.from(name, 'latin1'), body])
    const out = Buffer.alloc(head.length + 8)
    out.writeUInt32BE(body.length, 0)
    head.copy(out, 4)
    out.writeUInt32BE(crc32(head), head.length + 4)
    return out
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) raw.set(pixels[y * width + x], y * (width * 3 + 1) + 1 + x * 3)
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

export const hash = (x, y) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const noise = (x, y, scale) => {
  const gx = x / scale
  const gy = y / scale
  const x0 = Math.floor(gx)
  const y0 = Math.floor(gy)
  const fx = gx - x0
  const fy = gy - y0
  const top = hash(x0, y0) * (1 - fx) + hash(x0 + 1, y0) * fx
  const low = hash(x0, y0 + 1) * (1 - fx) + hash(x0 + 1, y0 + 1) * fx
  return top * (1 - fy) + low * fy
}
export const dither = (x, y) => (((x & 1) * 2 + (y & 1) * 3) % 4) / 4 - 0.375
export const shade = (ramp, value, x, y) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(value * ramp.length + dither(x, y) * 0.8)))]
