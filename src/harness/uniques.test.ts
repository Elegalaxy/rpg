import { describe, expect, it } from 'vitest'

import { HERO_CLASSES } from '../sim/constants.ts'
import { ITEM_MODIFIERS } from '../sim/economy.ts'

import { UNIQUE_BASELINE_IDS, UNIQUE_BASELINE_TIERS, UNIQUE_MATRIX_IDS, UNIQUE_VARIANTS, formatUniquesTable, runUniquesMatrix, uniqueBonuses, uniqueSetup, uniqueTier } from './uniques.ts'
import { uniqueDef } from '../sim/uniques.ts'

describe('the uniques matrix', () => {
  it('gates the early uniques and the later-zone signatures at the Warden, and the later tiers; the rest is record only', () => {
    const gated = UNIQUE_VARIANTS.filter((entry) => !entry.recordOnly).map((entry) => entry.id)
    expect(gated).toEqual([
      'warden-rootmaw',
      'warden-echo',
      'reaver-colossus',
      'tyrant-reaver',
      'warden-colossus-sig',
      'warden-reaver-sig',
      'warden-tyrant-sig',
      'warden-matriarch-sig',
      'sovereign-grasp',
      'warden-grasp-sig',
      'alpha-striders',
      'hierophant-prism',
      'thane-hauberk',
      'regent-rimebrand',
      'hierophant-striders',
      'thane-striders',
      'regent-reach3',
      'sovereign-striders-sig',
      'sovereign-prism-sig',
      'sovereign-hauberk-sig',
      'sovereign-rimebrand-sig',
      'broodmother-grips',
      'oracle-crown',
      'warlord-charm',
      'queen-eye',
      'oracle-grips',
      'warlord-grips',
      'queen-gloam3',
      'sovereign-grips-sig',
      'sovereign-crown-sig',
      'sovereign-charm-sig',
      'sovereign-eye-sig',
      'bailiff-stride',
      'advocate-vestment',
      'headsman-verdict',
      'arbiter-seal',
      'advocate-stride',
      'headsman-stride',
      'arbiter-assize3',
      'sovereign-stride-sig',
      'sovereign-vestment-sig',
      'sovereign-verdict-sig',
      'sovereign-seal-sig',
    ])
    expect(UNIQUE_VARIANTS.filter((entry) => entry.recordOnly).map((entry) => entry.id)).toContain('matriarch-u-all')
    for (const entry of UNIQUE_VARIANTS) expect(UNIQUE_BASELINE_IDS[entry.zone]).toBe(entry.baseline)
  })

  it("measures Sovereign's Grasp at the capstone prepared tier, the Warden and the Matriarch, and keeps the older u-all rows at six uniques", () => {
    const ids = UNIQUE_VARIANTS.map((entry) => entry.id)
    const grasp = ids.indexOf('sovereign-grasp')
    expect(ids.slice(grasp, grasp + 8)).toEqual(['sovereign-grasp', 'sovereign-grasp-sig', 'sovereign-grasp-mod', 'warden-grasp', 'warden-grasp-sig', 'warden-grasp-mod', 'matriarch-grasp-sig', 'sovereign-u-all'])
    expect(UNIQUE_BASELINE_IDS.sovereign).toBe('sovereign-prepared')
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'warden-u-all')?.uniques).toHaveLength(6)
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'sovereign-u-all')?.uniques).toHaveLength(7)
    const tier = uniqueTier('sovereign', ['sovereigns-grasp'], 'sovereign-grasp')
    expect(tier.modifiers.hands).toBe('nimble')
    expect(tier.level).toBe(40)
    expect(uniqueBonuses(['sovereigns-grasp'], 40)).toEqual({ armorPenetrationBonus: 0.02, magicalPenetrationBonus: 0.02, cooldownReductionBonus: 0.01 })
    expect(uniqueBonuses(['sovereigns-grasp'], 20).armorPenetrationBonus).toBe(0.01)
    const plain = uniqueSetup('warrior', 'sovereign', [], 'p')
    const worn = uniqueSetup('warrior', 'sovereign', ['sovereigns-grasp'], 'w')
    expect(plain.enemies[0]?.defId).toBe('sundered-sovereign')
    expect(worn.hero.statBonuses?.armorPenetrationBonus ?? 0).toBeGreaterThan(plain.hero.statBonuses?.armorPenetrationBonus ?? 0)
  })

  it('swaps each unique modifier into its slot and keeps the other slots', () => {
    const baseline = uniqueTier('warden', [], 'x')
    const all = uniqueTier('warden', UNIQUE_VARIANTS.find((entry) => entry.id === 'warden-u-all')!.uniques, 'warden-u-all')
    expect(all.modifiers.chest).toBe('stalwart')
    expect(all.modifiers.mainHand).toBe('bloodbound')
    expect(all.modifiers.offHand).toBe('kindled')
    expect(all.modifiers.accessory1).toBe('staunch')
    expect(all.modifiers.accessory0).toBe(baseline.modifiers.accessory0)
    for (const id of Object.values(all.modifiers)) if (id !== null) expect(ITEM_MODIFIERS[id]).toBeDefined()
  })

  it('scales a signature down above the tier level and adds the Talisman implicit only for the Matriarch unique', () => {
    const colossus = uniqueBonuses(['tidebound-carapace'], 20)
    expect(colossus.maxHpBonus).toBeCloseTo(0.02 * (20 / 22), 4)
    expect(colossus.physicalStatusResistanceBonus).toBe(1.4)
    expect(uniqueBonuses(['tidebound-carapace'], 30).maxHpBonus).toBe(0.02)
    const matriarch = uniqueBonuses(['briarheart-talisman'], 38)
    expect(matriarch.physicalStatusResistanceBonus).toBe(5)
    expect(matriarch.critDamageBonus).toBeCloseTo(0.038, 4)
    expect(uniqueBonuses(['tidebound-carapace'], 20, 0.5).maxHpBonus).toBeCloseTo(0.01 * (20 / 22), 3)
  })

  it('leaves the Talisman built-in stat out of the signature-only cell', () => {
    const plain = uniqueSetup('warrior', 'warden', [], 'p')
    const signature = uniqueSetup('warrior', 'warden', ['briarheart-talisman'], 's', 1, 'signature')
    const worn = uniqueSetup('warrior', 'warden', ['briarheart-talisman'], 'w')
    expect(signature.hero.statBonuses?.critDamageBonus).toBe(plain.hero.statBonuses?.critDamageBonus)
    expect(signature.hero.statBonuses?.physicalStatusResistanceBonus ?? 0).toBeGreaterThan(plain.hero.statBonuses?.physicalStatusResistanceBonus ?? 0)
    expect(uniqueBonuses(['briarheart-talisman'], 20, 1, false).critDamageBonus).toBeUndefined()
    expect(uniqueBonuses(['briarheart-talisman'], 20).critDamageBonus).toBeCloseTo(0.02, 4)
    expect(worn.hero.statBonuses).toBeDefined()
  })

  it('builds a setup for every class and zone, and the uniques raise the bonuses over the baseline', () => {
    for (const classId of HERO_CLASSES) {
      for (const zone of Object.keys(UNIQUE_BASELINE_IDS) as (keyof typeof UNIQUE_BASELINE_IDS)[]) {
        const plain = uniqueSetup(classId, zone, [], 'p')
        const worn = uniqueSetup(classId, zone, ['rootmaw-treads'], 'w')
        expect(plain.enemies.length).toBeGreaterThan(0)
        expect((worn.hero.statBonuses?.accuracyBonus ?? 0) - (plain.hero.statBonuses?.accuracyBonus ?? 0)).toBeGreaterThan(0)
      }
    }
  })

  it('runs a limited matrix and formats it', () => {
    const rows = runUniquesMatrix(1, 1, ['warrior'], ['warden-colossus'])
    expect(rows.map((row) => row.id)).toEqual(['warden-prepared', 'warden-colossus'])
    expect(formatUniquesTable(rows)).toContain('warden-colossus minus warden-prepared')
    expect(UNIQUE_MATRIX_IDS).toContain('matriarch-u-all')
  }, 180_000)

  it('splits the cells into signature-only and modifier-only halves, with the modifier half always record only', () => {
    const mods = UNIQUE_VARIANTS.filter((entry) => entry.part === 'modifier')
    expect(mods.length).toBeGreaterThan(0)
    for (const mod of mods) {
      const cell = mod.id.replace(/-mod$/, '')
      expect(mod.recordOnly, cell).toBe(true)
      expect(UNIQUE_VARIANTS.find((entry) => entry.id === `${cell}-sig`)?.uniques, cell).toEqual(mod.uniques)
    }
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'warden-u-all-sig')?.recordOnly).toBe(true)
  })

  it('applies only the signature, or only the modifiers, for the diagnostics', () => {
    const plain = uniqueSetup('warrior', 'warden', [], 'p')
    const signature = uniqueSetup('warrior', 'warden', ['tidebound-carapace'], 's', 1, 'signature')
    const modifier = uniqueSetup('warrior', 'warden', ['tidebound-carapace'], 'm', 1, 'modifier')
    const both = uniqueSetup('warrior', 'warden', ['tidebound-carapace'], 'b')
    expect(signature.hero.statBonuses?.physicalStatusResistanceBonus ?? 0).toBeGreaterThan(plain.hero.statBonuses?.physicalStatusResistanceBonus ?? 0)
    expect(modifier.hero.statBonuses?.physicalStatusResistanceBonus).toBe(plain.hero.statBonuses?.physicalStatusResistanceBonus)
    expect(modifier.hero.statBonuses?.maxHpBonus).toBeGreaterThan(plain.hero.statBonuses?.maxHpBonus ?? 0)
    expect(both.hero.statBonuses?.physicalStatusResistanceBonus).toBe(signature.hero.statBonuses?.physicalStatusResistanceBonus)
  })
})

