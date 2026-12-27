import { describe, expect, it } from 'vitest'

import { ITEM_MODIFIERS, MODIFIER_STACK_CAP, emptyEquipment, gearBonusesFor, modifierFits, slotsFor, statBonusesFor, type BaseLookup, type ItemBase, type ItemInstance } from './economy.ts'
import { UNIQUE_ITEMS, uniqueDef, uniqueScale, uniqueSignature, uniqueSignatureText } from './uniques.ts'

const bases: { [id: string]: ItemBase } = {
  boots: { id: 'boots', name: 'Boots', type: 'armor', slot: 'feet', category: 'light' },
  helm: { id: 'helm', name: 'Helm', type: 'armor', slot: 'head', category: 'light' },
  sword: { id: 'sword', name: 'Sword', type: 'weapon', weaponKind: 'oneHanded' },
  shield: { id: 'shield', name: 'Shield', type: 'offHand', offHandKind: 'shield' },
  chest: { id: 'chest', name: 'Chest', type: 'armor', slot: 'chest', category: 'light' },
  talisman: { id: 'talisman', name: 'Talisman', type: 'accessory' },
}
const lookup: BaseLookup = (id) => bases[id]

function unique(id: string, itemLevel: number, baseId = 'boots', extra: Partial<ItemInstance> = {}): ItemInstance {
  const def = uniqueDef(id)!
  return { id: `u-${id}`, baseId, itemLevel, quality: 1.1, durability: 100, maxDurability: 100, modifiers: [def.modifier], uniqueId: id, ...extra }
}

describe('unique table', () => {
  it('has nineteen rows with distinct ids and enemies, seven slots shared by the later uniques, and a fixed modifier that unlocks at the item level', () => {
    expect(UNIQUE_ITEMS).toHaveLength(19)
    // Step 15.7: the four Reach uniques share a slot with an older unique (all seven slots were taken), so the slots are not distinct any more.
    expect(new Set(UNIQUE_ITEMS.map((def) => def.slot)).size).toBe(7)
    expect(new Set(UNIQUE_ITEMS.map((def) => def.id)).size).toBe(19)
    expect(new Set(UNIQUE_ITEMS.map((def) => def.enemyId)).size).toBe(19)
    expect(UNIQUE_ITEMS[6]?.id).toBe('sovereigns-grasp')
    expect(UNIQUE_ITEMS[6]?.enemyId).toBe('sundered-sovereign')
    expect(UNIQUE_ITEMS.slice(7, 11).map((def) => def.id)).toEqual(['rimefang-striders', 'shiverglass-prism', 'cairnstone-hauberk', 'regents-rimebrand'])
    expect(UNIQUE_ITEMS.slice(11, 15).map((def) => def.id)).toEqual(['blightmaw-grips', 'wickless-crown', 'marrowbone-charm', 'hollow-eye'])
    expect(UNIQUE_ITEMS.slice(15).map((def) => def.id)).toEqual(['bailiffs-stride', 'hushbound-vestment', 'headsmans-verdict', 'arbiters-seal'])
    for (const def of UNIQUE_ITEMS) {
      const modifier = ITEM_MODIFIERS[def.modifier]!
      expect(modifier.minLevel).toBeLessThanOrEqual(def.itemLevel)
      expect(Object.keys(def.signature).length).toBeGreaterThan(0)
      expect(def.signatureText.length).toBeGreaterThan(0)
    }
  })
})

