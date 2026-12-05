import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import type { HeroRace } from '../sim/progression.ts'
import type { Attributes, HeroGear, HeroStatInput } from '../sim/stats.ts'

import { referenceGear } from './gear.ts'

/** Racial base attributes. Order: Strength, Vitality, Agility, Intellect, Spirit. */
export const racialStartingAttributes: Record<HeroRace, Attributes> = {
  human: { strength: 10, vitality: 10, agility: 10, intellect: 10, spirit: 10 },
  elf: { strength: 8, vitality: 9, agility: 12, intellect: 12, spirit: 9 },
  beastfolk: { strength: 13, vitality: 13, agility: 9, intellect: 7, spirit: 8 },
  undead: { strength: 8, vitality: 9, agility: 13, intellect: 11, spirit: 9 },
  dwarf: { strength: 11, vitality: 14, agility: 7, intellect: 9, spirit: 9 },
}

// Human level-20 reference heroes: attributes plus gear. No passive nodes or consumables.

/** Tie order for leftover attribute points: STR, VIT, AGI, INT, SPI. */
const ATTRIBUTE_KEYS = ['strength', 'vitality', 'agility', 'intellect', 'spirit'] as const

function describeValue(value: unknown): string {
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN'
  if (typeof value === 'string') return JSON.stringify(value)
  return String(value)
}

function assertHeroLevel(level: number): void {
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1) {
    throw new Error(`hero level must be a positive integer, received ${describeValue(level)}`)
  }
}

function assertHeroClass(classId: string): asserts classId is HeroClass {
  if (!(HERO_CLASSES as readonly string[]).includes(classId)) {
    throw new Error(`unknown hero class ${describeValue(classId)}`)
  }
}

/** Positive-integer division. Adjusts when a float quotient is a hair off an integer boundary. */
function floorDiv(numerator: number, denominator: number): { quotient: number; remainder: number } {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new Error(`cannot split attributes with ${describeValue(numerator)} / ${describeValue(denominator)}`)
  }
  let quotient = Math.floor(numerator / denominator)
  let remainder = numerator - quotient * denominator
  while (remainder < 0) {
    quotient -= 1
    remainder += denominator
  }
  while (remainder >= denominator) {
    quotient += 1
    remainder -= denominator
  }
  return { quotient, remainder }
}

/**
 * Level L has 50 + 2 × (L − 1) points, split in the level-20 proportions.
 * Each share is floored, then leftover points go one at a time to the largest remainder.
 */
export function splitReferenceAttributes(template: Attributes, level: number): Attributes {
  assertHeroLevel(level)
  const budget = 50 + 2 * (level - 1)
  if (!Number.isSafeInteger(budget)) {
    throw new Error(`attribute budget is outside the safe integer range at level ${level}`)
  }
  let templateTotal = 0
  for (const key of ATTRIBUTE_KEYS) {
    const points = template[key]
    if (typeof points !== 'number' || !Number.isInteger(points) || points < 0) {
      throw new Error(`template ${key} must be an integer of at least 0, received ${describeValue(points)}`)
    }
    templateTotal += points
  }
  if (templateTotal <= 0) throw new Error('level-20 attributes must sum to a positive total')

  const shares = ATTRIBUTE_KEYS.map((key) => {
    const product = budget * template[key]
    if (!Number.isSafeInteger(product)) {
      throw new Error(`attribute product is outside the safe integer range at level ${level}`)
    }
    const divided = floorDiv(product, templateTotal)
    return { key, points: divided.quotient, remainder: divided.remainder }
  })
  let used = 0
  for (const share of shares) used += share.points
  let leftover = budget - used
  if (leftover < 0) throw new Error(`attribute split assigned ${used} points from a budget of ${budget}`)
  const order = [...shares].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder
    return ATTRIBUTE_KEYS.indexOf(a.key) - ATTRIBUTE_KEYS.indexOf(b.key)
  })
  for (const share of order) {
    if (leftover <= 0) break
    share.points += 1
    leftover -= 1
  }
  if (leftover !== 0) throw new Error(`attribute split left ${leftover} points unassigned`)

  const attributes: Attributes = { strength: 0, vitality: 0, agility: 0, intellect: 0, spirit: 0 }
  for (const share of shares) attributes[share.key] = share.points
  return attributes
}

