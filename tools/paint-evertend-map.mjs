// Paints public/map/evertend.png, the Evertend: an overgrown hospice valley under a pale evening, the Linden Wards with
// their long roofs and resin taps, and further down the old cisterns, the orchard and a last lit window. Procedural and
// deterministic. Run from the repo root: node tools/paint-evertend-map.mjs
import { writeFileSync } from 'node:fs'
import { decode, encode, hash, noise, shade } from './paint-lib.mjs'

// Same canvas size as the other maps.
const { width: W, height: H } = decode('public/map/frontier.png')
// The layout works in 540x330 map units.
const sx = W / 540
const sy = H / 330

const SKY = [[72, 92, 108], [104, 128, 138], [146, 164, 162], [188, 194, 176], [222, 208, 168]]
const GROUND = [[36, 56, 40], [52, 76, 50], [72, 98, 60], [96, 120, 70], [124, 142, 84]]
const STONE = [[84, 84, 76], [118, 116, 104], [152, 148, 132], [186, 180, 160], [216, 208, 186]]
const ROOF = [[70, 40, 40], [100, 56, 50], [132, 76, 60], [160, 100, 74], [188, 130, 94]]
const LEAF = [[30, 62, 34], [48, 88, 42], [76, 116, 48], [118, 144, 56], [168, 172, 76]]
const AMBER = [[96, 52, 12], [156, 92, 18], [212, 140, 34], [242, 184, 68], [255, 224, 140]]
const WATER = [[30, 58, 70], [46, 82, 94], [68, 110, 118], [102, 144, 144], [150, 184, 176]]
const PATH = [[120, 108, 84], [142, 130, 102], [166, 152, 122], [190, 176, 144]]
const DARK = [24, 28, 22]

const pixels = new Array(W * H)
const put = (x, y, rgb) => {
  if (x >= 0 && y >= 0 && x < W && y < H) pixels[y * W + x] = rgb
}
const at = (x, y) => pixels[y * W + x]
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

// Sky above, two ridges, the valley floor below.
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const far = (42 + (noise(x, 0, 90) - 0.5) * 34) * sy
    const near = (62 + (noise(x, 700, 56) - 0.5) * 26) * sy
    const value = noise(x, y, 40) * 0.5 + noise(x, y, 10) * 0.32 + noise(x, y, 3) * 0.18
    if (y < far) put(x, y, shade(SKY, (y / far) * 0.85 + (value - 0.5) * 0.2, x, y))
    else if (y < near) put(x, y, mix(shade(GROUND, value * 0.7, x, y), SKY[2], 0.45))
    else put(x, y, shade(GROUND, value * 1.15 - 0.08, x, y))
  }
}

const halo = (cx, cy, radius, colour, strength) => {
  for (let y = Math.floor((cy - radius) * sy); y <= (cy + radius) * sy; y += 1) {
    for (let x = Math.floor((cx - radius) * sx); x <= (cx + radius) * sx; x += 1) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      const d = Math.hypot(x / sx - cx, (y / sy - cy) * 1.5) / radius
      if (d < 1) put(x, y, mix(at(x, y), colour, (1 - d) ** 2 * strength))
    }
  }
}
halo(150, 30, 110, [246, 226, 170], 0.7)

const ellipse = (cx, cy, rx, ry, colour) => {
  for (let y = Math.floor((cy - ry - 3) * sy); y <= (cy + ry + 3) * sy; y += 1) {
    for (let x = Math.floor((cx - rx - 3) * sx); x <= (cx + rx + 3) * sx; x += 1) {
      const d = Math.hypot((x / sx - cx) / rx, (y / sy - cy) / ry) + (noise(x, y, 7) - 0.5) * 0.08
      const rgb = colour(d, x, y)
      if (rgb !== null) put(x, y, rgb)
    }
  }
}
// A block in map units, lit on its left.
const block = (x0, y0, x1, y1, ramp, base = 0.6) => {
  for (let y = Math.round(y0 * sy); y < y1 * sy; y += 1) {
    for (let x = Math.round(x0 * sx); x < x1 * sx; x += 1) {
      const t = (x / sx - x0) / (x1 - x0)
      put(x, y, shade(ramp, base + 0.28 - t * 0.5 + (noise(x, y, 5) - 0.5) * 0.3, x, y))
    }
  }
}
// A pitched roof over the span x0..x1, ridge at `top`.
const roof = (x0, x1, top, eave) => {
  for (let y = Math.round(top * sy); y < eave * sy; y += 1) {
    const inset = (1 - (y / sy - top) / (eave - top)) * 8
    for (let x = Math.round((x0 + inset) * sx); x < (x1 - inset) * sx; x += 1) put(x, y, shade(ROOF, 0.75 - ((y / sy - top) / (eave - top)) * 0.35 + (noise(x, y, 3) - 0.5) * 0.45, x, y))
  }
}

const line = (ax, ay, bx, by, width) => {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * sx)
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const wobble = (noise(i, ax, 30) - 0.5) * 12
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
line(62, 62, 270, 120, 5)
line(400, 62, 270, 120, 5)
line(270, 120, 140, 208, 4)
line(270, 120, 400, 208, 4)
line(140, 208, 270, 278, 4)
line(400, 208, 270, 278, 4)

