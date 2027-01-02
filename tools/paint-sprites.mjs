// Paints the enemy sprites that have no hand-made art: 64x64 pixel figures scaled to 256x256.
// Deterministic. Existing files are kept, so hand-made art is never overwritten; pass --force
// to repaint the files this script made (it only ever writes the ids listed in SPRITES).
// Usage: node tools/paint-sprites.mjs [--force] [--sheet out.png]
import { existsSync, writeFileSync } from 'node:fs'
import { encode, noise } from './paint-lib.mjs'

const N = 64
const BG = [25, 25, 27]
const INK = [9, 9, 12]

const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)))
const shade = (c, f) => c.map((v) => clamp(v * f))
const mix = (a, b, t) => a.map((v, i) => clamp(v + (b[i] - v) * t))

let grid
let seed = 0

const put = (x, y, c) => {
  x = Math.round(x)
  y = Math.round(y)
  if (x >= 0 && y >= 0 && x < N && y < N) grid[y * N + x] = c
}

// Fills every pixel inside `inside`, lit from the top left, with a dark rim.
function fill(inside, color, { flat = false, rim = true, grain = 0.22 } = {}) {
  const px = []
  let x0 = N
  let y0 = N
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      if (!inside(x, y)) continue
      px.push([x, y])
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  for (const [x, y] of px) {
    let f = 1
    if (!flat) {
      const u = (x - x0) / Math.max(1, x1 - x0)
      const v = (y - y0) / Math.max(1, y1 - y0)
      const light = 1.35 - 0.5 * u - 0.45 * v + (noise(x + seed, y + seed, 2.3) - 0.5) * grain * 2
      f = [0.55, 0.75, 0.95, 1.15, 1.35][Math.max(0, Math.min(4, Math.floor((light - 0.45) * 5)))]
    }
    const edge = rim && !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1))
    put(x, y, edge ? mix(shade(color, 0.3), INK, 0.4) : shade(color, f))
  }
}

const ell = (cx, cy, rx, ry, color, opts) => fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, color, opts)

const poly = (points, color, opts) =>
  fill(
    (x, y) => {
      let hit = false
      for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
        const [ax, ay] = points[i]
        const [bx, by] = points[j]
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
      }
      return hit
    },
    color,
    opts,
  )

const line = (ax, ay, bx, by, w, color, opts) =>
  fill(
    (x, y) => {
      const dx = bx - ax
      const dy = by - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= w / 2
    },
    color,
    opts,
  )

const dot = (x, y, color) => put(x, y, color)

function glow(cx, cy, r, color, strength = 0.55) {
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const d = Math.hypot(x - cx, y - cy) / r
      if (d >= 1) continue
      const n = noise(x + seed * 3, y * 0.6 + seed, 3.5)
      const t = (1 - d) * strength * (0.5 + n)
      if (t < 0.08) continue
      put(x, y, mix(grid[y * N + x], color, Math.min(0.85, Math.round(t * 6) / 6)))
    }
  }
}

function eyes(cx, cy, gap, color) {
  for (const s of [-1, 1]) {
    const x = cx + s * gap
    dot(x, cy, mix(color, [255, 255, 255], 0.35))
    dot(x - s, cy, color)
    dot(x, cy + 1, shade(color, 0.5))
  }
}

const both = (fn) => {
  fn(-1, (x) => 32 - x)
  fn(1, (x) => 32 + x)
}

// ---- humanoid busts -------------------------------------------------------

const METAL = [128, 134, 146]
const WOOD = [112, 80, 52]
const BONE = [206, 196, 168]
const BRASS = [186, 148, 62]

