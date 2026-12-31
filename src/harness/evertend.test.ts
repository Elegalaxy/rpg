import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { EVERTEND_BUILD, evertendSetup, runEvertendMatrix } from './evertend.ts'

describe('evertend harness', () => {
  it('measures with the 12-node hero: no keystone and no racial branch', () => {
    for (const classId of HERO_CLASSES) {
      const nodes = evertendSetup(classId, 'wards-mixed', 72, 'menders').hero.allocatedNodeIds ?? []
      expect(EVERTEND_BUILD).toBe('base')
      expect(nodes, classId).toHaveLength(12)
    }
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
