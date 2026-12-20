// Paints public/map/reach.png from the Frontier painting's sky and mountains plus procedural snow.
// Deterministic. Run from the repo root: node tools/paint-reach-map.mjs
import { writeFileSync } from 'node:fs'
import { decode, encode, hash, noise, shade } from './paint-lib.mjs'

const src = decode('public/map/frontier.png')
const W = src.width
const H = src.height
// The layout works in 540x330 map units.
const sx = W / 540
const sy = H / 330

const SNOW = [[92, 108, 130], [120, 138, 160], [148, 166, 186], [176, 192, 208], [200, 213, 226], [222, 232, 240]]
const ICE = [[40, 70, 96], [58, 96, 124], [82, 126, 152], [120, 164, 184], [176, 210, 222]]
const ROCK = [[30, 34, 44], [46, 52, 66], [64, 72, 90], [88, 98, 116], [116, 128, 146]]
const EARTH = [[40, 40, 46], [56, 56, 62], [74, 72, 76], [94, 92, 94]]
const PATH = [[82, 88, 100], [102, 108, 120], [124, 130, 142], [146, 152, 164]]

const pixels = new Array(W * H)
const put = (x, y, rgb) => {
  if (x >= 0 && y >= 0 && x < W && y < H) pixels[y * W + x] = rgb
}
const cold = ([r, g, b], lift = 0) => {
  const l = r * 0.3 + g * 0.59 + b * 0.11
  return [Math.min(255, l * 0.82 + lift), Math.min(255, l * 0.95 + lift + 4), Math.min(255, l * 1.14 + lift + 10)].map(Math.round)
}

// Sky and far mountains: a clean strip of the Frontier painting (no town, bastion or spires), mirrored across.
const from = Math.round(150 * sx)
const span = Math.round(96 * sx)
const HORIZON = Math.round(100 * sy)
for (let y = 0; y < HORIZON; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const k = x % (span * 2)
    put(x, y, cold(src.get(from + (k < span ? k : span * 2 - 1 - k), y), 14))
  }
}

// A distant range, hazier than the near rocks.
const FAR = [[94, 112, 138], [106, 124, 150], [118, 138, 162]]
for (let x = 0; x < W; x += 1) {
  const ridge = HORIZON - (8 + noise(x, 3, 46) * 38 + noise(x, 9, 13) * 14) * sy
  for (let y = Math.round(ridge); y <= HORIZON; y += 1) {
    const snowed = y - ridge < 5 + noise(x, y, 6) * 6
    put(x, y, snowed ? shade(SNOW, 0.6, x, y) : shade(FAR, noise(x * 3, y, 7), x, y))
  }
}

// Snowfield, with a ragged edge against the mountains and drifts that brighten toward the front.
for (let x = 0; x < W; x += 1) {
  const edge = HORIZON - Math.round(noise(x, 0, 26) * 14 * sy)
  for (let y = edge; y < H; y += 1) {
    const depth = (y - edge) / (H - edge)
    const value = 0.34 + depth * 0.3 + (noise(x, y * 2.6, 34) - 0.5) * 0.55 + (noise(x, y * 2, 9) - 0.5) * 0.2
    put(x, y, shade(SNOW, value, x, y))
  }
}

const line = (ax, ay, bx, by, width) => {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * sx)
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const wobble = (noise(i, ax, 30) - 0.5) * 14
    const cx = (ax + (bx - ax) * t) * sx
    const cy = (ay + (by - ay) * t + wobble * Math.sin(Math.PI * t)) * sy
    const half = width * sy * (0.6 + 0.4 * (cy / H))
    for (let y = Math.floor(cy - half); y <= cy + half; y += 1) {
      for (let x = Math.floor(cx - half * 2); x <= cx + half * 2; x += 1) {
        if (((x - cx) / 2) ** 2 + (y - cy) ** 2 <= half * half) put(x, y, shade(PATH, noise(x, y, 3), x, y))
      }
    }
  }
}
line(62, 250, 270, 162, 6)
line(62, 92, 270, 162, 5)
line(270, 162, 430, 96, 5)
line(270, 162, 430, 238, 6)
line(430, 96, 480, 164, 4)
line(430, 238, 480, 164, 4)