const weapons = {
  sword: (c) => {
    line(12, 55, 47, 25, 5, c.metal ?? METAL)
    line(9, 51, 18, 60, 3, WOOD)
  },
  axe: (c) => {
    line(49, 62, 52, 10, 3, WOOD)
    poly([[51, 8], [63, 6], [61, 26], [52, 21]], c.metal ?? METAL)
    poly([[51, 10], [43, 12], [45, 21], [52, 19]], c.metal ?? METAL)
  },
  halberd: (c) => {
    line(52, 63, 52, 8, 3, WOOD)
    poly([[52, 1], [55, 11], [52, 14], [49, 11]], c.metal ?? METAL)
    poly([[53, 12], [62, 14], [59, 23], [53, 20]], c.metal ?? METAL)
  },
  hammer: (c) => {
    line(48, 62, 52, 16, 4, WOOD)
    poly([[42, 7], [62, 10], [61, 21], [41, 18]], c.metal ?? METAL)
  },
  gavel: () => {
    line(47, 62, 52, 18, 4, WOOD)
    poly([[41, 9], [63, 13], [61, 23], [39, 19]], BRASS)
    line(46, 10, 44, 19, 2, shade(BRASS, 0.55), { flat: true })
    line(58, 12, 56, 22, 2, shade(BRASS, 0.55), { flat: true })
  },
  staff: (c) => {
    line(52, 63, 52, 14, 3, WOOD)
    glow(52, 11, 9, c.glow, 0.9)
    ell(52, 11, 4, 4, c.glow)
  },
  bow: () => {
    for (let t = -26; t <= 26; t += 1) ell(12 - 8 * (1 - (t / 26) ** 2) + 3, 36 + t, 1.6, 1.6, WOOD, { rim: false })
    line(15, 10, 15, 62, 1, BONE, { flat: true, rim: false })
    line(8, 36, 40, 36, 1, BONE, { flat: true, rim: false })
    poly([[40, 33], [46, 36], [40, 39]], METAL)
  },
  sling: (c) => {
    line(14, 40, 6, 18, 1.5, BONE, { flat: true })
    ell(6, 15, 4, 4, c.metal ?? BONE)
    ell(14, 41, 4, 4, c.skin ?? BONE)
  },
  shield: (c) => {
    poly([[4, 34], [24, 32], [23, 52], [14, 62], [5, 52]], c.metal ?? METAL)
    ell(14, 44, 3, 4, c.trim ?? BRASS)
  },
  lantern: (c) => {
    line(13, 28, 13, 38, 1.5, METAL)
    glow(13, 45, 14, c.glow, 0.95)
    poly([[8, 39], [18, 39], [19, 51], [7, 51]], c.glow)
    line(8, 38, 18, 38, 2, METAL)
    line(8, 51, 18, 51, 2, METAL)
    line(13, 39, 13, 50, 1, shade(METAL, 0.6), { flat: true })
  },
  scales: () => {
    line(11, 20, 11, 46, 2, BRASS)
    line(2, 22, 20, 20, 2, BRASS)
    for (const [x, y] of [[3, 32], [20, 30]]) {
      line(x, 22, x, y, 1, BRASS, { flat: true, rim: false })
      poly([[x - 4, y], [x + 4, y], [x + 2, y + 3], [x - 2, y + 3]], BRASS)
    }
  },
  book: (c) => {
    poly([[18, 44], [32, 48], [46, 44], [46, 58], [32, 62], [18, 58]], c.trim ?? [120, 40, 44])
    poly([[20, 43], [32, 47], [32, 59], [20, 55]], BONE)
    poly([[44, 43], [32, 47], [32, 59], [44, 55]], BONE)
  },
  chains: () => {
    for (let i = 0; i < 13; i += 1) {
      const x = 10 + i * 3.6
      const y = 44 + Math.sin((i / 12) * Math.PI) * 11
      ell(x, y, 2.6, i % 2 ? 1.6 : 2.6, METAL)
    }
    ell(9, 53, 5, 5, shade(METAL, 0.7))
  },
  nails: () => {
    for (const [x, y] of [[8, 30], [13, 38], [52, 32], [57, 42]]) {
      line(x, y, x + 2, y + 16, 3, [168, 174, 186])
      line(x - 3, y, x + 3, y, 3, [168, 174, 186])
    }
  },
  claws: (c) => {
    both((s, X) => {
      ell(X(20), 52, 6, 6, c.skin ?? c.body)
      for (let i = -1; i <= 1; i += 1) line(X(20) + i * 3, 55, X(20) + i * 4, 63, 1.8, BONE)
    })
  },
  orb: (c) => {
    glow(32, 52, 14, c.glow, 0.95)
    ell(32, 52, 5, 5, c.glow)
    both((s, X) => ell(X(8), 55, 4, 3, c.skin ?? BONE))
  },
}

const heads = {
  helm: (c) => {
    ell(32, 19, 10, 11, c.metal ?? METAL)
    line(24, 19, 40, 19, 2, INK, { flat: true })
    line(32, 19, 32, 27, 2, INK, { flat: true })
    if (c.eye) eyes(32, 19, 4, c.eye)
  },
  hood: (c) => {
    poly([[32, 4], [44, 16], [45, 32], [19, 32], [20, 16]], c.body)
    ell(32, 21, 7, 9, INK, { flat: true })
    eyes(32, 20, 3, c.eye)
  },
  skull: (c) => {
    ell(32, 18, 9, 9, BONE)
    poly([[27, 23], [37, 23], [35, 30], [29, 30]], BONE)
    for (const x of [28, 36]) ell(x, 19, 2.6, 2.6, INK, { flat: true })
    eyes(32, 19, 4, c.eye)
    for (let x = 29; x <= 35; x += 2) line(x, 26, x, 28, 1, INK, { flat: true, rim: false })
  },
  bare: (c) => {
    ell(32, 20, 8, 10, c.skin)
    line(26, 17, 30, 18, 1, INK, { flat: true })
    line(34, 18, 38, 17, 1, INK, { flat: true })
    eyes(32, 20, 4, c.eye)
    line(29, 26, 35, 26, 1, INK, { flat: true })
  },
  mask: (c) => {
    ell(32, 19, 10, 11, c.body)
    poly([[26, 13], [38, 13], [37, 25], [32, 30], [27, 25]], c.trim ?? BONE)
    line(28, 19, 31, 20, 1.5, INK, { flat: true })
    line(33, 20, 36, 19, 1.5, INK, { flat: true })
    eyes(32, 20, 4, c.eye)
  },
  wrapped: (c) => {
    ell(32, 20, 9, 11, c.skin)
    for (let y = 12; y <= 28; y += 4) line(23, y + 2, 41, y - 1, 2, BONE)
    line(25, 19, 39, 19, 3, INK, { flat: true, rim: false })
    eyes(32, 19, 4, c.eye)
  },
}