// A linden: a shadow, a trunk and a round heart-shaped crown with a few pale blossoms.
const tree = (cx, cy, size) => {
  ellipse(cx + size * 0.4, cy + size * 0.1, size, size * 0.3, (d, x, y) => (d > 1 ? null : mix(at(x, y), DARK, 0.45)))
  block(cx - size * 0.12, cy - size * 0.8, cx + size * 0.12, cy, [[58, 42, 28], [82, 60, 38], [108, 82, 52]], 0.5)
  for (const [dx, dy, r] of [[-0.45, -1.1, 0.65], [0.45, -1.1, 0.65], [0, -1.55, 0.75]]) {
    ellipse(cx + dx * size, cy + dy * size, r * size, r * size * 0.85, (d, x, y) =>
      d > 1 ? null : hash(x, y) > 0.965 ? [226, 220, 150] : shade(LEAF, 0.85 - d * 0.45 - (y / sy - cy - dy * size) / (size * 2.2) + (noise(x, y, 4) - 0.5) * 0.45, x, y),
    )
  }
}

// The Linden Wards: two long infirmary halls and a bell gable between them, windows mostly dark.
for (const [x0, x1] of [[192, 252], [288, 348]]) {
  block(x0, 82, x1, 108, STONE, 0.55)
  roof(x0 - 4, x1 + 4, 66, 84)
  for (let x = x0 + 6; x < x1 - 6; x += 11) {
    block(x, 90, x + 5, 101, [DARK, DARK], 0)
    if (hash(x, 9) > 0.72) block(x + 1, 92, x + 4, 100, AMBER, 0.7)
  }
}
block(258, 70, 282, 108, STONE, 0.6)
roof(252, 288, 50, 72)
ellipse(270, 80, 5, 7, (d) => (d > 1 ? null : DARK))
ellipse(270, 82, 2.6, 3, (d) => (d > 1 ? null : AMBER[2]))
block(265, 94, 275, 108, [DARK, DARK], 0)
tree(176, 112, 15)
tree(366, 112, 17)
tree(160, 86, 11)
tree(386, 88, 12)

// Resin taps: a trunk with a small amber pail.
for (const [cx, cy] of [[196, 134], [346, 132]]) {
  tree(cx, cy, 10)
  ellipse(cx + 4, cy - 2, 3.4, 3, (d) => (d > 1 ? null : AMBER[2]))
  halo(cx + 4, cy - 2, 9, AMBER[3], 0.7)
}

// The cisterns: still water in round stone rims.
for (const [cx, cy, r] of [[118, 214, 30], [164, 230, 20], [150, 192, 16]]) {
  ellipse(cx, cy, r + 4, (r + 4) * 0.5, (d, x, y) => (d > 1 ? null : shade(STONE, 0.6 + (noise(x, y, 5) - 0.5) * 0.35, x, y)))
  ellipse(cx, cy + 1, r, r * 0.42, (d, x, y) => (d > 1 ? null : shade(WATER, 0.35 + (x / sx - cx) / (r * 3) + (noise(x * 0.3, y, 3) - 0.5) * 0.5, x, y)))
}

// The orchard: rows of pruned trees.
for (let row = 0; row < 3; row += 1) {
  for (let col = 0; col < 4; col += 1) tree(366 + col * 24 + row * 6, 200 + row * 22, 8)
}

// The last bedside: a small house with one lit window.
block(250, 268, 290, 292, STONE, 0.45)
roof(244, 296, 248, 270)
halo(270, 280, 40, AMBER[3], 0.8)
block(264, 274, 276, 286, AMBER, 0.75)
block(269.4, 274, 270.6, 286, [DARK, DARK], 0)
tree(232, 296, 13)
tree(312, 296, 15)

// Wild growth over everything left alone, keeping clear of places and roads.
for (let i = 0; i < 170; i += 1) {
  const x = hash(i, 1) * 540
  const y = 76 + hash(i, 2) * 250
  const near = [[270, 100], [140, 210], [404, 216], [270, 275], [62, 62], [400, 62], [166, 91], [335, 91], [205, 164], [335, 164], [205, 243], [335, 243]].some(([px, py]) => Math.hypot(x - px, y - py) < 56)
  if (near) continue
  if (hash(i, 4) > 0.55) tree(x, y, 5 + hash(i, 3) * 7)
  else ellipse(x, y, 4 + hash(i, 3) * 8, 3 + hash(i, 3) * 3, (d, px, py) => (d > 1 || hash(px, py) > 0.65 ? null : shade(LEAF, 0.7 - d * 0.5, px, py)))
}

// Evening mist pooled along the valley floor.
for (const [cx, cy, r] of [[70, 150, 70], [470, 140, 80], [270, 190, 60], [60, 300, 80], [480, 300, 80]]) halo(cx, cy, r, [198, 204, 188], 0.45)

writeFileSync('public/map/evertend.png', encode(W, H, pixels))
console.log(`public/map/evertend.png ${W}x${H}`)