function scalePiece<T extends { itemLevel: number; quality: number }>(piece: T, level: number): T {
  return { ...piece, itemLevel: level, quality: 1 }
}

/** Same slots as the level-20 reference set. Item level L, quality 100%, no modifiers. */
function gearAtLevel(gear: HeroGear, level: number): HeroGear {
  const offHand = gear.offHand === null ? null : scalePiece(gear.offHand, level)
  return {
    mainHand: scalePiece(gear.mainHand, level),
    offHand,
    head: scalePiece(gear.head, level),
    chest: scalePiece(gear.chest, level),
    hands: scalePiece(gear.hands, level),
    feet: scalePiece(gear.feet, level),
    accessories: [scalePiece(gear.accessories[0], level), scalePiece(gear.accessories[1], level)],
  }
}

export type ReferenceHero = HeroStatInput & {
  id: string
  race: 'human'
}

const accessories = [referenceGear.accessoryA, referenceGear.accessoryB] as const

function hero(
  id: string,
  classId: HeroClass,
  attributes: ReferenceHero['attributes'],
  gear: ReferenceHero['gear'],
): ReferenceHero {
  return { id, race: 'human', level: 20, classId, attributes, gear }
}

export const referenceHeroes = {
  warrior: hero('ref-human-warrior', 'warrior', {
    strength: 24,
    vitality: 22,
    agility: 16,
    intellect: 10,
    spirit: 16,
  }, {
    mainHand: referenceGear.oneHanded,
    offHand: referenceGear.shield,
    head: referenceGear.heavyHead,
    chest: referenceGear.heavyChest,
    hands: referenceGear.heavyHands,
    feet: referenceGear.heavyFeet,
    accessories,
  }),
  assassin: hero('ref-human-assassin', 'assassin', {
    strength: 18,
    vitality: 16,
    agility: 30,
    intellect: 14,
    spirit: 10,
  }, {
    mainHand: referenceGear.dagger,
    offHand: referenceGear.offHandDagger,
    head: referenceGear.lightHead,
    chest: referenceGear.lightChest,
    hands: referenceGear.lightHands,
    feet: referenceGear.lightFeet,
    accessories,
  }),
  ranger: hero('ref-human-ranger', 'ranger', {
    strength: 22,
    vitality: 18,
    agility: 28,
    intellect: 10,
    spirit: 10,
  }, {
    mainHand: referenceGear.bow,
    offHand: referenceGear.quiver,
    head: referenceGear.mediumHead,
    chest: referenceGear.mediumChest,
    hands: referenceGear.mediumHands,
    feet: referenceGear.mediumFeet,
    accessories,
  }),
  mage: hero('ref-human-mage', 'mage', {
    strength: 10,
    vitality: 16,
    agility: 16,
    intellect: 34,
    spirit: 12,
  }, {
    mainHand: referenceGear.caster,
    offHand: referenceGear.focus,
    head: referenceGear.clothHead,
    chest: referenceGear.clothChest,
    hands: referenceGear.clothHands,
    feet: referenceGear.clothFeet,
    accessories,
  }),
  cleric: hero('ref-human-cleric', 'cleric', {
    strength: 10,
    vitality: 22,
    agility: 14,
    intellect: 20,
    spirit: 22,
  }, {
    mainHand: referenceGear.caster,
    offHand: referenceGear.shield,
    head: referenceGear.mediumHead,
    chest: referenceGear.mediumChest,
    hands: referenceGear.mediumHands,
    feet: referenceGear.mediumFeet,
    accessories,
  }),
  spellblade: hero('ref-human-spellblade', 'spellblade', {
    strength: 24,
    vitality: 18,
    agility: 12,
    intellect: 24,
    spirit: 10,
  }, {
    mainHand: referenceGear.oneHanded,
    offHand: referenceGear.focus,
    head: referenceGear.mediumHead,
    chest: referenceGear.mediumChest,
    hands: referenceGear.mediumHands,
    feet: referenceGear.mediumFeet,
    accessories,
  }),
} satisfies Record<HeroClass, ReferenceHero>

