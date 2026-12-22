import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { DEEP_FIGHTS, DEEP_TIERS, DEEP_TIER_IDS, DEEP_VARIANTS, GROTTO_LEVELS, WARRENS_LEVELS, WOUND_LEVELS, deepSetup, formatDeepTable, runDeepMatrix } from './deep.ts'
import { tierFor } from './reach.ts'

describe('deep matrix', () => {
  it('uses the planned tiers and variants', () => {
    expect(DEEP_TIERS.map((tier) => [tier.id, tier.level, tier.nodes, tier.quality, tier.supplies.length, tier.antidoteRow, tier.burnRow])).toEqual([
      ['arrived', 50, 12, 1.28, 3, true, false],
      ['prepared', 52, 12, 1.3, 4, true, false],
      ['over', 56, 12, 1.32, 4, true, false],
    ])
    expect(DEEP_TIERS[0]?.modifiers).toMatchObject({ hands: 'emberward', feet: 'emberward' })
    expect(DEEP_TIERS[1]?.modifiers).toMatchObject({ hands: 'staunch', feet: 'staunch' })
    expect(DEEP_TIERS[2]?.modifiers).toEqual(DEEP_TIERS[1]?.modifiers)
    expect(DEEP_VARIANTS[0]?.modifiers).toMatchObject({ hands: 'emberward', feet: 'emberward' })
    expect(DEEP_VARIANTS[1]?.supplies).toEqual(['healing-draught', 'healing-draught', 'healing-draught', 'ward-charm'])
    expect(DEEP_TIER_IDS).toEqual(['arrived', 'prepared', 'over', 'prepared-nostaunch', 'prepared-noantidote'])
  })

  it('builds every class and tier against every fight and stays inside 12 rows', () => {
    for (const classId of HERO_CLASSES) {
      for (const tier of [...DEEP_TIERS, ...DEEP_VARIANTS]) {
        for (const fight of DEEP_FIGHTS) {
          const rules = deepSetup(classId, tier, fight)
          expect(rules.hero.level).toBe(tierFor(tier, fight).level)
          expect(rules.enemies).toEqual(fight.enemies)
          expect(rules.hero.priorityRows?.length ?? 0, `${classId} ${tier.id}`).toBeLessThanOrEqual(12)
          if (!fight.blind) continue
          const telegraphRows = (deepSetup(classId, tier, fight, 'blind').hero.priorityRows ?? []).filter((row) =>
            (row.conditions ?? []).some((condition) => condition.kind === 'telegraph' || condition.kind === 'interruptible'),
          )
          expect(telegraphRows).toHaveLength(0)
        }
      }
    }
  })

  it('measures the Grotto at its own hero levels', () => {
    const fights = DEEP_FIGHTS.filter((fight) => fight.levels === GROTTO_LEVELS)
    expect(fights.map((fight) => fight.id)).toEqual(['glowcap-wisp', 'glowcap-swarm', 'lantern-shade', 'grotto-mixed', 'grotto-deep', 'lantern-oracle'])
    for (const fight of fights) expect([...DEEP_TIERS, ...DEEP_VARIANTS].map((tier) => tierFor(tier, fight).level)).toEqual([53, 55, 59, 55, 55])
  })

  it('measures the Warrens at its own hero levels', () => {
    const fights = DEEP_FIGHTS.filter((fight) => fight.levels === WARRENS_LEVELS)
    expect(fights.map((fight) => fight.id)).toEqual(['ghoul', 'marrow-slinger', 'warrens-mixed', 'warrens-deep', 'ossuary-warlord'])
    for (const fight of fights) expect([...DEEP_TIERS, ...DEEP_VARIANTS].map((tier) => tierFor(tier, fight).level)).toEqual([54, 56, 60, 56, 56])
  })

  it('measures the First Wound at its own hero levels', () => {
    const fights = DEEP_FIGHTS.filter((fight) => fight.levels === WOUND_LEVELS)
    expect(fights.map((fight) => fight.id)).toEqual(['lightless-queen'])
    expect(fights[0]?.blind).toBe(true)
    for (const fight of fights) expect([...DEEP_TIERS, ...DEEP_VARIANTS].map((tier) => tierFor(tier, fight).level)).toEqual([59, 60, 63, 60, 60])
  })

  it('runs a filtered row and prints it', () => {
    const rows = runDeepMatrix(1, 3, { classes: ['warrior'], tiers: ['prepared'], fights: ['crawler'] })
    expect(rows).toHaveLength(1)
    expect(formatDeepTable(rows)).toContain('warrior prepared rules: crawler')
  })
})