describe("Sovereign's Grasp (Step 15.0)", () => {
  const gloves: ItemBase = { id: 'gloves', name: 'Gloves', type: 'armor', slot: 'hands', category: 'light' }

  it('is the hands unique at level 40 with Nimble, which fits hands and is unlocked at that level', () => {
    const def = uniqueDef('sovereigns-grasp')!
    expect(def.slot).toBe('hands')
    expect(def.itemLevel).toBe(40)
    expect(def.modifier).toBe('nimble')
    expect(modifierFits(ITEM_MODIFIERS.nimble!, gloves)).toBe(true)
    expect(ITEM_MODIFIERS.nimble!.minLevel).toBeLessThanOrEqual(def.itemLevel)
  })

  it('has the Sunder signature at full strength at level 40 and half strength at level 20', () => {
    const grasp = unique('sovereigns-grasp', 40, 'gloves')
    expect(uniqueSignature(grasp)).toEqual({ armorPenetrationBonus: 0.02, magicalPenetrationBonus: 0.02, cooldownReductionBonus: 0.01 })
    expect(uniqueSignatureText(grasp)).toBe('+2 points armor and magical penetration, +1 point cooldown reduction')
    const heirloom = unique('sovereigns-grasp', 20, 'gloves')
    expect(uniqueScale(heirloom)).toBe(0.5)
    expect(uniqueSignature(heirloom)).toEqual({ armorPenetrationBonus: 0.01, magicalPenetrationBonus: 0.01, cooldownReductionBonus: 0.005 })
    expect(uniqueSignatureText(heirloom)).toBe('+1 points armor and magical penetration, +0.5 point cooldown reduction')
  })
})

describe('uniqueSignature', () => {
  it('is the full signature at the table level and above, whatever the quality, rank or temper', () => {
    const treads = unique('rootmaw-treads', 14)
    expect(uniqueSignature(treads)).toEqual({ evasionBonus: 1.5, accuracyBonus: 1.5 })
    expect(uniqueSignature({ ...treads, itemLevel: 30, quality: 0.9, modifierRanks: [3], modifierTempers: [5] })).toEqual({ evasionBonus: 1.5, accuracyBonus: 1.5 })
    expect(uniqueScale({ ...treads, itemLevel: 30 })).toBe(1)
  })

  it('scales by item level over table level and rounds flat keys to one decimal and fractions to four', () => {
    const treads = unique('rootmaw-treads', 7)
    expect(uniqueSignature(treads)).toEqual({ evasionBonus: 0.8, accuracyBonus: 0.8 })
    const fang = unique('hollowmaw-fang', 20, 'sword')
    expect(uniqueSignature(fang)).toEqual({ critChanceBonus: 0.0077, critDamageBonus: 0.0577 })
    expect(uniqueSignatureText(fang)).toBe('+0.8 point critical chance, +5.8 points critical damage')
    expect(uniqueSignatureText(treads)).toBe('+0.8 Evasion, +0.8 Accuracy')
  })

  it('is empty for a plain item or an unknown id', () => {
    const plain: ItemInstance = { id: 'p', baseId: 'boots', itemLevel: 14, quality: 1, durability: 100, maxDurability: 100, modifiers: [] }
    expect(uniqueSignature(plain)).toEqual({})
    expect(uniqueSignature({ ...plain, uniqueId: 'not-a-unique' })).toEqual({})
    expect(uniqueSignatureText({ ...plain, uniqueId: 'not-a-unique' })).toBe('')
    expect(uniqueScale({ ...plain, uniqueId: 'not-a-unique' })).toBe(0)
  })
})

describe('gearBonusesFor with uniques', () => {
  it('adds the signature of a worn unique on top of its modifier', () => {
    const equipment = emptyEquipment()
    equipment.feet = unique('rootmaw-treads', 14)
    expect(gearBonusesFor(equipment, lookup)).toEqual({ evasionBonus: 4.5, accuracyBonus: 1.5 })
  })

  it('is unchanged without a uniqueId and ignores an unknown one', () => {
    const equipment = emptyEquipment()
    equipment.feet = unique('rootmaw-treads', 14, 'boots', { uniqueId: undefined })
    delete equipment.feet.uniqueId
    expect(gearBonusesFor(equipment, lookup)).toEqual(statBonusesFor(equipment))
    equipment.feet = { ...equipment.feet, uniqueId: 'nope' }
    expect(gearBonusesFor(equipment, lookup)).toEqual(statBonusesFor(equipment))
  })

  it('has no stack cap on the signature, while the fixed modifier counts to the cap', () => {
    const equipment = emptyEquipment()
    equipment.feet = unique('rootmaw-treads', 14)
    // Two more Nimble pieces: the modifier stops counting after the cap, the signature still adds.
    equipment.hands = { id: 'h', baseId: 'boots', itemLevel: 10, quality: 1, durability: 100, maxDurability: 100, modifiers: ['nimble'] }
    equipment.head = { id: 'h2', baseId: 'helm', itemLevel: 10, quality: 1, durability: 100, maxDurability: 100, modifiers: ['nimble'] }
    expect(MODIFIER_STACK_CAP).toBe(2)
    expect(statBonusesFor(equipment).evasionBonus).toBe(6)
    expect(gearBonusesFor(equipment, lookup).evasionBonus).toBe(7.5)
  })

  it('counts a signature at its scaled strength for an item below the table level', () => {
    const equipment = emptyEquipment()
    equipment.chest = unique('tidebound-carapace', 11, 'chest')
    expect(gearBonusesFor(equipment, lookup).maxHpBonus).toBeCloseTo(0.06 + 0.01, 10)
    expect(gearBonusesFor(equipment, lookup).physicalStatusResistanceBonus).toBe(0.8)
  })

  it('works in the accessory slot', () => {
    const equipment = emptyEquipment()
    equipment.accessory1 = unique('briarheart-talisman', 38, 'talisman')
    const total = gearBonusesFor(equipment, lookup)
    expect(total.physicalStatusResistanceBonus).toBe(15)
    expect(total.maxHpBonus).toBe(0.015)
    expect(slotsFor(bases.talisman!)).toContain('accessory1')
    expect(modifierFits(ITEM_MODIFIERS.staunch!, bases.talisman!)).toBe(true)
  })
})

