import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { EVERTEND_BUILDS, evertendBuilds, evertendSetup, runEvertendMatrix } from './evertend.ts'

describe('evertend harness', () => {
  it('uses a listed full build for every class', () => {
    for (const classId of HERO_CLASSES) expect(evertendBuilds(classId).map((build) => build.id)).toContain(EVERTEND_BUILDS[classId])
  })

  it('targets the low defence only with the menders rules', () => {
    const front = evertendSetup('warrior', 'wards-mixed', 72, 'front').hero.priorityRows ?? []
    expect(front.every((row) => row.targetPriority === undefined)).toBe(true)
    const menders = evertendSetup('cleric', 'wards-mixed', 72, 'menders').hero.priorityRows ?? []
    expect(menders.find((row) => row.skillId === 'smite')?.targetPriority).toBe('lowestResistance')
    expect(menders.find((row) => row.skillId === 'mend')?.targetPriority).toBeUndefined()
  })

  it('is deterministic for one cell', () => {
    const filter = { classes: ['warrior'], fights: ['wards-mixed'] } as const
    expect(runEvertendMatrix(1, 2, filter)).toEqual(runEvertendMatrix(1, 2, filter))
  })
})
