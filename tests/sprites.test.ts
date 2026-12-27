import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { enemies } from '../src/content/enemies.ts'

// The fight view falls back to initials when a sprite is missing, so a new enemy without art
// would go unnoticed. Add it to tools/paint-sprites.mjs (or add a hand-made PNG).
describe('enemy sprites', () => {
  it('every enemy has one', () => {
    const missing = Object.values(enemies)
      .map((enemy) => enemy.id)
      .filter((id) => !existsSync(fileURLToPath(new URL(`../public/sprites/${id}.png`, import.meta.url))))
    expect(missing).toEqual([])
  })
})