describe('Reach uniques (Step 15.7)', () => {
  const feet: ItemBase = { id: 'boots', name: 'Boots', type: 'armor', slot: 'feet', category: 'light' }
  const rows = [
    ['rimefang-striders', 'rimefang-alpha', 'feet', 43, 'emberward'],
    ['shiverglass-prism', 'glass-hierophant', 'offHand', 46, 'precise'],
    ['cairnstone-hauberk', 'cairn-thane', 'chest', 47, 'stalwart'],
    ['regents-rimebrand', 'pale-regent', 'mainHand', 50, 'bloodbound'],
  ] as const

  it('has the four rows with their source, slot, item level and fixed modifier, which fits and is unlocked', () => {
    for (const [id, enemyId, slot, itemLevel, modifier] of rows) {
      const def = uniqueDef(id)!
      expect([def.enemyId, def.slot, def.itemLevel, def.modifier]).toEqual([enemyId, slot, itemLevel, modifier])
      expect(ITEM_MODIFIERS[modifier]!.minLevel).toBeLessThanOrEqual(itemLevel)
    }
    expect(modifierFits(ITEM_MODIFIERS.emberward!, feet)).toBe(true)
  })

  it('has the signatures at full strength at the table level', () => {
    expect(uniqueSignature(unique('rimefang-striders', 43))).toEqual({ evasionBonus: 2, magicalStatusResistanceBonus: 5 })
    expect(uniqueSignature(unique('shiverglass-prism', 46, 'shield'))).toEqual({ magicalPenetrationBonus: 0.02 })
    expect(uniqueSignature(unique('cairnstone-hauberk', 47, 'chest'))).toEqual({ armorPenetrationBonus: 0.03, physicalStatusResistanceBonus: 5 })
    expect(uniqueSignature(unique('regents-rimebrand', 50, 'sword'))).toEqual({ critChanceBonus: 0.01, critDamageBonus: 0.05 })
    expect(uniqueSignatureText(unique('regents-rimebrand', 50, 'sword'))).toBe('+1 point critical chance, +5 points critical damage')
  })

  it('keeps a fraction of the signature below the table level', () => {
    expect(uniqueScale(unique('regents-rimebrand', 25, 'sword'))).toBe(0.5)
    expect(uniqueSignature(unique('regents-rimebrand', 25, 'sword'))).toEqual({ critChanceBonus: 0.005, critDamageBonus: 0.025 })
  })
})