const extras = {
  horns: (c) => both((s, X) => poly([[X(6), 13], [X(17), 2], [X(13), 16]], c.trim ?? BONE)),
  crown: (c) => {
    const k = c.trim ?? BRASS
    poly([[22, 12], [22, 2], [27, 8], [32, 0], [37, 8], [42, 2], [42, 12]], k)
    for (const x of [26, 32, 38]) dot(x, 10, c.eye)
  },
  wig: () => both((s, X) => {
    for (let y = 16; y <= 34; y += 5) ell(X(11), y, 4, 3.4, [212, 208, 196])
  }),
  halo: (c) => {
    glow(32, 18, 24, c.glow, 0.6)
    for (let a = 0; a < 40; a += 1) dot(32 + Math.cos((a / 40) * 6.283) * 17, 18 + Math.sin((a / 40) * 6.283) * 16, c.glow)
  },
  pauldrons: (c) => both((s, X) => ell(X(17), 36, 9, 7, c.metal ?? METAL)),
  spikes: (c) => both((s, X) => {
    for (const [x, y] of [[13, 33], [19, 30], [23, 33]]) poly([[X(x - 3), y + 3], [X(x + 3), y - 9], [X(x + 3), y + 2]], c.trim ?? BONE)
  }),
  shards: (c) => both((s, X) => {
    for (const [x, y, h] of [[14, 32, 17], [21, 28, 11], [25, 40, 9]]) poly([[X(x - 3), y], [X(x + 1), y - h], [X(x + 4), y + 2]], c.glow)
  }),
  flames: (c) => {
    both((s, X) => {
      for (const [x, y] of [[18, 30], [23, 24], [12, 38]]) {
        glow(X(x), y - 5, 8, c.glow, 0.9)
        poly([[X(x - 3), y], [X(x + 1), y - 11], [X(x + 3), y + 1]], c.glow)
      }
    })
  },
  mushrooms: (c) => {
    for (const [x, y, r] of [[13, 31, 7], [50, 29, 6], [22, 26, 4], [44, 38, 4]]) {
      line(x, y, x, y + 6, 2.5, BONE)
      ell(x, y, r, r * 0.6, c.glow)
      dot(x - 2, y - 1, BONE)
      dot(x + 2, y, BONE)
    }
  },
  thorns: (c) => both((s, X) => {
    line(X(8), 60, X(22), 30, 2.5, c.trim)
    line(X(22), 30, X(19), 12, 2, c.trim)
    for (const [x, y] of [[13, 50], [18, 39], [22, 22]]) poly([[X(x), y - 2], [X(x + 7), y - 4], [X(x), y + 2]], c.trim)
  }),
  tatters: (c) => {
    for (let x = 10; x <= 52; x += 7) poly([[x, 56], [x + 6, 56], [x + 2 + (x % 3), 64]], shade(c.body, 0.7))
  },
  collar: (c) => {
    line(23, 31, 41, 31, 4, c.metal ?? METAL)
    ell(32, 34, 2.5, 2.5, c.trim ?? BRASS)
  },
  sash: (c) => line(19, 36, 46, 62, 5, c.trim ?? [120, 40, 44]),
  emblem: (c) => {
    poly([[32, 39], [38, 46], [32, 55], [26, 46]], c.trim ?? BRASS)
    poly([[32, 43], [35, 46], [32, 50], [29, 46]], c.glow ?? c.eye)
  },
  ribs: () => {
    for (let y = 40; y <= 54; y += 5) both((s, X) => line(X(1), y, X(10), y - 3, 1.5, BONE))
    line(32, 36, 32, 58, 2, BONE)
  },
  cracks: (c) => {
    for (const p of [[24, 38, 29, 47], [29, 47, 25, 57], [40, 40, 36, 50], [36, 50, 41, 58], [29, 47, 36, 50]])
      line(p[0], p[1], p[2], p[3], 1.4, c.glow, { flat: true, rim: false })
  },
  aura: (c) => glow(32, 34, 34, c.glow, 0.7),
}

// opts: body, eye, head, plus optional skin, metal, trim, glow, weapon, extra[], width.
function figure(c) {
  const w = c.width ?? 17
  const extra = c.extra ?? []
  for (const e of ['aura', 'halo']) if (extra.includes(e)) extras[e](c)
  poly([[32 - w - 4, 64], [32 - w, 37], [32 - 9, 29], [32 + 9, 29], [32 + w, 37], [32 + w + 4, 64]], c.body)
  both((s, X) => line(X(w - 1), 39, X(w + 3), 57, 7, shade(c.body, 0.82)))
  for (const e of ['shards', 'flames', 'thorns', 'tatters', 'ribs', 'cracks', 'sash', 'emblem']) if (extra.includes(e)) extras[e](c)
  for (const e of ['pauldrons', 'spikes', 'mushrooms', 'collar']) if (extra.includes(e)) extras[e](c)
  if (extra.includes('wig')) extras.wig(c)
  heads[c.head](c)
  for (const e of ['horns', 'crown']) if (extra.includes(e)) extras[e](c)
  if (c.weapon) weapons[c.weapon](c)
}

