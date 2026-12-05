import type { ClassAction, CombatHero, SkillDef, SkillEffect } from '../types.ts'

export const NODE_RUNIC_STRIKE = 'spellblade-runic-strike'
export const NODE_KEEN_EDGE = 'spellblade-keen-edge'
export const NODE_SUNDERING_RUNE = 'spellblade-sundering-rune'
export const NODE_FOLLOW_THROUGH = 'spellblade-follow-through'
export const NODE_TWIN_EDGE = 'spellblade-twin-edge'
export const NODE_ARCANE_EDGE = 'spellblade-arcane-edge'
export const NODE_FROST_BRAND = 'spellblade-frost-brand'
export const NODE_FLAME_BRAND = 'spellblade-flame-brand'
export const NODE_SPELL_ECHO = 'spellblade-spell-echo'
export const NODE_SPELLSURGE = 'spellblade-spellsurge'
export const NODE_SPELL_PARRY = 'spellblade-spell-parry'
export const NODE_WARDING_RUNE = 'spellblade-warding-rune'
export const NODE_BLADE_WARD = 'spellblade-blade-ward'
export const NODE_RESONANT_GUARD = 'spellblade-resonant-guard'
export const NODE_ARCANE_BULWARK = 'spellblade-arcane-bulwark'

export const RUNIC_STRIKE_ID = 'runic-strike'
export const ARCANE_EDGE_ID = 'arcane-edge'
export const SUNDERING_RUNE_ID = 'sundering-rune'
export const FROST_BRAND_ID = 'frost-brand'
export const FLAME_BRAND_ID = 'flame-brand'
export const SPELL_PARRY_ID = 'spell-parry'
export const BLADE_WARD_ID = 'blade-ward'
export const RIDER_ID = 'imbue-rider'

/** Tags that split the kit: a weapon action builds Resonance and spends Imbue, a spell does the reverse. */
export const SPELL_TAG = 'spell'
export const WEAPON_TAG = 'weapon'

/** Class state: Imbue charges left and the element the last Imbuing spell chose. */
export const STATE_IMBUE = 'imbueCharges'
export const STATE_IMBUE_ELEMENT = 'imbueElement'
/** True from the moment a free Spellsurge spell is chosen until it resolves. */
export const STATE_SURGE = 'spellsurgeActive'

export const RESONANCE_MAXIMUM = 100
/** Base Resonance per weapon action that deals HP damage (GAME_DESIGN "Sixth class: Spellblade", range 8-15). */
export const RESONANCE_PER_WEAPON_HIT = 20
export const RUNIC_STRIKE_EXTRA_RESONANCE = 8
export const IMBUE_CHARGES = 3
export const TWIN_EDGE_CHARGES = 4
/** Rider damage as a share of Magical Power (range 20-45%). */
export const RIDER_COEFFICIENT = 1.2
export const RIDER_BURN_TICK = 0.1
export const KEEN_EDGE_FACTOR = 1.1
export const FOLLOW_THROUGH_REFUND = 5
export const SPELL_ECHO_FACTOR = 0.8
export const SPELLSURGE_DAMAGE = 1.4
export const BULWARK_REDUCTION = 0.9
export const GUARD_FRACTION = 0.25
export const GUARD_SECONDS = 6

export const RUNIC_STRIKE_NODE_COEFFICIENT = 2.1
export const RUNIC_STRIKE_NODE_COOLDOWN = 2.5
export const ARCANE_EDGE_NODE_COEFFICIENT = 2.475
export const SPELL_PARRY_NODE_COEFFICIENT = 0.8
export const WARDING_RUNE_FACTOR = 1.15

export type Element = 'frost' | 'fire' | ''

export function hasNode(hero: Pick<CombatHero, 'allocatedNodeIds'>, id: string): boolean {
  return hero.allocatedNodeIds.includes(id)
}

export function isSpellblade(hero: Pick<CombatHero, 'classId'>): boolean {
  return hero.classId === 'spellblade'
}

export function isSpell(skill: SkillDef): boolean {
  return skill.tags.includes(SPELL_TAG)
}

export function isWeaponSkill(skill: SkillDef): boolean {
  return skill.tags.includes(WEAPON_TAG)
}

/** A basic attack or a weapon skill. Spells and the rider are not weapon actions. */
export function isWeaponAction(action: ClassAction): boolean {
  return action.kind === 'basicAttack' || isWeaponSkill(action.skill)
}

export function setState(hero: CombatHero, key: string, value: number | string | boolean | null): void {
  if (value === null) {
    if (hero.classState[key] === undefined) return
    const next: CombatHero['classState'] = {}
    for (const existing of Object.keys(hero.classState)) {
      if (existing === key) continue
      const kept = hero.classState[existing]
      if (kept !== undefined) next[existing] = kept
    }
    hero.classState = next
    return
  }
  hero.classState = { ...hero.classState, [key]: value }
}

export function imbueCharges(hero: CombatHero): number {
  const value = hero.classState[STATE_IMBUE]
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

export function imbueElement(hero: CombatHero): Element {
  const value = hero.classState[STATE_IMBUE_ELEMENT]
  return value === 'frost' || value === 'fire' ? value : ''
}

export function chargesPerImbue(hero: CombatHero): number {
  return hasNode(hero, NODE_TWIN_EDGE) ? TWIN_EDGE_CHARGES : IMBUE_CHARGES
}

/** Spell Echo and Spellsurge. Returns the cost to pay, which may equal the listed cost. */
export function spellCost(hero: CombatHero, skill: SkillDef): number {
  if (!isSpell(skill) || skill.cost <= 0) return skill.cost
  if (hasNode(hero, NODE_SPELLSURGE) && hero.classResource >= RESONANCE_MAXIMUM) return 0
  if (hasNode(hero, NODE_SPELL_ECHO) && imbueCharges(hero) > 0) return skill.cost * SPELL_ECHO_FACTOR
  return skill.cost
}

const RIDERS = new Map<string, SkillDef>()

/** The Imbue rider as a skill the normal effect pipeline can resolve. One def per element and crit rule. */
export function riderSkill(element: Element, canCrit: boolean): SkillDef {
  const key = `${element}:${canCrit ? 'crit' : 'plain'}`
  const cached = RIDERS.get(key)
  if (cached !== undefined) return cached
  const effects: SkillEffect[] = [
    { kind: 'damage', school: 'magical', coefficient: RIDER_COEFFICIENT, ...(canCrit ? {} : { noCrit: true }) },
  ]
  if (element === 'frost') effects.push({ kind: 'applyStatus', statusId: 'chill', baseChance: 1 })
  if (element === 'fire') {
    effects.push({ kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: RIDER_BURN_TICK, power: 'magical' })
  }
  const skill: SkillDef = {
    id: RIDER_ID,
    name: 'Imbued strike',
    cost: 0,
    cooldownSeconds: 0,
    actionTimeCoefficient: 1,
    tags: ['magical', 'rider'],
    target: 'single',
    effects,
  }
  RIDERS.set(key, skill)
  return skill
}
