// Paints public/map/deep.png, the Gloamdeep: a dark cavern with the Sunless Stair, the fungal Grotto, the bone Warrens
// and the rift of the First Wound. Procedural and deterministic. Run from the repo root: node tools/paint-deep-map.mjs
import { writeFileSync } from 'node:fs'
import { decode, encode, hash, noise, shade } from './paint-lib.mjs'

// Same canvas size as the other maps.
const { width: W, height: H } = decode('public/map/frontier.png')
// The layout works in 540x330 map units.
const sx = W / 540
const sy = H / 330

const ROCK = [[10, 10, 18], [17, 17, 28], [25, 25, 38], [34, 34, 50], [46, 46, 64]]
const FLOOR = [[24, 22, 34], [34, 31, 45], [45, 41, 57], [58, 53, 70], [73, 67, 84]]
const STONE = [[52, 50, 66], [72, 70, 88], [96, 93, 112], [124, 120, 138], [156, 152, 168]]
const GLOW = [[24, 70, 66], [36, 108, 96], [54, 156, 128], [112, 206, 160], [194, 240, 196]]
const CAP = [[70, 34, 82], [108, 48, 118], [150, 70, 150], [196, 108, 180]]
const BONE = [[92, 84, 70], [128, 118, 98], [168, 156, 130], [204, 194, 166], [232, 224, 200]]
const RIFT = [[46, 8, 20], [100, 14, 38], [168, 34, 56], [232, 90, 70], [255, 180, 120]]
const PATH = [[70, 62, 74], [92, 82, 92], [116, 104, 112], [142, 128, 132]]

const pixels = new Array(W * H)
const put = (x, y, rgb) => {
  if (x >= 0 && y >= 0 && x < W && y < H) pixels[y * W + x] = rgb
}
const at = (x, y) => pixels[y * W + x]
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

// The cavern: rock wall above, floor below the ragged horizon.
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const horizon = (62 + (noise(x, 0, 46) - 0.5) * 34) * sy
    const value = noise(x, y, 34) * 0.55 + noise(x, y, 9) * 0.3 + noise(x, y, 3) * 0.15
    put(x, y, y < horizon ? shade(ROCK, value * 0.9, x, y) : shade(FLOOR, value * (0.55 + 0.45 * (y / H)), x, y))
  }
}

// A soft light pool around a place.
const halo = (cx, cy, radius, colour, strength) => {
  for (let y = Math.floor((cy - radius) * sy); y <= (cy + radius) * sy; y += 1) {
    for (let x = Math.floor((cx - radius) * sx); x <= (cx + radius) * sx; x += 1) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      const d = Math.hypot(x / sx - cx, (y / sy - cy) * 1.5) / radius
      if (d < 1) put(x, y, mix(at(x, y), colour, (1 - d) ** 2 * strength))
    }
  }
}
halo(270, 98, 90, [150, 140, 200], 0.45)
halo(140, 208, 100, [60, 200, 150], 0.6)
halo(400, 208, 90, [210, 190, 150], 0.4)
halo(270, 278, 110, [230, 60, 70], 0.6)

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
line(62, 62, 270, 98, 5)
line(400, 62, 270, 98, 5)
line(270, 98, 140, 208, 5)
line(270, 98, 400, 208, 5)
line(140, 208, 270, 278, 5)
line(400, 208, 270, 278, 5)

// A spike of stone: pointing down from the roof (dir 1) or up from the floor (dir -1).
const spike = (cx, base, half, tall, dir, seed, ramp = ROCK) => {
  const rows = Math.round(tall * sy)
  for (let i = 0; i <= rows; i += 1) {
    const y = Math.round(base * sy) + dir * i
    const wide = half * sx * (1 - i / Math.max(1, rows)) ** 0.9 * (0.7 + noise(seed, i, 5) * 0.6)
    const mid = cx * sx + (noise(seed + 3, i, 9) - 0.5) * 5
    for (let x = Math.floor(mid - wide); x <= mid + wide; x += 1) {
      const value = (x < mid ? 0.8 : 0.35) + (noise(x * 2, y, 4) - 0.5) * 0.4
      put(x, y, shade(ramp, value, x, y))
    }
  }
}
for (let i = 0; i < 34; i += 1) spike(8 + i * 16 + hash(i, 5) * 10, 0, 4 + hash(i, 6) * 7, 14 + hash(i, 7) * 34, 1, i * 3, FLOOR)