describe('Gloamdeep uniques (Step 16.5)', () => {
  const rows = [
    ['blightmaw-grips', 'blightmaw-broodmother', 'hands', undefined, 53, 'staunch'],
    ['wickless-crown', 'lantern-oracle', 'head', undefined, 56, 'stalwart'],
    ['marrowbone-charm', 'ossuary-warlord', 'accessory', 'accessory-amulet', 57, 'quick'],
    ['hollow-eye', 'lightless-queen', 'accessory', 'accessory-talisman', 60, 'vicious'],
  ] as const

  it('has the four rows with their source, slot, base, item level and fixed modifier, which is unlocked', () => {
    for (const [id, enemyId, slot, baseId, itemLevel, modifier] of rows) {
      const def = uniqueDef(id)!
      expect([def.enemyId, def.slot, def.baseId, def.itemLevel, def.modifier]).toEqual([enemyId, slot, baseId, itemLevel, modifier])
      expect(ITEM_MODIFIERS[modifier]!.minLevel).toBeLessThanOrEqual(itemLevel)
    }
  })

  it('has the signatures at full strength at the table level', () => {
    expect(uniqueSignature(unique('blightmaw-grips', 53))).toEqual({ physicalStatusResistanceBonus: 2, maxHpBonus: 0.0025 })
    expect(uniqueSignature(unique('wickless-crown', 56))).toEqual({ maxHpBonus: 0.01, magicalStatusResistanceBonus: 2.5 })
    expect(uniqueSignature(unique('marrowbone-charm', 57, 'talisman'))).toEqual({ evasionBonus: 2, accuracyBonus: 2 })
    expect(uniqueSignature(unique('hollow-eye', 60, 'talisman'))).toEqual({ armorPenetrationBonus: 0.02, magicalPenetrationBonus: 0.02 })
    expect(uniqueSignatureText(unique('hollow-eye', 60, 'talisman'))).toBe('+2 points armor and magical penetration')
  })

  it('keeps half the signature at half the table level', () => {
    expect(uniqueScale(unique('wickless-crown', 28))).toBe(0.5)
    expect(uniqueSignature(unique('wickless-crown', 28))).toEqual({ maxHpBonus: 0.005, magicalStatusResistanceBonus: 1.3 })
    expect(uniqueSignature(unique('hollow-eye', 30, 'talisman'))).toEqual({ armorPenetrationBonus: 0.01, magicalPenetrationBonus: 0.01 })
  })
})

describe('Assize uniques (Step 17.5)', () => {
  const rows = [
    ['bailiffs-stride', 'brazen-bailiff', 'feet', 64, 'ironbound'],
    ['hushbound-vestment', 'quiet-advocate', 'chest', 67, 'stalwart'],
    ['headsmans-verdict', 'foundry-headsman', 'mainHand', 68, 'bloodbound'],
    ['arbiters-seal', 'last-arbiter', 'offHand', 70, 'precise'],
  ] as const

  it('has the four rows with their source, slot, item level and fixed modifier, which is unlocked', () => {
    for (const [id, enemyId, slot, itemLevel, modifier] of rows) {
      const def = uniqueDef(id)!
      expect([def.enemyId, def.slot, def.baseId, def.itemLevel, def.modifier]).toEqual([enemyId, slot, undefined, itemLevel, modifier])
      expect(ITEM_MODIFIERS[modifier]!.minLevel).toBeLessThanOrEqual(itemLevel)
    }
  })

  it('has the signatures at full strength at the table level', () => {
    expect(uniqueSignature(unique('bailiffs-stride', 64))).toEqual({ evasionBonus: 1, maxHpBonus: 0.005 })
    expect(uniqueSignature(unique('hushbound-vestment', 67, 'chest'))).toEqual({ maxHpBonus: 0.0075, magicalStatusResistanceBonus: 2.5 })
    expect(uniqueSignature(unique('headsmans-verdict', 68, 'sword'))).toEqual({ accuracyBonus: 1, critDamageBonus: 0.025 })
    expect(uniqueSignature(unique('arbiters-seal', 70, 'shield'))).toEqual({ cooldownReductionBonus: 0.005, armorPenetrationBonus: 0.01, magicalPenetrationBonus: 0.01 })
  })

  it('keeps half the signature at half the table level', () => {
    expect(uniqueScale(unique('bailiffs-stride', 32))).toBe(0.5)
    expect(uniqueSignature(unique('bailiffs-stride', 32))).toEqual({ evasionBonus: 0.5, maxHpBonus: 0.0025 })
    expect(uniqueSignature(unique('arbiters-seal', 35, 'shield'))).toEqual({ cooldownReductionBonus: 0.0025, armorPenetrationBonus: 0.005, magicalPenetrationBonus: 0.005 })
  })
})