describe('the Reach unique cells (Step 15.7)', () => {
  it('appends the cells after the older ones and keeps the u-all rows at their earlier id lists', () => {
    const ids = UNIQUE_VARIANTS.map((entry) => entry.id)
    const start = ids.indexOf('alpha-striders')
    expect(ids.slice(start, start + 13)).toEqual([
      'alpha-striders',
      'hierophant-prism',
      'thane-hauberk',
      'regent-rimebrand',
      'hierophant-striders',
      'thane-striders',
      'regent-reach3',
      'regent-reach4',
      'warden-reach-sig',
      'sovereign-striders-sig',
      'sovereign-prism-sig',
      'sovereign-hauberk-sig',
      'sovereign-rimebrand-sig',
    ])
    for (const id of ['regent-reach4', 'warden-reach-sig']) expect(UNIQUE_VARIANTS.find((entry) => entry.id === id)?.recordOnly).toBe(true)
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'warden-u-all')?.uniques).toHaveLength(6)
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'sovereign-u-all')?.uniques).toHaveLength(7)
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'regent-reach4')?.uniques).toHaveLength(4)
    for (const entry of UNIQUE_VARIANTS) expect(UNIQUE_BASELINE_IDS[entry.zone]).toBe(entry.baseline)
  })

  it('measures each Reach zone at its fight level, and the fixed modifier equals what the prepared tier already wears', () => {
    const levels = { alpha: 42, hierophant: 45, thane: 46, regent: 50 } as const
    const fights = { alpha: 'rimefang-alpha', hierophant: 'glass-hierophant', thane: 'cairn-thane', regent: 'pale-regent' } as const
    for (const zone of ['alpha', 'hierophant', 'thane', 'regent'] as const) {
      expect(UNIQUE_BASELINE_TIERS[zone]().level).toBe(levels[zone])
      for (const classId of HERO_CLASSES) {
        const plain = uniqueSetup(classId, zone, [], 'p')
        expect(plain.enemies[0]?.defId).toBe(fights[zone])
        expect(plain.hero.level).toBe(levels[zone])
      }
    }
    const all = ['rimefang-striders', 'shiverglass-prism', 'cairnstone-hauberk', 'regents-rimebrand']
    const base = UNIQUE_BASELINE_TIERS.regent()
    expect(uniqueTier('regent', all, 'x').modifiers).toEqual(base.modifiers)
    const plain = uniqueSetup('warrior', 'regent', [], 'p')
    const worn = uniqueSetup('warrior', 'regent', all, 'w')
    expect(worn.hero.statBonuses?.critDamageBonus ?? 0).toBeCloseTo((plain.hero.statBonuses?.critDamageBonus ?? 0) + 0.05, 4)
    expect(worn.hero.statBonuses?.evasionBonus ?? 0).toBeCloseTo((plain.hero.statBonuses?.evasionBonus ?? 0) + 2, 4)
  })

  it('scales the signature alone at the capstone prepared tier by level 40 over the item level', () => {
    const plain = uniqueSetup('warrior', 'sovereign', [], 'p')
    const sig = uniqueSetup('warrior', 'sovereign', ['regents-rimebrand'], 's', 1, 'signature')
    expect(sig.hero.statBonuses?.critDamageBonus ?? 0).toBeCloseTo((plain.hero.statBonuses?.critDamageBonus ?? 0) + 0.04, 4)
  })

  it('runs a limited Reach cell', () => {
    const rows = runUniquesMatrix(1, 1, ['warrior'], ['regent-reach3'])
    expect(rows.map((row) => row.id)).toEqual(['regent-prepared', 'regent-reach3'])
  }, 180_000)
})