const ellipse = (cx, cy, rx, ry, colour) => {
  for (let y = Math.floor((cy - ry - 3) * sy); y <= (cy + ry + 3) * sy; y += 1) {
    for (let x = Math.floor((cx - rx - 3) * sx); x <= (cx + rx + 3) * sx; x += 1) {
      const d = Math.hypot((x / sx - cx) / rx, (y / sy - cy) / ry) + (noise(x, y, 7) - 0.5) * 0.14
      const rgb = colour(d, x, y)
      if (rgb !== null) put(x, y, rgb)
    }
  }
}

// The Sunless Stair: a black shaft with steps winding down into it, between two broken pillars.
ellipse(270, 104, 50, 24, (d, x, y) => (d > 1 ? null : d > 0.86 ? shade(STONE, 0.3 + noise(x, y, 4) * 0.4, x, y) : ROCK[0]))
for (let step = 0; step < 7; step += 1) {
  const cy = 92 + step * 4.6
  const half = 36 - step * 3.6
  const cx = 270 + Math.sin(step * 0.9) * 8
  for (let y = Math.round(cy * sy); y < (cy + 3.4) * sy; y += 1) {
    for (let x = Math.round((cx - half) * sx); x <= (cx + half) * sx; x += 1) {
      put(x, y, shade(STONE, 0.95 - step * 0.13 + (noise(x, y, 4) - 0.5) * 0.3, x, y))
    }
  }
}
for (const [x, y, h, s] of [[214, 116, 46, 11], [326, 116, 36, 13], [226, 122, 18, 17], [316, 124, 16, 19]]) spike(x, y, 5, h, -1, s, STONE)

// Mirelight Grotto: a still pool and tall glowing mushrooms.
ellipse(140, 218, 56, 18, (d, x, y) => (d > 1 ? null : shade(GLOW, 0.08 + noise(x, y * 4, 24) * 0.45, x, y)))
const mushroom = (cx, cy, tall, wide) => {
  for (let y = Math.round((cy - tall) * sy); y <= cy * sy; y += 1) {
    for (let x = Math.round((cx - 1.6) * sx); x <= (cx + 1.6) * sx; x += 1) put(x, y, shade(BONE, 0.4 + noise(x, y, 3) * 0.2, x, y))
  }
  ellipse(cx, cy - tall, wide, wide * 0.55, (d, x, y) => {
    if (d > 1 || y / sy > cy - tall + 1) return null
    const spot = hash(Math.floor(x / 4), Math.floor(y / 4)) > 0.9
    return spot ? GLOW[4] : shade(CAP, 0.55 - (x / sx - cx) / wide / 3 + (noise(x, y, 4) - 0.5) * 0.3, x, y)
  })
  ellipse(cx, cy - tall + 2, wide * 0.8, 2, (d) => (d > 1 ? null : GLOW[3]))
}
for (const [x, y, t, w] of [[86, 212, 34, 15], [104, 198, 46, 19], [184, 200, 40, 17], [198, 218, 24, 11], [122, 234, 14, 8], [168, 236, 18, 9]]) mushroom(x, y, t, w)
// The lantern lights over the pool, each with its glow and its reflection (Step 16.2).
for (const [x, y] of [[122, 176], [141, 160], [161, 178], [70, 196], [214, 190]]) {
  halo(x, y, 17, GLOW[3], 0.75)
  ellipse(x, y, 3.4, 4.2, (d) => (d > 1 ? null : d > 0.55 ? GLOW[3] : GLOW[4]))
  for (const [dy, half] of [[0, 3], [5, 2], [9, 1.2]]) ellipse(x, 214 + (y - 160) / 3 + dy, half * 1.6, 0.8, (d) => (d > 1 ? null : GLOW[3]))
}

// Marrow Warrens: burrow mounds with rib arches and skulls.
const mound = (cx, cy, rx, ry) =>
  ellipse(cx, cy, rx, ry, (d, x, y) => {
    if (y / sy > cy + 2 || d > 1) return null
    return shade(BONE, 0.42 - (x / sx - cx) / rx / 4 + (noise(x, y, 4) - 0.5) * 0.7, x, y)
  })
mound(362, 222, 26, 15)
mound(440, 224, 28, 17)
mound(400, 220, 40, 28)
ellipse(400, 214, 9, 10, (d, x, y) => (d > 1 || y / sy > 220 ? null : d > 0.7 ? BONE[2] : ROCK[0]))
for (const [cx, r] of [[344, 16], [358, 24], [446, 26], [462, 17]]) {
  for (let a = 0; a <= 100; a += 1) {
    const t = Math.PI * (a / 160)
    const dir = cx < 400 ? 1 : -1
    const x = cx + dir * (1 - Math.cos(t)) * r * 0.5
    const y = 232 - Math.sin(t) * r
    ellipse(x, y, 1.6, 1.6, (d) => (d > 1 ? null : BONE[a > 70 ? 4 : 3]))
  }
}
for (const [x, y] of [[374, 236], [428, 238], [404, 240]]) {
  ellipse(x, y, 5, 4, (d) => (d > 1 ? null : BONE[4]))
  ellipse(x - 2, y, 1.2, 1.2, (d) => (d > 1 ? null : ROCK[0]))
  ellipse(x + 2, y, 1.2, 1.2, (d) => (d > 1 ? null : ROCK[0]))
}

