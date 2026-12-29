import { describe, expect, it } from 'vitest'

import { createCombat } from '../sim/combat.ts'
import { ECHO_RANK_GROWTH, HERO_CLASSES } from '../sim/constants.ts'

import { ASCENT_BOSS_IDS, echoDefs } from './ascent.ts'
import { createGrownCombat, crownedBuilds, crownedSetup, runCrownedMatrix } from './crowned.ts'

describe('crowned matrix (Step 18.3)', () => {
  it('pairs no keystone with Arcane Bulwark', () => {
    for (const classId of HERO_CLASSES) {
      for (const build of crownedBuilds(classId)) {
        if (build.keystones.length === 2) expect(build.keystones.map((choice) => choice.id)).not.toContain('spellblade-arcane-bulwark')
      }
    }
  })

  it('grows a boss exactly as the sim does at the shared 1.12', () => {
    const defs = echoDefs()
    const base = crownedBuilds('warrior')[0]!
    for (const boss of ASCENT_BOSS_IDS) {
      for (let rank = 0; rank <= 10; rank += 1) {
        const setup = crownedSetup('warrior', base, boss, rank, 73)
        expect(createGrownCombat(setup, defs, 7, boss, ECHO_RANK_GROWTH)).toEqual(createCombat(setup, defs, 7))
      }
    }
  })

  it('takes the hero level', () => {
    const base = crownedBuilds('warrior')[0]!
    expect(crownedSetup('warrior', base, 'last-arbiter', 1, 76).hero.level).toBe(76)
  })

  it('measures one choose cell per filtered build', () => {
    expect(runCrownedMatrix(1, 1, { classes: ['warrior'], parts: ['choose'], builds: ['base'] })).toHaveLength(1)
  })
})