// ---- other body shapes ----------------------------------------------------

function hound(c) {
  if (c.glow) glow(32, 32, 30, c.glow, 0.5)
  poly([[10, 64], [16, 44], [26, 34], [38, 34], [48, 44], [54, 64]], shade(c.body, 0.8))
  if (c.mane) for (let a = -5; a <= 5; a += 1) poly([[32 + a * 3 - 3, 36], [32 + a * 6, 18 + Math.abs(a) * 4], [32 + a * 3 + 3, 36]], c.mane)
  both((s, X) => {
    poly([[X(5), 20], [X(15), 3], [X(16), 27]], c.body)
    poly([[X(9), 20], [X(14), 10], [X(14), 22]], shade(c.body, 0.45))
  })
  poly([[18, 18], [46, 18], [49, 33], [38, 40], [26, 40], [15, 33]], c.body)
  poly([[25, 29], [39, 29], [36, 45], [32, 48], [28, 45]], mix(c.body, c.muzzle ?? BONE, 0.35))
  poly([[29, 40], [35, 40], [32, 44]], INK, { flat: true })
  poly([[27, 46], [32, 48], [37, 46], [35, 53], [29, 53]], INK, { flat: true })
  for (const x of [28, 35]) line(x, 46, x + 0.5, 50, 1.6, BONE, { rim: false })
  both((s, X) => line(X(6), 26, X(12), 24, 1.5, INK, { flat: true, rim: false }))
  eyes(32, 28, 8, c.eye)
  if (c.collar) {
    line(19, 47, 27, 55, 3, c.collar)
    line(45, 47, 37, 55, 3, c.collar)
    line(27, 55, 37, 55, 3, c.collar)
    ell(32, 59, 3, 3, c.collar)
  }
}

function crawler(c) {
  if (c.glow) glow(32, 34, 30, c.glow, 0.5)
  both((s, X) => {
    for (const [kx, ky, fx, fy] of [[17, 16, 27, 30], [22, 28, 29, 46], [20, 42, 26, 58], [13, 48, 15, 62]]) {
      line(X(6), 36, X(kx), ky, 3.5, c.body)
      line(X(kx), ky, X(fx), fy, 2.5, shade(c.body, 0.8))
    }
  })
  ell(32, 27, 14, 15, c.body)
  if (c.spots) for (const [x, y] of [[26, 22], [37, 19], [32, 28], [39, 31], [24, 32]]) ell(x, y, 2.5, 2.5, c.spots)
  ell(32, 43, 10, 9, shade(c.body, 1.15))
  eyes(32, 40, 3, c.eye)
  eyes(32, 43, 7, c.eye)
  both((s, X) => poly([[X(2), 49], [X(7), 49], [X(3), 58]], c.fang ?? BONE))
}

function wisp(c) {
  glow(32, 29, 30, c.glow, 0.9)
  for (let i = 0; i < 4; i += 1) {
    const x = 23 + i * 6
    poly([[x - 3, 36], [x + 4, 36], [x + (i - 1.5) * 4, 52 + ((i * 5) % 9)]], shade(c.glow, 0.75), { rim: false })
  }
  ell(32, 29, 13, 14, c.glow)
  ell(30, 26, 7, 8, mix(c.glow, [255, 255, 255], 0.45), { rim: false })
  for (const x of [27, 37]) ell(x, 30, 2.4, 3, INK, { flat: true })
  if (c.cap) {
    poly([[15, 22], [22, 9], [32, 5], [42, 9], [49, 22]], c.cap)
    for (const [x, y] of [[25, 14], [36, 11], [40, 18]]) ell(x, y, 2, 1.6, BONE)
  }
  for (const [x, y] of [[9, 17], [54, 24], [13, 46], [50, 48], [46, 7]]) {
    glow(x, y, 4, c.glow, 0.9)
    dot(x, y, mix(c.glow, [255, 255, 255], 0.5))
  }
}

function moth(c) {
  glow(32, 32, 30, c.glow, 0.45)
  both((s, X) => {
    poly([[X(2), 28], [X(27), 7], [X(30), 24], [X(20), 36]], c.body)
    poly([[X(2), 34], [X(23), 38], [X(20), 55], [X(8), 50]], shade(c.body, 0.8))
    ell(X(18), 22, 5, 5, c.glow)
    ell(X(18), 22, 2, 2, INK, { flat: true })
    ell(X(13), 45, 3, 3, c.glow)
    line(X(2), 16, X(10), 4, 1.4, BONE)
    ell(X(10), 4, 2, 2, BONE)
  })
  ell(32, 39, 4, 15, shade(c.body, 0.6))
  ell(32, 21, 6, 6, c.body)
  eyes(32, 20, 3, c.eye)
}