// A jagged peak of rock with a snow cap: centre x, base y, half width, height, in map units.
const peak = (cx, base, half, tall, seed, ramp = ROCK, cap = 0.38) => {
  const top = Math.round((base - tall) * sy)
  const bottom = Math.round(base * sy)
  for (let y = top; y <= bottom; y += 1) {
    const t = (y - top) / Math.max(1, bottom - top)
    const wide = half * sx * t ** 0.8 * (0.75 + noise(seed, y, 5) * 0.5)
    const mid = cx * sx + (noise(seed + 7, y, 9) - 0.5) * 6
    for (let x = Math.floor(mid - wide); x <= mid + wide; x += 1) {
      const lit = x < mid ? 0.55 : 0.25
      const snowed = t < cap + (noise(x + seed, 1, 4) - 0.5) * 0.3
      const value = lit + (noise(x * 2, y, 5) - 0.5) * 0.5
      put(x, y, snowed ? shade(SNOW, value + 0.35, x, y) : shade(ramp, value, x, y))
    }
    if (y === bottom) for (let x = Math.floor(mid - wide); x <= mid + wide; x += 1) put(x, y + 1, SNOW[1])
  }
}

const ellipse = (cx, cy, rx, ry, colour) => {
  for (let y = Math.floor((cy - ry - 3) * sy); y <= (cy + ry + 3) * sy; y += 1) {
    for (let x = Math.floor((cx - rx - 3) * sx); x <= (cx + rx + 3) * sx; x += 1) {
      const d = Math.hypot((x / sx - cx) / rx, (y / sy - cy) / ry) + (noise(x, y, 7) - 0.5) * 0.14
      const rgb = colour(d, x, y)
      if (rgb !== null) put(x, y, rgb)
    }
  }
}

// Shiverglass Mere: a frozen lake with glints and cracks, shards standing behind it.
ellipse(430, 100, 68, 27, (d, x, y) => {
  if (d > 1.12) return null
  if (d > 1) return SNOW[1]
  const crack = Math.abs(noise(x, y * 2, 17) - 0.5) < 0.012
  return crack ? ICE[4] : shade(ICE, 0.2 + noise(x, y * 4, 26) * 0.6, x, y)
})
for (const [x, y, h, s] of [[378, 90, 26, 3], [392, 80, 34, 11], [468, 80, 30, 19], [486, 92, 20, 23]]) peak(x, y, 5, h, s, ICE, 0.25)

// Frostfall Pass: two walls of rock with the road between them.
for (const [x, y, half, h, s] of [[222, 154, 26, 56, 31], [244, 148, 18, 70, 37], [300, 146, 20, 74, 41], [322, 156, 28, 52, 43]]) peak(x, y, half, h, s)

// Hailstone Barrow: snow mounds, a dark doorway and standing stones.
const mound = (cx, cy, rx, ry) =>
  ellipse(cx, cy, rx, ry, (d, x, y) => {
    if (y / sy > cy + 2 || d > 1) return null
    const light = -(x / sx - cx) / rx / 4 + (noise(x, y, 5) - 0.5) * 0.5
    const capped = (y / sy - cy) / ry < -0.45 + (noise(x, 2, 6) - 0.5) * 0.45
    return capped ? shade(SNOW, 0.8 + light, x, y) : shade(EARTH, 0.5 + light, x, y)
  })
mound(392, 228, 26, 17)
mound(470, 232, 28, 19)
mound(431, 226, 42, 32)
ellipse(431, 221, 9, 11, (d, x, y) => (d > 1 || y / sy > 228 ? null : d > 0.7 ? ROCK[3] : ROCK[0]))
for (const [x, y, h, s] of [[384, 248, 18, 51], [405, 254, 14, 53], [458, 254, 16, 59], [480, 248, 20, 61]]) peak(x, y, 4, h, s, ROCK, 0.18)

// Rime Throne: a crown of ice spires.
for (const [x, y, half, h, s] of [[462, 154, 9, 46, 67], [500, 154, 9, 50, 71], [472, 150, 9, 64, 73], [490, 150, 9, 70, 79], [481, 156, 14, 86, 83]]) peak(x, y, half, h, s, ICE, 0.2)

// Scattered rocks, keeping clear of places and roads.
for (let i = 0; i < 110; i += 1) {
  const x = hash(i, 1) * 540
  const y = 130 + hash(i, 2) * 170
  if (noise(x, y, 45) < 0.52) continue
  const near = [[270, 165], [430, 100], [430, 235], [480, 162], [62, 250], [62, 92]].some(([px, py]) => Math.hypot(x - px, y - py) < 58)
  if (!near) peak(x, y, 3 + hash(i, 3) * 7, 4 + hash(i, 4) * 10, i, ROCK, 0.45)
}

// The near shore: the Frontier's water, frozen.
for (let y = Math.round(300 * sy); y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const rgb = src.get(x, y)
    if (y > 300 * sy + noise(x, 0, 12) * 8) put(x, y, cold(rgb, 30))
  }
}

writeFileSync('public/map/reach.png', encode(W, H, pixels))
console.log(`public/map/reach.png ${W}x${H}`)