describe('the Gloamdeep unique cells (Step 16.5)', () => {
  const zones = ['broodmother', 'oracle', 'warlord', 'queen'] as const
  const gear = ['blightmaw-grips', 'wickless-crown', 'marrowbone-charm', 'hollow-eye']

  it('appends fourteen signature-only cells after the Reach ones, three of them record only', () => {
    const at = UNIQUE_VARIANTS.findIndex((entry) => entry.id === 'broodmother-grips')
    const added = UNIQUE_VARIANTS.slice(at, at + 14)
    expect(added.map((entry) => entry.id)).toEqual([
      'broodmother-grips',
      'oracle-crown',
      'warlord-charm',
      'queen-eye',
      'oracle-grips',
      'warlord-grips',
      'queen-gloam3',
      'sovereign-grips-sig',
      'sovereign-crown-sig',
      'sovereign-charm-sig',
      'sovereign-eye-sig',
      'queen-gloam4',
      'queen-all8',
      'warden-gloam-sig',
    ])
    expect(added.every((entry) => entry.part === 'signature')).toBe(true)
    expect(added.filter((entry) => entry.recordOnly).map((entry) => entry.id)).toEqual(['queen-gloam4', 'queen-all8', 'warden-gloam-sig'])
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'queen-all8')?.uniques).toHaveLength(8)
  })

  it('measures each deep zone at its fight level, against its boss', () => {
    const levels = { broodmother: 52, oracle: 55, warlord: 56, queen: 60 } as const
    const fights = { broodmother: 'blightmaw-broodmother', oracle: 'lantern-oracle', warlord: 'ossuary-warlord', queen: 'lightless-queen' } as const
    for (const zone of zones) {
      expect(UNIQUE_BASELINE_TIERS[zone]().level).toBe(levels[zone])
      for (const classId of HERO_CLASSES) {
        const plain = uniqueSetup(classId, zone, [], 'p')
        expect(plain.enemies[0]?.defId).toBe(fights[zone])
        expect(plain.hero.level).toBe(levels[zone])
      }
    }
  })

  it('gives each unique a fixed modifier the deep prepared tier already wears in that slot', () => {
    const tier = UNIQUE_BASELINE_TIERS.queen()
    for (const id of gear) {
      const def = uniqueDef(id)!
      const worn = def.slot === 'accessory' ? [tier.modifiers.accessory0, tier.modifiers.accessory1] : [tier.modifiers[def.slot]]
      expect(worn, id).toContain(def.modifier)
    }
  })

  it('runs a limited deep cell', () => {
    const rows = runUniquesMatrix(1, 1, ['warrior'], ['queen-gloam3'])
    expect(rows.map((row) => row.id)).toEqual(['queen-prepared', 'queen-gloam3'])
  }, 180_000)
})