function golem(c) {
  if (c.aura) glow(32, 32, 34, c.glow, 0.55)
  poly([[12, 64], [10, 34], [20, 25], [44, 25], [54, 34], [52, 64]], c.body)
  both((s, X) => {
    poly([[X(17), 26], [X(30), 30], [X(31), 46], [X(20), 44]], shade(c.body, 1.1))
    poly([[X(20), 45], [X(31), 47], [X(29), 61], [X(18), 60]], shade(c.body, 0.85))
  })
  poly([[24, 9], [40, 9], [43, 26], [21, 26]], shade(c.body, 1.15))
  line(25, 17, 39, 17, 3, INK, { flat: true })
  eyes(32, 17, 5, c.eye)
  for (const p of [[27, 33, 33, 42], [33, 42, 28, 52], [33, 42, 40, 46], [16, 36, 19, 43], [46, 50, 49, 58]])
    line(p[0], p[1], p[2], p[3], 1.5, c.glow, { flat: true, rim: false })
  ell(32, 42, 4, 4, c.glow)
  if (c.helm) poly([[21, 11], [32, 2], [43, 11]], c.helm)
}

function leech(c) {
  const path = [[50, 58], [40, 60], [28, 57], [19, 49], [19, 39], [27, 33], [34, 27], [34, 19]]
  path.forEach(([x, y], i) => ell(x, y, 5 + i * 0.9, 5 + i * 0.8, i % 2 ? c.body : shade(c.body, 0.82)))
  ell(34, 17, 12, 12, c.body)
  ell(34, 18, 8, 8, INK, { flat: true })
  for (let a = 0; a < 10; a += 1) {
    const t = (a / 10) * 6.283
    poly([[34 + Math.cos(t - 0.2) * 8, 18 + Math.sin(t - 0.2) * 8], [34 + Math.cos(t) * 3, 18 + Math.sin(t) * 3], [34 + Math.cos(t + 0.2) * 8, 18 + Math.sin(t + 0.2) * 8]], BONE, { rim: false })
  }
  eyes(34, 8, 5, c.eye)
}

function dummy(c) {
  line(32, 30, 32, 62, 5, WOOD)
  line(12, 33, 52, 33, 4, WOOD)
  poly([[22, 30], [42, 30], [45, 52], [19, 52]], c.body)
  ell(32, 18, 10, 10, c.body)
  for (const x of [28, 36]) {
    line(x - 2, 15, x + 2, 19, 1, INK, { flat: true, rim: false })
    line(x + 2, 15, x - 2, 19, 1, INK, { flat: true, rim: false })
  }
  for (const r of [8, 5, 2]) ell(32, 41, r, r, r === 5 ? BONE : [150, 52, 48])
}

// ---- the roster -----------------------------------------------------------

