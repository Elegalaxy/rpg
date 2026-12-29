import { describe, expect, it } from 'vitest'

import { createCombat } from '../sim/combat.ts'
import { HERO_CLASSES } from '../sim/constants.ts'

import { echoDefs } from './ascent.ts'
import { ROOTS_PAIR, ROOTS_SINGLE, deepBuilds, pairBuilds, rootSpends, rootsSetup, runRootsMatrix } from './roots.ts'

describe('roots matrix (Step 18.2)', () => {
  it('every build starts a fight at Echo rank 1', () => {
    const defs = echoDefs()
    // The same Arbiter with its Echo flag off, so rank 1 changes nothing.
    const flat = { ...defs, enemies: { ...defs.enemies, 'last-arbiter': { ...defs.enemies['last-arbiter']!, echoRank: false } } }
    for (const classId of HERO_CLASSES) {
      for (const build of [...pairBuilds(classId), ...deepBuilds(classId)]) {
        const state = createCombat(rootsSetup(classId, build), defs, 1)
        expect(state.enemies[0]!.maxHp, `${classId} ${build.id}`).toBeGreaterThan(createCombat(rootsSetup(classId, build), flat, 1).enemies[0]!.maxHp)
      }
      const pairs = pairBuilds(classId).filter((build) => build.human && build.keystones.length === 2)
      expect(new Set(pairs.map((build) => build.keystones.map((choice) => choice.id).join())).size).toBe(3)
      for (const chosen of [ROOTS_SINGLE[classId], ROOTS_PAIR[classId]]) {
        const ids = pairBuilds(classId).map((build) => build.keystones.map((choice) => `${choice.id}:${choice.adapted}`).join())
        expect(ids).toContain(chosen.map((choice) => `${choice.id}:${choice.adapted}`).join())
      }
    }
  })

  it('a Deep Roots spend adds 20 attribute points', () => {
    const total = (spend: string | null) => {
      const build = deepBuilds('warrior').find((entry) => entry.spend === spend)!
      return Object.values(rootsSetup('warrior', build).hero.attributes!).reduce((sum, value) => sum + value, 0)
    }
    expect(rootSpends()).toHaveLength(15)
    for (const entry of rootSpends()) {
      expect(total(entry.id) - total(null)).toBe(20)
      expect(total(`${entry.id}@10`) - total(null)).toBe(10)
    }
  })

  it('runs the chosen builds only when filtered', () => {
    const rows = runRootsMatrix(1, 1, { classes: ['warrior'], parts: ['pair'], builds: ['unbroken+human'] })
    expect(rows).toHaveLength(1)
  })
})
