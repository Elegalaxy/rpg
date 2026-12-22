import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'

import { REACH_FIGHTS, REACH_TIERS, REACH_TIER_IDS, REACH_VARIANTS, formatReachTable, reachSetup, runReachMatrix, tierFor } from './reach.ts'

describe('reach matrix', () => {
  it('uses the planned tiers and variants', () => {
    expect(REACH_TIERS.map((tier) => [tier.id, tier.level, tier.nodes, tier.quality, tier.supplies.length, tier.antidoteRow, tier.burnRow])).toEqual([
      ['arrived', 40, 12, 1.24, 3, true, false],
      ['prepared', 42, 12, 1.26, 4, true, false],
      ['over', 46, 12, 1.28, 4, true, false],
    ])
    expect(REACH_TIERS[0]?.modifiers).toMatchObject({ hands: 'nimble', feet: 'nimble' })
    expect(REACH_TIERS[1]?.modifiers).toMatchObject({ hands: 'emberward', feet: 'emberward' })
    expect(REACH_TIERS[1]?.supplies).toEqual(['healing-draught', 'healing-draught', 'warming-tonic', 'ward-charm'])
    expect(REACH_TIERS[2]?.modifiers).toEqual(REACH_TIERS[1]?.modifiers)
    expect(REACH_TIER_IDS).toEqual(['arrived', 'prepared', 'over', 'prepared-noward', 'prepared-notonic'])
  })

  it('builds every class and tier against every Reach fight and stays inside 12 rows', () => {
    for (const classId of HERO_CLASSES) {
      for (const tier of REACH_TIERS) {
        for (const fight of REACH_FIGHTS) {
          const rules = reachSetup(classId, tier, fight)
          expect(rules.hero.level).toBe(tierFor(tier, fight).level)
          expect(rules.enemies).toEqual(fight.enemies)
          expect(rules.hero.priorityRows?.length ?? 0, `${classId} ${tier.id}`).toBeLessThanOrEqual(12)
          if (!fight.blind) continue
          const blind = reachSetup(classId, tier, fight, 'blind')
          const telegraphRows = (blind.hero.priorityRows ?? []).filter((row) =>
            (row.conditions ?? []).some((condition) => condition.kind === 'telegraph' || condition.kind === 'interruptible'),
          )
          expect(telegraphRows).toHaveLength(0)
        }
      }
    }
  })

  it('gives only the Assassin a late Smoke Step answer at the Rimefang Alpha, ahead of its class rows', () => {
    const alpha = REACH_FIGHTS.find((fight) => fight.id === 'rimefang-alpha')!
    const isAnswer = (row: { skillId: string; conditions?: readonly { kind: string }[] }) =>
      row.skillId === 'smoke-step' && (row.conditions ?? []).some((condition) => condition.kind === 'telegraph')
    for (const tier of [...REACH_TIERS, ...REACH_VARIANTS]) {
      const rows = reachSetup('assassin', tier, alpha).hero.priorityRows ?? []
      const index = rows.findIndex(isAnswer)
      expect(index, tier.id).toBeGreaterThanOrEqual(0)
      expect(rows.length).toBeLessThanOrEqual(12)
      expect(rows.slice(index + 1).filter(isAnswer)).toHaveLength(0)
      expect((reachSetup('assassin', tier, alpha, 'blind').hero.priorityRows ?? []).some(isAnswer)).toBe(false)
    }
    for (const fight of REACH_FIGHTS) {
      for (const classId of HERO_CLASSES) {
        if (classId === 'assassin' && fight.id === 'rimefang-alpha') continue
        expect((reachSetup(classId, REACH_TIERS[1]!, fight).hero.priorityRows ?? []).some(isAnswer), `${classId} ${fight.id}`).toBe(false)
      }
    }
  })

  it('measures Mere fights at Mere levels and leaves the Pass levels alone', () => {
    const mere = REACH_FIGHTS.find((fight) => fight.id === 'glass-hierophant')!
    const pass = REACH_FIGHTS.find((fight) => fight.id === 'rimefang-alpha')!
    expect([...REACH_TIERS, ...REACH_VARIANTS].map((tier) => tierFor(tier, mere).level)).toEqual([43, 45, 49, 45, 45])
    expect([...REACH_TIERS, ...REACH_VARIANTS].map((tier) => tierFor(tier, pass).level)).toEqual([40, 42, 46, 42, 42])
    expect(reachSetup('mage', REACH_TIERS[1]!, mere).hero.level).toBe(45)
  })

  it('measures Barrow fights at Barrow levels', () => {
    for (const id of ['wight', 'cairn-archer', 'barrow-mixed', 'barrow-deep', 'cairn-thane']) {
      const fight = REACH_FIGHTS.find((entry) => entry.id === id)!
      expect([...REACH_TIERS, ...REACH_VARIANTS].map((tier) => tierFor(tier, fight).level), id).toEqual([44, 46, 50, 46, 46])
    }
  })

  it('measures the Pale Regent at Throne levels, with a blind variant', () => {
    const fight = REACH_FIGHTS.find((entry) => entry.id === 'pale-regent')!
    expect(fight.blind).toBe(true)
    expect(fight.enemies).toEqual([{ defId: 'pale-regent', slot: 0, level: 50 }])
    expect([...REACH_TIERS, ...REACH_VARIANTS].map((tier) => tierFor(tier, fight).level)).toEqual([49, 50, 53, 50, 50])
  })

  it('filters by class, tier, fight and mode', () => {
    const rows = runReachMatrix(1, 1, { classes: ['mage'], tiers: ['prepared'], fights: ['rimefang-alpha'], modes: ['blind'] })
    expect(rows.map((row) => [row.classId, row.tier, row.fight, row.mode])).toEqual([['mage', 'prepared', 'rimefang-alpha', 'blind']])
    expect(formatReachTable(rows)).toContain('mage prepared blind: rimefang-alpha')
  }, 120_000)
})
