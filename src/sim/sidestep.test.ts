import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from './combat.ts'
import type { HeroStatInput } from './stats.ts'
import type { CombatSetup, CombatState, DamageEvent, EnemyDef, EnemySkillDef, GameDefs, LogEvent } from './types.ts'

const ITEM_LEVEL = 20
const QUALITY = 1
const HERO_ID = 'ref-human-warrior'

function warriorSetup(supplies: string[] = [], rows: readonly { skillId: string }[] = []): CombatSetup {
  const armor = (slot: 'head' | 'chest' | 'hands' | 'feet') => ({
    id: `ref-heavy-${slot}`,
    slot,
    category: 'heavy' as const,
    itemLevel: ITEM_LEVEL,
    quality: QUALITY,
  })
  const hero: HeroStatInput & { id: string; name: string } = {
    id: HERO_ID,
    name: 'Warrior',
    level: 20,
    classId: 'warrior',
    attributes: { strength: 24, vitality: 22, agility: 16, intellect: 10, spirit: 16 },
    gear: {
      mainHand: { id: 'ref-one-handed', kind: 'oneHanded', itemLevel: ITEM_LEVEL, quality: QUALITY },
      offHand: { id: 'ref-shield', kind: 'shield', itemLevel: ITEM_LEVEL, quality: QUALITY },
      head: armor('head'),
      chest: armor('chest'),
      hands: armor('hands'),
      feet: armor('feet'),
      accessories: [
        { id: 'ref-accessory-a', itemLevel: ITEM_LEVEL, quality: QUALITY },
        { id: 'ref-accessory-b', itemLevel: ITEM_LEVEL, quality: QUALITY },
      ] as const,
    },
  }
  return {
    hero: { ...hero, supplies, ...(rows.length > 0 ? { priorityRows: rows } : {}) },
    enemies: [{ defId: 'foe', slot: 0 }],
  }
}

function strike(overrides: Partial<EnemySkillDef> = {}): EnemySkillDef {
  return {
    id: 'smash',
    name: 'Smash',
    coefficient: 40,
    school: 'physical',
    cooldownSeconds: 20,
    telegraphMs: 1000,
    tag: 'smash',
    tags: ['smash', 'physical'],
    effects: [
      { kind: 'damage', school: 'physical', coefficient: 40 },
      { kind: 'applyStatus', statusId: 'stun', baseChance: 1 },
    ],
    ...overrides,
  }
}

const statuses: GameDefs['statuses'] = { stun: { id: 'stun', name: 'Stun', kind: 'stun', delaySeconds: 1 } }

/** One elite foe with one skill; `buff` is the hero's Evasion buff when the skill lands. */
function run(skill: EnemySkillDef, buff: number, prepare: (state: CombatState) => void = () => {}) {
  const foe: EnemyDef = { id: 'foe', name: 'Foe', level: 20, archetype: 'standard', elite: true, school: 'physical', skills: [skill] }
  const defs: GameDefs = { enemies: { foe }, skills: {}, statuses }
  const state = createCombat(warriorSetup(), defs, 3)
  state.hero.maxHp = 1_000_000
  state.hero.hp = 1_000_000
  state.hero.priorityRows = []
  const resolved = () => state.log.some((event) => event.type === 'telegraph' && event.phase === 'resolve')
  while (!state.log.some((event) => event.type === 'telegraph') && state.timeMs < 20_000) stepCombat(state, defs)
  prepare(state)
  while (!resolved() && state.outcome === 'ongoing' && state.timeMs < 20_000) {
    state.hero.evasionBonus = buff
    stepCombat(state, defs)
  }
  const event = state.log.find((entry) => entry.type === 'telegraph' && entry.phase === 'resolve')
  if (event === undefined) throw new Error('the telegraph never resolved')
  const at = event.timeMs
  const hits = state.log.filter((entry: LogEvent): entry is DamageEvent => entry.type === 'damage' && entry.actorId !== HERO_ID && entry.timeMs === at)
  return {
    state,
    hits,
    dodges: state.log.filter((entry) => entry.type === 'skillDodge'),
    statusAttempts: state.log.filter((entry) => entry.type === 'statusAttempt'),
  }
}

describe('sidestep', () => {
  const flagged = strike({ sidestepDamageFraction: 0.5 })

  it('lets only the share of a flagged skill through for a hero with an Evasion buff, and uses the buff up', () => {
    const plain = run(flagged, 0)
    const stepped = run(flagged, 30)
    expect(Math.abs(stepped.hits[0]!.hpDamage - plain.hits[0]!.hpDamage * 0.5)).toBeLessThanOrEqual(1)
    expect(stepped.dodges).toMatchObject([{ skillId: 'smash', damageFraction: 0.5 }])
    expect(stepped.statusAttempts).toHaveLength(0)
    expect(stepped.state.hero.evasionBonus).toBe(0)
  })

  it('does nothing without a buff', () => {
    const plain = run(flagged, 0)
    expect(plain.hits).toHaveLength(1)
    expect(plain.dodges).toHaveLength(0)
    expect(plain.statusAttempts.length).toBeGreaterThan(0)
  })

  it('leaves an unflagged skill unchanged', () => {
    const plain = run(strike(), 0)
    const buffed = run(strike(), 30)
    expect(buffed.hits[0]!.hpDamage).toBe(plain.hits[0]!.hpDamage)
    expect(buffed.dodges).toHaveLength(0)
    expect(buffed.statusAttempts.length).toBeGreaterThan(0)
  })

  it('gives way to a readied dodge', () => {
    const dodged = run(flagged, 30, (state) => {
      state.hero.skillDodgeUntilMs = 60_000
    })
    expect(dodged.hits).toHaveLength(0)
    expect(dodged.dodges).toHaveLength(1)
    expect(dodged.dodges[0]).not.toHaveProperty('damageFraction')
  })

  it('does not spend a telegraph Ward', () => {
    const stepped = run(flagged, 30, (state) => {
      state.hero.telegraphWard = { untilMs: 60_000, eliteDamageFraction: 0.5, name: 'Charm', charges: 1 }
    })
    expect(stepped.state.log.some((event) => event.type === 'ward')).toBe(false)
    expect(stepped.state.hero.telegraphWard?.charges).toBe(1)
  })
})