export const SPRITES = {
  'dummy-standard-20': () => dummy({ body: [168, 142, 96] }),
  'fracture-wisp': () => wisp({ glow: [148, 100, 226] }),
  'oathbound-echo': () => figure({ body: [70, 108, 150], metal: [112, 156, 196], head: 'helm', eye: [170, 236, 255], glow: [72, 160, 230], weapon: 'sword', extra: ['aura', 'pauldrons', 'tatters'] }),
  'fractured-warden': () => golem({ body: [112, 110, 128], glow: [178, 110, 240], eye: [222, 170, 255], aura: true, helm: [96, 92, 116] }),
  'blade-echo': () => figure({ body: [96, 70, 140], metal: [160, 140, 208], head: 'hood', eye: [226, 190, 255], glow: [150, 100, 224], weapon: 'sword', extra: ['aura', 'tatters'], width: 13 }),
  'ward-echo': () => figure({ body: [56, 122, 128], metal: [132, 196, 198], head: 'helm', eye: [190, 255, 244], glow: [70, 200, 190], weapon: 'shield', extra: ['aura', 'tatters'] }),
  'mire-leech': () => leech({ body: [96, 108, 64], eye: [232, 196, 80] }),
  'causeway-raider': () => figure({ body: [104, 84, 62], skin: [176, 128, 96], head: 'bare', eye: [236, 200, 120], weapon: 'axe', extra: ['sash', 'collar'] }),
  'drowned-bulwark': () => figure({ body: [64, 100, 92], metal: [86, 128, 116], trim: [92, 140, 84], head: 'helm', eye: [150, 244, 208], weapon: 'shield', extra: ['pauldrons', 'tatters'], width: 20 }),
  'tidebound-colossus': () => golem({ body: [70, 104, 118], glow: [90, 208, 224], eye: [186, 250, 255], aura: true }),
  'rift-shade': () => figure({ body: [70, 48, 96], head: 'hood', eye: [255, 96, 204], glow: [178, 60, 170], weapon: 'claws', skin: [96, 66, 120], extra: ['aura', 'tatters'], width: 14 }),
  'hollow-channeler': () => figure({ body: [74, 58, 112], trim: [198, 180, 120], head: 'mask', eye: [126, 224, 255], glow: [110, 130, 246], weapon: 'staff', extra: ['sash'] }),
  'riftborn-brute': () => figure({ body: [126, 72, 108], skin: [150, 92, 128], head: 'bare', eye: [255, 214, 90], glow: [224, 80, 190], weapon: 'claws', extra: ['horns', 'cracks'], width: 21 }),
  'hollowmaw-reaver': () => figure({ body: [88, 52, 70], metal: [126, 104, 130], head: 'skull', eye: [255, 84, 96], glow: [170, 60, 200], weapon: 'axe', extra: ['aura', 'spikes', 'horns', 'tatters'], width: 20 }),
  'cinder-imp': () => figure({ body: [146, 58, 40], skin: [186, 82, 46], head: 'bare', eye: [255, 232, 110], glow: [246, 132, 40], weapon: 'orb', extra: ['horns', 'flames'], width: 12 }),
  'slag-golem': () => golem({ body: [92, 76, 72], glow: [250, 128, 36], eye: [255, 208, 90] }),
  'pyre-acolyte': () => figure({ body: [128, 44, 36], trim: [224, 166, 66], head: 'hood', eye: [255, 210, 100], glow: [250, 130, 40], weapon: 'staff', extra: ['sash', 'flames'] }),
  'emberwrought-tyrant': () => figure({ body: [94, 50, 44], metal: [112, 70, 60], trim: [230, 160, 60], head: 'helm', eye: [255, 214, 90], glow: [252, 120, 32], weapon: 'hammer', extra: ['aura', 'pauldrons', 'crown', 'cracks', 'flames'], width: 21 }),
  'barbed-stalker': () => hound({ body: [98, 112, 66], eye: [240, 222, 80], mane: [150, 132, 86] }),
  'venomhide-crawler': () => crawler({ body: [74, 104, 58], eye: [214, 255, 90], spots: [158, 210, 60], fang: [200, 236, 120] }),
  thornwitch: () => figure({ body: [62, 92, 56], skin: [156, 164, 120], trim: [128, 92, 58], head: 'bare', eye: [222, 255, 100], glow: [130, 200, 70], weapon: 'staff', extra: ['thorns', 'horns'] }),
  'briar-matriarch': () => figure({ body: [70, 100, 52], skin: [150, 160, 104], trim: [140, 86, 60], head: 'bare', eye: [255, 110, 130], glow: [206, 70, 100], weapon: 'claws', extra: ['aura', 'thorns', 'crown', 'emblem'], width: 19 }),
  'sundered-sovereign': () => figure({ body: [82, 66, 118], metal: [134, 124, 160], trim: [216, 180, 84], head: 'skull', eye: [200, 130, 255], glow: [160, 90, 240], weapon: 'sword', extra: ['halo', 'pauldrons', 'crown', 'cracks', 'tatters'], width: 20 }),
  'rime-hound': () => hound({ body: [146, 170, 188], eye: [110, 226, 255], muzzle: [236, 244, 250] }),
  'frostbound-sentinel': () => figure({ body: [88, 120, 148], metal: [146, 180, 204], head: 'helm', eye: [160, 240, 255], glow: [156, 220, 244], weapon: 'halberd', extra: ['pauldrons', 'shards'], width: 19 }),
  rimecaller: () => figure({ body: [72, 104, 150], trim: [216, 232, 244], head: 'hood', eye: [186, 244, 255], glow: [120, 204, 250], weapon: 'staff', extra: ['shards', 'sash'] }),
  'rimefang-alpha': () => hound({ body: [118, 140, 170], eye: [255, 196, 80], mane: [208, 228, 242], glow: [110, 190, 240] }),
  'shiverglass-wisp': () => wisp({ glow: [120, 210, 236] }),
  'mirror-shade': () => figure({ body: [120, 140, 168], metal: [200, 214, 232], trim: [224, 236, 248], head: 'mask', eye: [110, 180, 255], glow: [170, 200, 244], weapon: 'sword', extra: ['aura', 'tatters'], width: 14 }),
  'glass-hierophant': () => figure({ body: [96, 124, 168], trim: [224, 238, 250], head: 'mask', eye: [120, 220, 255], glow: [150, 226, 250], weapon: 'staff', extra: ['halo', 'shards', 'crown', 'emblem'] }),
  'barrow-wight': () => figure({ body: [88, 92, 74], head: 'skull', eye: [150, 255, 180], glow: [90, 200, 130], weapon: 'claws', skin: [164, 170, 140], extra: ['ribs', 'tatters'] }),
  'cairn-archer': () => figure({ body: [96, 92, 82], head: 'skull', eye: [150, 220, 255], weapon: 'bow', extra: ['sash', 'tatters'], trim: [90, 108, 130], width: 14 }),
  'cairn-thane': () => figure({ body: [86, 90, 102], metal: [126, 130, 138], trim: [178, 156, 96], head: 'skull', eye: [130, 224, 255], glow: [90, 170, 230], weapon: 'hammer', extra: ['aura', 'pauldrons', 'crown', 'tatters'], width: 20 }),
  'pale-regent': () => figure({ body: [168, 182, 204], metal: [206, 218, 232], trim: [226, 204, 128], head: 'mask', eye: [80, 180, 255], glow: [130, 196, 250], weapon: 'sword', extra: ['halo', 'shards', 'pauldrons', 'crown', 'emblem'], width: 19 }),
  'gloom-crawler': () => crawler({ body: [84, 72, 108], eye: [120, 240, 220] }),
  'deepstone-sentry': () => golem({ body: [98, 100, 108], glow: [80, 214, 196], eye: [170, 255, 236] }),
  'spore-tender': () => figure({ body: [96, 90, 68], skin: [168, 158, 128], head: 'hood', eye: [180, 255, 130], glow: [118, 196, 140], weapon: 'orb', extra: ['mushrooms'] }),
  'blightmaw-broodmother': () => crawler({ body: [118, 62, 92], eye: [255, 150, 60], spots: [196, 214, 90], glow: [150, 180, 60] }),
  'glowcap-wisp': () => wisp({ glow: [96, 220, 160], cap: [156, 80, 150] }),
  'lantern-shade': () => figure({ body: [62, 60, 84], head: 'hood', eye: [255, 214, 120], glow: [250, 190, 80], weapon: 'lantern', extra: ['tatters'], width: 14 }),
  'lantern-oracle': () => figure({ body: [104, 62, 112], trim: [220, 184, 90], head: 'mask', eye: [255, 224, 130], glow: [252, 196, 70], weapon: 'lantern', extra: ['halo', 'sash', 'emblem'] }),
  'ossuary-ghoul': () => figure({ body: [120, 112, 92], skin: [172, 164, 136], head: 'bare', eye: [255, 120, 80], weapon: 'claws', extra: ['ribs', 'tatters'] }),
  'marrow-slinger': () => figure({ body: [108, 88, 74], head: 'skull', eye: [255, 170, 80], metal: BONE, weapon: 'sling', extra: ['sash'], width: 14 }),
  'ossuary-warlord': () => figure({ body: [106, 92, 80], metal: [190, 180, 152], head: 'skull', eye: [255, 96, 70], glow: [210, 110, 60], weapon: 'axe', extra: ['aura', 'spikes', 'horns', 'ribs'], width: 20 }),
  'lightless-queen': () => figure({ body: [46, 36, 66], skin: [154, 140, 176], trim: [142, 104, 196], head: 'bare', eye: [236, 160, 255], glow: [130, 70, 200], weapon: 'orb', extra: ['halo', 'crown', 'thorns', 'tatters', 'emblem'], width: 19 }),
  'toll-hound': () => hound({ body: [146, 118, 82], eye: [255, 184, 60], collar: BRASS }),
  'stone-juror': () => golem({ body: [150, 138, 116], glow: [236, 188, 74], eye: [255, 222, 120] }),
  'writ-keeper': () => figure({ body: [112, 82, 54], trim: [130, 46, 46], head: 'hood', eye: [255, 214, 110], weapon: 'book', extra: ['collar'] }),
  'brazen-bailiff': () => figure({ body: [124, 90, 50], metal: BRASS, trim: [128, 44, 44], head: 'helm', eye: [255, 232, 150], glow: [240, 180, 70], weapon: 'halberd', extra: ['pauldrons', 'sash', 'emblem'], width: 20 }),
  'murmur-moth': () => moth({ body: [152, 130, 100], glow: [224, 160, 220], eye: [255, 230, 140] }),
  'hushed-clerk': () => figure({ body: [72, 70, 86], skin: [188, 176, 160], trim: [96, 78, 120], head: 'wrapped', eye: [190, 170, 255], weapon: 'book', extra: ['collar'], width: 14 }),
  'quiet-advocate': () => figure({ body: [58, 54, 76], trim: [206, 186, 128], head: 'mask', eye: [186, 150, 255], glow: [140, 110, 230], weapon: 'scales', extra: ['aura', 'wig', 'collar', 'emblem'] }),
  'chained-convict': () => figure({ body: [106, 96, 86], skin: [164, 128, 106], head: 'wrapped', eye: [255, 200, 90], weapon: 'chains', extra: ['collar', 'tatters'], width: 19 }),
  nailcaster: () => figure({ body: [96, 70, 58], skin: [178, 134, 104], head: 'bare', eye: [255, 160, 70], weapon: 'nails', extra: ['sash'], trim: [70, 70, 80], width: 15 }),
  'foundry-headsman': () => figure({ body: [84, 52, 48], metal: [134, 120, 112], trim: [224, 136, 56], head: 'hood', eye: [255, 140, 50], glow: [244, 110, 36], weapon: 'axe', extra: ['aura', 'pauldrons', 'collar', 'cracks'], width: 21 }),
  'last-arbiter': () => figure({ body: [126, 46, 48], metal: BRASS, trim: [232, 198, 96], head: 'mask', eye: [255, 240, 170], glow: [250, 204, 90], weapon: 'gavel', extra: ['halo', 'wig', 'pauldrons', 'crown', 'emblem'], width: 20 }),
  'linden-patient': () => figure({ body: [112, 120, 88], skin: [178, 164, 132], head: 'wrapped', eye: [196, 232, 120], weapon: 'claws', extra: ['thorns', 'tatters'], trim: [96, 128, 62], width: 18 }),
  'night-orderly': () => figure({ body: [66, 74, 72], skin: [170, 140, 118], trim: [122, 104, 70], head: 'bare', eye: [255, 190, 90], weapon: 'chains', extra: ['sash', 'collar'], width: 19 }),
  'ward-sister': () => figure({ body: [198, 196, 180], trim: [88, 136, 96], head: 'hood', eye: [150, 244, 170], weapon: 'lantern', glow: [130, 230, 150], extra: ['sash', 'collar'], width: 14 }),
  'cistern-sleeper': () => figure({ body: [76, 104, 112], skin: [150, 176, 180], trim: [96, 140, 150], head: 'bare', eye: [170, 230, 240], weapon: 'claws', extra: ['tatters'], width: 19 }),
  'font-cupbearer': () => figure({ body: [176, 190, 196], trim: [72, 128, 144], head: 'hood', eye: [140, 220, 236], weapon: 'staff', glow: [120, 200, 220], extra: ['sash', 'collar'], width: 14 }),
  'cistern-almoner': () => figure({ body: [48, 78, 92], metal: [110, 130, 136], trim: [196, 172, 96], head: 'mask', eye: [180, 236, 250], glow: [96, 180, 210], weapon: 'staff', extra: ['aura', 'pauldrons', 'collar', 'sash'], width: 21 }),
  'orchard-pruner': () => figure({ body: [106, 86, 58], skin: [176, 150, 120], trim: [150, 66, 52], head: 'wrapped', eye: [255, 170, 110], weapon: 'claws', extra: ['thorns', 'sash'], width: 19 }),
  'graft-tender': () => figure({ body: [128, 142, 100], trim: [168, 122, 72], head: 'hood', eye: [206, 240, 140], weapon: 'staff', glow: [170, 214, 110], extra: ['sash', 'collar', 'tatters'], width: 14 }),
  'graft-surgeon': () => figure({ body: [122, 60, 52], metal: [132, 124, 116], trim: [202, 182, 120], head: 'mask', eye: [255, 196, 120], glow: [214, 110, 76], weapon: 'halberd', extra: ['aura', 'pauldrons', 'collar', 'sash', 'thorns'], width: 21 }),
  'night-nurse': () => figure({ body: [150, 156, 170], trim: [96, 92, 136], head: 'hood', eye: [200, 190, 255], weapon: 'lantern', glow: [166, 150, 236], extra: ['sash', 'collar'], width: 14 }),
  'matron-everwake': () => figure({ body: [62, 58, 92], metal: [150, 146, 130], trim: [214, 208, 178], head: 'mask', eye: [255, 238, 176], glow: [190, 170, 250], weapon: 'lantern', extra: ['halo', 'collar', 'sash', 'pauldrons', 'crown'], width: 21 }),
  'lampless-porter': () => figure({ body: [78, 82, 66], metal: [120, 112, 88], trim: [128, 150, 76], head: 'mask', eye: [210, 240, 130], glow: [150, 196, 84], weapon: 'halberd', extra: ['aura', 'pauldrons', 'thorns', 'collar'], width: 21 }),
}