/** Human reference hero at level L. Level 20 reproduces the published §9 hero. */
export function referenceHeroAtLevel(classId: HeroClass, level: number): ReferenceHero {
  assertHeroClass(classId)
  assertHeroLevel(level)
  const published = referenceHeroes[classId]
  const attributes = splitReferenceAttributes(published.attributes, level)
  if (level === published.level) {
    for (const key of ATTRIBUTE_KEYS) {
      if (attributes[key] !== published.attributes[key]) {
        throw new Error(
          `level-${level} ${classId} ${key} is ${attributes[key]}, expected ${published.attributes[key]}`,
        )
      }
    }
  }
  const gear = level === published.level ? published.gear : gearAtLevel(published.gear, level)
  const hero: ReferenceHero = {
    id: published.id,
    race: 'human',
    level,
    classId,
    attributes,
    gear,
  }
  return hero
}

export type Identity = {
  name: string
  /** One line for the picker: what makes this race or class play differently. */
  summary: string
  /** The core meter or trait, named so the two choices can be told apart at a glance. */
  core: string
}

/** Race identity text for hero creation (§4). The core mechanic is on from creation. */
export const raceIdentity: Record<HeroRace, Identity> = {
  human: {
    name: 'Human',
    summary: 'Adaptable and quick to learn. The branch bends the class web into custom routes.',
    core: '+5% ordinary XP. Even starting attributes (10 each).',
  },
  elf: {
    name: 'Elf',
    summary: 'Precise and controlled. Successful actions build Focus, which narrows damage variance.',
    core: 'Focus 0-100: +10 per successful action, lost with HP damage; raises the minimum roll and resource gain.',
  },
  beastfolk: {
    name: 'Beastfolk',
    summary: 'Tough and stronger the longer an expedition runs. Victories build Ferocity tiers.',
    core: 'Ferocity 0-6 in three tiers: +5% Power and 3% damage reduction each. Strength and Vitality lead.',
  },
  undead: {
    name: 'Undead',
    summary: 'Patient and relentless. Three actions without direct HP damage charge a powerful strike.',
    core: 'Stillness: after 3 undamaged actions the next attack gains +20 Accuracy, +10% damage, a higher minimum roll.',
  },
  dwarf: {
    name: 'Dwarf',
    summary: 'Stubborn and hard to wear down. Every hit taken builds Grit, which blunts the next one.',
    core: 'Grit 0-100: each 1% of max HP lost to a direct hit gives 0.75 (up to 6 per hit); each Grit cuts direct damage taken by 0.03%. Starts at 0 each fight.',
  },
}

/** Class identity text for hero creation (§4). */
export const classIdentity: Record<HeroClass, Identity> = {
  warrior: {
    name: 'Warrior',
    summary: 'Front-line fighter who turns damage taken and dealt into heavy blows.',
    core: 'Fury 0-100: hits and lost HP build it, held Fury adds up to +25% physical damage, spent on strong attacks.',
  },
  assassin: {
    name: 'Assassin',
    summary: 'Agile duelist who marks a target, stacks poison, and executes.',
    core: 'Advantage 0-5: crits, evasion, and Mark builds stacks; Execute spends them. Life steal from gear heals at 30% strength.',
  },
  ranger: {
    name: 'Ranger',
    summary: 'Ranged specialist who prepares aimed shots, traps, and special arrows on the road.',
    core: 'Readiness 0-100: fills while travelling, spent on aimed shots and traps; special arrows in a quiver.',
  },
  mage: {
    name: 'Mage',
    summary: 'Spellcaster with fire, frost, and lightning, paced by a Mana pool.',
    core: 'Mana 100: regenerates in and out of combat; Arcane Bolt is the cheap fallback.',
  },
  cleric: {
    name: 'Cleric',
    summary: 'Vow-bound healer and smiter who protects the party of one.',
    core: 'Faith 0-100 from one chosen vow (Zeal, Endurance, or Temperance), spent on heals, wards, and Judgment.',
  },
  spellblade: {
    name: 'Spellblade',
    summary: 'Melee fighter who weaves spells into sword strikes and wards off hits with magic.',
    core: 'Resonance 0-100: weapon hits build it, spells spend it and Imbue your next 2 weapon hits with magic.',
  },
}
