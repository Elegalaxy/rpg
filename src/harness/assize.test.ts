import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'
import { gameDefs } from '../content/scenarios.ts'

import { ASSIZE_FIGHTS, ASSIZE_TIERS, ASSIZE_TIER_IDS, ASSIZE_VARIANTS, BENCH_LEVELS, FOUNDRY_LEVELS, GALLERY_LEVELS, assizeSetup, formatAssizeTable, holdStack, runAssizeMatrix } from './assize.ts'
import { tierFor } from './reach.ts'

const STRIKING = ['damage', 'chain', 'applyStatus', 'armTrap', 'field', 'loseHp']

describe('assize matrix', () => {
  it('uses the planned tiers and variants', () => {
    expect(ASSIZE_TIERS.map((tier) => [tier.id, tier.level, tier.nodes, tier.quality, tier.supplies.length])).toEqual([
      ['arrived', 60, 12, 1.32, 3],
      ['prepared', 62, 12, 1.34, 4],
      ['over', 66, 12, 1.36, 4],
    ])
    expect(ASSIZE_TIERS[0]?.modifiers).toMatchObject({ hands: 'staunch', feet: 'staunch' })
    expect(ASSIZE_TIERS[1]?.modifiers).toMatchObject({ hands: 'ironbound', feet: 'ironbound' })
    expect(ASSIZE_TIERS[2]?.modifiers).toEqual(ASSIZE_TIERS[1]?.modifiers)
    expect(ASSIZE_TIERS[1]?.supplies).toEqual(['healing-draught', 'healing-draught', 'healing-draught', 'ward-charm'])
    expect(ASSIZE_TIER_IDS).toEqual(['arrived', 'prepared', 'over', 'prepared-nohold', 'prepared-noironbound', 'prepared-mixdraughts', 'prepared-mixcharms', 'prepared-mixgreater', 'prepared-mixriftglass', 'prepared-all8'])
  })

  it('measures the Gallery fights at the Gallery levels', () => {
    const gallery = ASSIZE_FIGHTS.filter((fight) => fight.levels === GALLERY_LEVELS)
    expect(gallery.map((fight) => fight.id)).toEqual(['moth-swarm', 'gallery-mixed', 'gallery-deep', 'quiet-advocate'])
    expect(ASSIZE_TIERS.map((tier) => tierFor(tier, gallery[0]!).level)).toEqual([63, 65, 69])
  })

  it('measures the Foundry fights at the Foundry levels', () => {
    const foundry = ASSIZE_FIGHTS.filter((fight) => fight.levels === FOUNDRY_LEVELS)
    expect(foundry.map((fight) => fight.id)).toEqual(['convict', 'foundry-mixed', 'foundry-deep', 'foundry-headsman'])
    expect(ASSIZE_TIERS.map((tier) => tierFor(tier, foundry[0]!).level)).toEqual([64, 66, 70])
  })

  it('measures the Arbiter at the High Bench levels', () => {
    const bench = ASSIZE_FIGHTS.filter((fight) => fight.levels === BENCH_LEVELS)
    expect(bench.map((fight) => fight.id)).toEqual(['last-arbiter'])
    expect(ASSIZE_TIERS.map((tier) => tierFor(tier, bench[0]!).level)).toEqual([69, 70, 73])
  })

  it('keeps only rows that do not strike in the hold stack, in order', () => {
    const defs = gameDefs()
    for (const classId of HERO_CLASSES) {
      const rows = assizeSetup(classId, ASSIZE_TIERS[1]!, ASSIZE_FIGHTS[0]!).hero.priorityRows ?? []
      const held = holdStack(rows, defs)
      expect(held).toEqual(rows.filter((row) => held.includes(row)))
      for (const row of held) for (const effect of defs.skills[row.skillId]!.effects) expect(STRIKING, `${classId} ${row.skillId}`).not.toContain(effect.kind)
      expect(held.map((row) => row.skillId)).toContain('ward-charm')
      expect(held.length).toBeLessThan(rows.length)
    }
  })

  it('builds every class and tier against every fight; the no-hold variant and blind mode carry no stack', () => {
    for (const classId of HERO_CLASSES) {
      for (const tier of [...ASSIZE_TIERS, ...ASSIZE_VARIANTS]) {
        for (const fight of ASSIZE_FIGHTS) {
          const rules = assizeSetup(classId, tier, fight)
          expect(rules.hero.level).toBe(tierFor(tier, fight).level)
          expect(rules.enemies).toEqual(fight.enemies)
          expect(rules.hero.priorityRows?.length ?? 0, `${classId} ${tier.id}`).toBeLessThanOrEqual(12)
          expect(rules.hero.ruleStacks?.length ?? 0).toBe(tier.id === 'prepared-nohold' ? 0 : 1)
          expect(rules.hero.ruleStacks?.[0]?.noBasicAttack ?? false).toBe(tier.id !== 'prepared-nohold')
          if (!fight.blind) continue
          const blind = assizeSetup(classId, tier, fight, 'blind')
          expect(blind.hero.ruleStacks).toBeUndefined()
          const telegraphRows = (blind.hero.priorityRows ?? []).filter((row) =>
            (row.conditions ?? []).some((condition) => condition.kind === 'telegraph' || condition.kind === 'interruptible'),
          )
          expect(telegraphRows).toHaveLength(0)
        }
      }
    }
  })

  it('runs a filtered row and prints it', () => {
    const rows = runAssizeMatrix(1, 3, { classes: ['warrior'], tiers: ['prepared'], fights: ['juror'] })
    expect(rows).toHaveLength(2)
    expect(formatAssizeTable(rows)).toContain('warrior prepared rules: juror')
  })
})