describe('the Assize unique cells (Step 17.5)', () => {
  const zones = ['bailiff', 'advocate', 'headsman', 'arbiter'] as const

  it('appends fourteen signature-only cells at the end, three of them record only', () => {
    const added = UNIQUE_VARIANTS.slice(-14)
    expect(added.map((entry) => entry.id)).toEqual([
      'bailiff-stride',
      'advocate-vestment',
      'headsman-verdict',
      'arbiter-seal',
      'advocate-stride',
      'headsman-stride',
      'arbiter-assize3',
      'sovereign-stride-sig',
      'sovereign-vestment-sig',
      'sovereign-verdict-sig',
      'sovereign-seal-sig',
      'arbiter-assize4',
      'arbiter-eight',
      'warden-assize-sig',
    ])
    expect(added.every((entry) => entry.part === 'signature')).toBe(true)
    expect(added.filter((entry) => entry.recordOnly).map((entry) => entry.id)).toEqual(['arbiter-assize4', 'arbiter-eight', 'warden-assize-sig'])
    expect(UNIQUE_VARIANTS.find((entry) => entry.id === 'arbiter-eight')?.uniques).toHaveLength(8)
  })

  it('measures each Assize zone at its fight level, against its foe, with the hold stack', () => {
    const levels = { bailiff: 62, advocate: 65, headsman: 66, arbiter: 70 } as const
    const fights = { bailiff: 'brazen-bailiff', advocate: 'quiet-advocate', headsman: 'foundry-headsman', arbiter: 'last-arbiter' } as const
    for (const zone of zones) {
      expect(UNIQUE_BASELINE_TIERS[zone]().level).toBe(levels[zone])
      for (const classId of HERO_CLASSES) {
        const plain = uniqueSetup(classId, zone, [], 'p')
        expect(plain.enemies[0]?.defId).toBe(fights[zone])
        expect(plain.hero.level).toBe(levels[zone])
        expect(plain.hero.ruleStacks?.[0]?.id).toBe('hold')
      }
    }
  })

  it('gives each unique a fixed modifier the Assize prepared tier already wears in that slot', () => {
    const tier = UNIQUE_BASELINE_TIERS.arbiter()
    for (const id of ['bailiffs-stride', 'hushbound-vestment', 'headsmans-verdict', 'arbiters-seal']) {
      const def = uniqueDef(id)!
      expect(tier.modifiers[def.slot as 'feet'], id).toBe(def.modifier)
    }
  })

  it('runs a limited Assize cell', () => {
    const rows = runUniquesMatrix(1, 1, ['warrior'], ['arbiter-assize3'])
    expect(rows.map((row) => row.id)).toEqual(['arbiter-prepared', 'arbiter-assize3'])
  }, 180_000)
})
