import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { CAPSTONE_ENEMIES, CAPSTONE_TIERS, capstoneSetup, formatCapstoneTable, runCapstoneMatrix } from './capstone.ts'

describe('capstone matrix', () => {
  it('uses the planned tiers', () => {
    expect(CAPSTONE_TIERS.map((tier) => [tier.id, tier.level, tier.nodes, tier.quality, tier.supplies.length, tier.antidoteRow, tier.burnRow])).toEqual([
      ['arrived', 38, 12, 1.24, 3, true, false],
      ['prepared', 40, 12, 1.24, 4, true, false],
      ['over', 43, 12, 1.24, 4, true, false],
    ])
    expect(CAPSTONE_TIERS[0]?.modifiers).toMatchObject({ hands: 'staunch', feet: 'staunch' })
    expect(CAPSTONE_TIERS[1]?.modifiers).toMatchObject({ hands: 'nimble', feet: 'nimble', mainHand: 'bloodbound', head: 'stalwart' })
    expect(CAPSTONE_TIERS[1]?.supplies).toEqual(['healing-draught', 'healing-draught', 'healing-draught', 'ward-charm'])
    expect(CAPSTONE_TIERS[2]?.modifiers).toEqual(CAPSTONE_TIERS[1]?.modifiers)
  })

  it('builds every class and tier against the level-40 Sovereign, strips telegraph rows in blind mode and stays inside 12 rows', () => {
    expect(CAPSTONE_ENEMIES).toEqual([{ defId: 'sundered-sovereign', slot: 0, level: 40 }])
    for (const classId of HERO_CLASSES) {
      for (const tier of CAPSTONE_TIERS) {
        const rules = capstoneSetup(classId, tier)
        expect(rules.hero.level).toBe(tier.level)
        expect(rules.hero.priorityRows?.length ?? 0, `${classId} ${tier.id}`).toBeLessThanOrEqual(12)
        const blind = capstoneSetup(classId, tier, 'blind')
        const telegraphRows = (blind.hero.priorityRows ?? []).filter((row) =>
          (row.conditions ?? []).some((condition) => condition.kind === 'telegraph' || condition.kind === 'interruptible'),
        )
        expect(telegraphRows).toHaveLength(0)
      }
    }
  })

  it('runs twenty cells, blind only on the prepared tier', () => {
    const rows = runCapstoneMatrix(1, 1)
    expect(rows).toHaveLength(HERO_CLASSES.length * 4)
    expect(rows.filter((row) => row.mode === 'blind').every((row) => row.tier === 'prepared')).toBe(true)
    expect(formatCapstoneTable(rows)).toContain('warrior prepared blind:')
  }, 300_000)

  it('filters by class, tier and mode', () => {
    const rows = runCapstoneMatrix(1, 1, { classes: ['mage'], tiers: ['prepared'], modes: ['blind'] })
    expect(rows.map((row) => [row.classId, row.tier, row.mode])).toEqual([['mage', 'prepared', 'blind']])
  })
})
