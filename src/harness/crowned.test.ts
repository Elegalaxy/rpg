import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { crownedBuilds, crownedSetup, runCrownedMatrix } from './crowned.ts'

describe('crowned matrix (Step 18.3)', () => {
  it('pairs no keystone with Arcane Bulwark', () => {
    for (const classId of HERO_CLASSES) {
      for (const build of crownedBuilds(classId)) {
        if (build.keystones.length === 2) expect(build.keystones.map((choice) => choice.id)).not.toContain('spellblade-arcane-bulwark')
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