function paint(id, index) {
  grid = Array(N * N).fill(BG)
  seed = index * 17 + 3
  SPRITES[id]()
  return grid
}

function scaled(cells, w, h, factor) {
  const out = []
  for (let y = 0; y < h * factor; y += 1) for (let x = 0; x < w * factor; x += 1) out.push(cells[Math.floor(y / factor) * w + Math.floor(x / factor)])
  return out
}

const ids = Object.keys(SPRITES)
const force = process.argv.includes('--force')
let written = 0
ids.forEach((id, i) => {
  const path = new URL(`../public/sprites/${id}.png`, import.meta.url)
  if (existsSync(path) && !force) return
  writeFileSync(path, encode(N * 4, N * 4, scaled(paint(id, i), N, N, 4)))
  written += 1
})
console.log(`wrote ${written} of ${ids.length} sprites`)

const sheetAt = process.argv.indexOf('--sheet')
if (sheetAt > -1) {
  const cols = 8
  const rows = Math.ceil(ids.length / cols)
  const sheet = Array(cols * N * rows * N).fill(BG)
  ids.forEach((id, i) => {
    paint(id, i).forEach((c, p) => {
      sheet[(Math.floor(i / cols) * N + Math.floor(p / N)) * cols * N + (i % cols) * N + (p % N)] = c
    })
  })
  writeFileSync(process.argv[sheetAt + 1], encode(cols * N * 2, rows * N * 2, scaled(sheet, cols * N, rows * N, 2)))
}