// The Warrens' burrow mouths and bone fires, the marrow light under the mounds (Step 16.3).
const EMBER = [[96, 52, 20], [160, 92, 30], [214, 148, 54], [246, 204, 112], [255, 236, 180]]
for (const [x, y, rx] of [[362, 221, 6], [440, 223, 6.5]]) {
  ellipse(x, y, rx, 6, (d) => (d > 1 || d < 0.7 ? null : BONE[2]))
  ellipse(x, y, rx * 0.72, 4.4, (d) => (d > 1 ? null : ROCK[0]))
}
for (const [x, y] of [[332, 214], [468, 216], [400, 186], [389, 246], [418, 247]]) {
  halo(x, y, 18, EMBER[2], 0.75)
  ellipse(x, y, 3, 4.4, (d) => (d > 1 ? null : d > 0.55 ? EMBER[2] : EMBER[4]))
  ellipse(x, y - 5, 1.4, 2.6, (d) => (d > 1 ? null : EMBER[3]))
  ellipse(x, y + 5, 4.4, 1.6, (d) => (d > 1 ? null : BONE[3]))
}

// The First Wound: a jagged rift that glows from below.
ellipse(270, 282, 66, 20, (d, x, y) => {
  const jag = (noise(x * 3, y, 14) - 0.5) * 0.9
  const v = d + jag
  if (v > 1) return null
  if (v > 0.8) return ROCK[0]
  return shade(RIFT, 1 - v + (noise(x, y, 6) - 0.5) * 0.35, x, y)
})
for (const [ax, ay, bx, by] of [[206, 282, 172, 296], [334, 280, 372, 292], [252, 298, 236, 316], [300, 298, 318, 312]]) {
  const steps = 60
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const x = ax + (bx - ax) * t + (noise(i, ax, 8) - 0.5) * 7
    const y = ay + (by - ay) * t + (noise(i, ay, 8) - 0.5) * 5
    ellipse(x, y, 2.4 * (1 - t) + 0.6, 1.2 * (1 - t) + 0.5, (d) => (d > 1 ? null : RIFT[2]))
  }
}
for (const [x, y, h, s] of [[198, 274, 26, 41], [344, 272, 30, 43], [216, 268, 14, 47], [326, 266, 16, 53]]) spike(x, y, 6, h, -1, s)

// The Lightless Queen's mark: a ring of pale, unlit spires round the rift and a cold glow where she waits (Step 16.4).
const COLD = [[34, 36, 58], [66, 72, 104], [116, 124, 160], [182, 190, 218], [238, 242, 255]]
halo(270, 280, 58, COLD[3], 0.5)
for (let i = 0; i < 12; i += 1) {
  const a = (i / 12) * Math.PI * 2 + 0.26
  const x = 270 + Math.cos(a) * 84
  const y = 283 + Math.sin(a) * 26
  if (y < 262 && Math.abs(x - 270) < 24) continue
  spike(x, y, 3.2, 20 + hash(i, 11) * 14, -1, 60 + i, COLD)
}
// Her crown: three bright points over the rift, each with a thin pale reflection below it.
for (const [x, y] of [[252, 270], [270, 264], [288, 270]]) {
  halo(x, y, 10, COLD[4], 0.8)
  ellipse(x, y, 2.2, 3.2, (d) => (d > 1 ? null : d > 0.5 ? COLD[3] : COLD[4]))
  ellipse(x, y + 17, 1.6, 4.4, (d) => (d > 1 ? null : COLD[2]))
}

// Scattered stalagmites, keeping clear of places and roads.
for (let i = 0; i < 90; i += 1) {
  const x = hash(i, 1) * 540
  const y = 100 + hash(i, 2) * 220
  if (noise(x, y, 45) < 0.52) continue
  const near = [[270, 100], [140, 205], [400, 215], [270, 280], [62, 62], [400, 62], [205, 153], [335, 153], [205, 243], [335, 243]].some(([px, py]) => Math.hypot(x - px, y - py) < 56)
  if (!near) spike(x, y, 2 + hash(i, 3) * 6, 5 + hash(i, 4) * 14, -1, i, FLOOR)
}

writeFileSync('public/map/deep.png', encode(W, H, pixels))
console.log(`public/map/deep.png ${W}x${H}`)
