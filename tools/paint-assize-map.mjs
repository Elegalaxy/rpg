// Paints public/map/assize.png, the Brass Assize: a sunlit plateau with the Tollgate Steps and their bell, the ruined
// court gallery, the foundry and the High Bench. Procedural and deterministic. Run from the repo root: node tools/paint-assize-map.mjs
import { writeFileSync } from 'node:fs'
import { decode, encode, hash, noise, shade } from './paint-lib.mjs'

// Same canvas size as the other maps.
const { width: W, height: H } = decode('public/map/frontier.png')
// The layout works in 540x330 map units.
const sx = W / 540
const sy = H / 330

const SKY = [[96, 132, 176], [126, 160, 196], [162, 188, 210], [200, 210, 214], [232, 222, 196]]
const GROUND = [[112, 88, 58], [140, 112, 74], [168, 138, 92], [192, 164, 114], [214, 190, 140]]
const STONE = [[92, 82, 72], [128, 116, 100], [164, 150, 128], [198, 184, 158], [230, 218, 190]]
const BRASS = [[84, 56, 20], [132, 92, 30], [180, 132, 44], [220, 174, 68], [252, 222, 128]]
const FIRE = [[104, 36, 16], [172, 66, 22], [228, 118, 34], [250, 180, 70], [255, 232, 160]]
const PATH = [[134, 112, 84], [156, 134, 102], [178, 156, 122], [202, 182, 148]]
const DARK = [38, 28, 22]

const pixels = new Array(W * H)
const put = (x, y, rgb) => {
  if (x >= 0 && y >= 0 && x < W && y < H) pixels[y * W + x] = rgb
}
const at = (x, y) => pixels[y * W + x]
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

// Sky above, the plateau below the ragged horizon.
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const horizon = (58 + (noise(x, 0, 60) - 0.5) * 22) * sy
    const value = noise(x, y, 40) * 0.5 + noise(x, y, 10) * 0.32 + noise(x, y, 3) * 0.18
    put(x, y, y < horizon ? shade(SKY, (y / horizon) * 0.8 + (value - 0.5) * 0.25, x, y) : shade(GROUND, value * 1.1 - 0.05, x, y))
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
halo(270, 24, 120, [255, 240, 190], 0.8)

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
line(62, 62, 270, 118, 5)
line(400, 62, 270, 118, 5)
line(270, 118, 140, 208, 5)
line(270, 118, 400, 208, 5)
line(140, 208, 270, 278, 5)
line(400, 208, 270, 278, 5)

// The Tollgate Steps: broad stairs rising to two gate pillars with a brass bell hung between them.
for (let step = 0; step < 6; step += 1) {
  const y = 130 - step * 6
  const half = 58 - step * 6
  block(270 - half, y, 270 + half, y + 4, STONE, 0.75)
  block(270 - half, y + 4, 270 + half, y + 6, STONE, 0.15)
}
block(232, 56, 244, 108, STONE)
block(296, 56, 308, 108, STONE)
block(226, 50, 314, 58, STONE, 0.7)
block(268, 58, 272, 68, BRASS, 0.3)
ellipse(270, 80, 13, 13, (d, x, y) => (d > 1 || y / sy > 84 ? null : shade(BRASS, 0.8 - (x / sx - 257) / 40 + (noise(x, y, 4) - 0.5) * 0.25, x, y)))
block(255, 83, 285, 88, BRASS, 0.55)
ellipse(270, 91, 3.4, 3.4, (d) => (d > 1 ? null : BRASS[1]))

// The court gallery: a broken colonnade on a pale floor.
ellipse(140, 220, 64, 20, (d, x, y) => (d > 1 ? null : shade(STONE, 0.6 + (noise(x, y, 6) - 0.5) * 0.4, x, y)))
for (const [cx, tall] of [[88, 40], [108, 52], [128, 26], [152, 56], [172, 34], [192, 46]]) {
  block(cx - 4, 214 - tall, cx + 4, 216, STONE, 0.65)
  block(cx - 6, 214 - tall, cx + 6, 218 - tall, STONE, 0.8)
  block(cx - 6, 214, cx + 6, 219, STONE, 0.45)
}
block(102, 156, 134, 162, STONE, 0.6)
block(146, 152, 178, 158, STONE, 0.6)

// The foundry: two chimneys, a furnace mouth and poured brass.
block(362, 196, 440, 232, STONE, 0.3)
block(372, 156, 388, 196, STONE, 0.4)
block(414, 166, 428, 196, STONE, 0.4)
block(369, 152, 391, 158, BRASS, 0.4)
block(411, 162, 431, 168, BRASS, 0.4)
halo(400, 222, 46, FIRE[3], 0.7)
ellipse(400, 224, 15, 14, (d, x, y) => (d > 1 || y / sy > 232 ? null : d > 0.75 ? DARK : shade(FIRE, 1 - d + (noise(x, y, 4) - 0.5) * 0.4, x, y)))
ellipse(400, 242, 30, 6, (d, x, y) => (d > 1 ? null : shade(FIRE, 0.75 - d * 0.4 + (noise(x, y, 5) - 0.5) * 0.3, x, y)))
for (const [cx, cy] of [[380, 144], [386, 132], [421, 154], [428, 142]]) ellipse(cx, cy, 9, 6, (d, x, y) => (d > 1 ? null : mix(at(x, y) ?? DARK, [150, 138, 128], 0.6 * (1 - d))))

// The High Bench: a tiered dais with a tall brass seat and two bells.
for (let step = 0; step < 3; step += 1) {
  const y = 296 - step * 9
  const half = 72 - step * 16
  block(270 - half, y, 270 + half, y + 5, STONE, 0.75)
  block(270 - half, y + 5, 270 + half, y + 9, STONE, 0.2)
}
block(258, 248, 282, 278, BRASS, 0.5)
block(252, 262, 288, 270, BRASS, 0.65)
ellipse(270, 248, 12, 8, (d, x, y) => (d > 1 ? null : shade(BRASS, 0.9 - d * 0.4, x, y)))
for (const cx of [214, 326]) {
  block(cx - 2, 250, cx + 2, 292, STONE, 0.5)
  ellipse(cx, 258, 8, 8, (d, x, y) => (d > 1 || y / sy > 261 ? null : shade(BRASS, 0.8 - (x / sx - cx + 8) / 30, x, y)))
  block(cx - 10, 260, cx + 10, 263, BRASS, 0.55)
}

// Fallen masonry and dry scrub, keeping clear of places and roads.
for (let i = 0; i < 120; i += 1) {
  const x = hash(i, 1) * 540
  const y = 80 + hash(i, 2) * 240
  const near = [[270, 100], [140, 205], [400, 210], [270, 275], [62, 62], [400, 62], [205, 163], [335, 163], [205, 243], [335, 243]].some(([px, py]) => Math.hypot(x - px, y - py) < 54)
  if (near) continue
  const size = 2 + hash(i, 3) * 6
  ellipse(x + size * 0.6, y + size * 0.5, size * 1.2, size * 0.35, (d, px, py) => (d > 1 ? null : mix(at(px, py), DARK, 0.45)))
  if (hash(i, 4) > 0.45) block(x - size, y - size * 0.7, x + size * 0.6, y + size * 0.4, STONE, 0.55)
  else ellipse(x, y, size, size * 0.6, (d, px, py) => (d > 1 || hash(px, py) > 0.7 ? null : shade([[66, 74, 38], [94, 104, 50], [128, 134, 66]], 1 - d, px, py)))
}

writeFileSync('public/map/assize.png', encode(W, H, pixels))
console.log(`public/map/assize.png ${W}x${H}`)
