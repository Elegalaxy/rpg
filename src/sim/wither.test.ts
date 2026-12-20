import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from './combat.ts'
import { applicationChance, expireStatuses, statusResistance, tryApplyStatus } from './statuses.ts'
import type { HeroStatInput } from './stats.ts'
import type { CombatSetup, CombatState, EnemyDef, GameDefs, SkillDef, StatusAttemptEvent, SupplyUseEvent } from './types.ts'

const ITEM_LEVEL = 20

function warriorSetup(supplies: string[] = [], rows: readonly { skillId: string }[] = []): CombatSetup {
  const armor = (slot: 'head' | 'chest' | 'hands' | 'feet') => ({
    id: `ref-heavy-${slot}`,
    slot,
    category: 'heavy' as const,
    itemLevel: ITEM_LEVEL,
    quality: 1,
  })
  const hero: HeroStatInput & { id: string; name: string } = {
    id: 'ref-human-warrior',
    name: 'Warrior',
    level: 20,
    classId: 'warrior',
    attributes: { strength: 24, vitality: 22, agility: 16, intellect: 10, spirit: 16 },
    gear: {
      mainHand: { id: 'ref-one-handed', kind: 'oneHanded', itemLevel: ITEM_LEVEL, quality: 1 },
      offHand: { id: 'ref-shield', kind: 'shield', itemLevel: ITEM_LEVEL, quality: 1 },
      head: armor('head'),
      chest: armor('chest'),
      hands: armor('hands'),
      feet: armor('feet'),
      accessories: [
        { id: 'ref-accessory-a', itemLevel: ITEM_LEVEL, quality: 1 },
        { id: 'ref-accessory-b', itemLevel: ITEM_LEVEL, quality: 1 },
      ] as const,
    },
  }
  return { hero: { ...hero, supplies, ...(rows.length > 0 ? { priorityRows: rows } : {}) }, enemies: [{ defId: 'foe', slot: 0 }] }
}

const HEAL: SkillDef = {
  id: 'draught',
  name: 'Draught',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'heal', maxHpFraction: 0.2, healingCoefficient: 0 }],
}

const ANTIDOTE: SkillDef = {
  id: 'antidote',
  name: 'Antidote',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'cleanse', statusIds: ['poison', 'bleed', 'wither'] }],
}

const BITE: SkillDef = {
  id: 'bite',
  name: 'Bite',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['physical'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
}

const FOE: EnemyDef = { id: 'foe', name: 'Foe', level: 20, archetype: 'standard', school: 'physical', overrides: { maxHp: 1_000_000, power: 0 } }

function defsWith(...skills: SkillDef[]): GameDefs {
  const defs: GameDefs = {
    enemies: { foe: FOE },
    skills: {},
    statuses: { wither: { id: 'wither', name: 'Wither', kind: 'wither', durationSeconds: 6 } },
  }
  for (const skill of skills) defs.skills[skill.id] = skill
  return defs
}

function witherHero(state: CombatState, defs: GameDefs, magnitude: number, timeMs: number, roll = 0, hpDamageDealt = 1): void {
  const enemy = state.enemies[0]
  if (enemy === undefined) throw new Error('missing enemy')
  tryApplyStatus({
    state,
    defs,
    source: enemy,
    target: state.hero,
    skill: BITE,
    effect: { kind: 'applyStatus', statusId: 'wither', baseChance: 0.5, healingMagnitude: magnitude },
    timeMs,
    applyingHit: true,
    hpDamageDealt,
    roll,
  })
}

function attempts(state: CombatState): StatusAttemptEvent[] {
  return state.log.filter((event): event is StatusAttemptEvent => event.type === 'statusAttempt')
}

/** HP gained by the first draught, from half HP. */
function draughtHeal(wither: number | null): number {
  const defs = defsWith(HEAL)
  const state = createCombat(warriorSetup(['draught'], [{ skillId: 'draught' }]), defs, 3)
  state.hero.hp = Math.round(state.hero.maxHp / 2)
  if (wither !== null) state.hero.statuses.wither = { name: 'Wither', expiresMs: 60_000, magnitude: wither }
  const before = state.hero.hp
  while (state.log.every((event) => (event as SupplyUseEvent).type !== 'supplyUse') && state.timeMs < 20_000) stepCombat(state, defs)
  while (state.hero.hp === before && state.timeMs < 20_000) stepCombat(state, defs)
  return state.hero.hp - before
}

describe('Wither', () => {
  it('halves a draught at 0.5 and changes nothing without it', () => {
    const open = draughtHeal(null)
    expect(open).toBeGreaterThan(0)
    expect(Math.abs(draughtHeal(0.5) - open / 2)).toBeLessThanOrEqual(1)
    expect(draughtHeal(null)).toBe(open)
  })

  it('keeps the strongest magnitude and refreshes the duration', () => {
    const defs = defsWith()
    const state = createCombat(warriorSetup(), defs, 7)
    witherHero(state, defs, 0.4, 500)
    witherHero(state, defs, 0.25, 2_000)
    expect(state.hero.statuses.wither).toEqual({ name: 'Wither', expiresMs: 8_000, magnitude: 0.4 })
    witherHero(state, defs, 0.6, 3_000)
    expect(state.hero.statuses.wither).toEqual({ name: 'Wither', expiresMs: 9_000, magnitude: 0.6 })
  })

  it('expires after its duration', () => {
    const defs = defsWith()
    const state = createCombat(warriorSetup(), defs, 7)
    witherHero(state, defs, 0.4, 500)
    expireStatuses(state, 6_480, 6_490)
    expect(state.hero.statuses.wither).not.toBeNull()
    expireStatuses(state, 6_490, 6_500)
    expect(state.hero.statuses.wither).toBeNull()
    expect(state.log.at(-1)).toMatchObject({ type: 'statusExpired', statusId: 'wither' })
  })

  it('rolls against physical status resistance, so Staunch lowers the chance', () => {
    const defs = defsWith()
    const plain = createCombat(warriorSetup(), defs, 7)
    const setup = warriorSetup()
    const staunch = createCombat({ ...setup, hero: { ...setup.hero, statBonuses: { physicalStatusResistanceBonus: 10 } } }, defs, 7)
    witherHero(plain, defs, 0.4, 500)
    witherHero(staunch, defs, 0.4, 500)
    const potency = attempts(plain)[0]!.potency
    expect(attempts(plain)[0]!.chance).toBe(applicationChance(0.5, potency, statusResistance(plain.hero, 'physical')))
    expect(attempts(staunch)[0]!.chance).toBeLessThan(attempts(plain)[0]!.chance)
  })

  it('applies through a barrier (no HP damage)', () => {
    const defs = defsWith()
    const state = createCombat(warriorSetup(), defs, 7)
    witherHero(state, defs, 0.4, 500, 0, 0)
    expect(state.hero.statuses.wither).not.toBeNull()
  })

  it('is removed by the Antidote', () => {
    const defs = defsWith(ANTIDOTE)
    const state = createCombat(warriorSetup(['antidote'], [{ skillId: 'antidote' }]), defs, 3)
    state.hero.statuses.wither = { name: 'Wither', expiresMs: 60_000, magnitude: 0.4 }
    while (state.hero.statuses.wither !== null && state.timeMs < 20_000) stepCombat(state, defs)
    expect(state.hero.statuses.wither).toBeNull()
    expect(state.timeMs).toBeLessThan(20_000)
  })
})
