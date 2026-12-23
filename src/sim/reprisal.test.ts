import { describe, expect, it } from 'vitest'

import { createCombat, reprisalBonus, stepCombat } from './combat.ts'
import { assertEnemyDef } from './enemyAi.ts'
import { formatEvent } from './log.ts'
import type { HeroStatInput } from './stats.ts'
import type { CombatSetup, CombatState, DamageEvent, EnemyDef, EnemySkillDef, GameDefs, LogEvent, TelegraphEvent } from './types.ts'

const ITEM_LEVEL = 20
const HERO_ID = 'ref-human-warrior'
const FOE_HP = 100_000

function warriorSetup(): CombatSetup {
  const armor = (slot: 'head' | 'chest' | 'hands' | 'feet') => ({
    id: `ref-heavy-${slot}`,
    slot,
    category: 'heavy' as const,
    itemLevel: ITEM_LEVEL,
    quality: 1,
  })
  const hero: HeroStatInput & { id: string; name: string } = {
    id: HERO_ID,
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
  return { hero, enemies: [{ defId: 'foe', slot: 0 }] }
}

function sentence(overrides: Partial<EnemySkillDef> = {}): EnemySkillDef {
  return {
    id: 'sentence',
    name: 'Sentence',
    coefficient: 1,
    school: 'physical',
    cooldownSeconds: 30,
    telegraphMs: 3000,
    tag: 'sentence',
    tags: ['sentence', 'physical'],
    reprisal: { perMaxHpPercent: 0.45, maxCoefficient: 2.7 },
    effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
    ...overrides,
  }
}

function foe(skills: readonly EnemySkillDef[]): EnemyDef {
  return { id: 'foe', name: 'Foe', level: 20, archetype: 'standard', school: 'physical', skills }
}

/** A foe with a known maximum HP, so a share of it is exact. */
function open(skill: EnemySkillDef): { state: CombatState; defs: GameDefs } {
  const defs: GameDefs = { enemies: { foe: foe([skill]) }, skills: {}, statuses: {} }
  const state = createCombat(warriorSetup(), defs, 3)
  state.hero.maxHp = 1_000_000
  state.hero.hp = 1_000_000
  state.enemies[0]!.maxHp = FOE_HP
  state.enemies[0]!.hp = FOE_HP
  return { state, defs }
}

/** Run to the resolution, setting the stored damage once the wind-up is up so the hero's own hits do not decide it. */
function resolve(skill: EnemySkillDef, stored?: number, setup: (state: CombatState) => void = () => undefined) {
  const { state, defs } = open(skill)
  state.hero.nextReadyMs = 60_000
  setup(state)
  const done = () => state.log.some((event) => event.type === 'telegraph' && event.phase === 'resolve')
  while (!done() && state.outcome === 'ongoing' && state.timeMs < 20_000) {
    stepCombat(state, defs)
    const telegraph = state.enemies[0]!.telegraph
    if (stored !== undefined && telegraph !== null) telegraph.hpTaken = stored
  }
  const event = state.log.find((entry): entry is TelegraphEvent => entry.type === 'telegraph' && entry.phase === 'resolve')!
  const hit = state.log.find(
    (entry): entry is DamageEvent => entry.type === 'damage' && entry.actorId !== HERO_ID && entry.timeMs === event.timeMs,
  )
  return { state, event, hit }
}

const interrupted = (log: readonly LogEvent[]) => log.some((event) => event.type === 'telegraph' && event.phase === 'cancel')

describe('Reprisal', () => {
  it('adds coefficient per percent of maximum HP taken, up to the cap', () => {
    const reprisal = { perMaxHpPercent: 0.45, maxCoefficient: 2.7 }
    expect(reprisalBonus(reprisal, 0, 1000)).toBe(0)
    expect(reprisalBonus(reprisal, 10, 1000)).toBeCloseTo(0.45)
    expect(reprisalBonus(reprisal, 50, 1000)).toBeCloseTo(2.25)
    expect(reprisalBonus(reprisal, 500, 1000)).toBe(2.7)
  })

  it('adds nothing when no damage landed', () => {
    const { event, hit } = resolve(sentence(), 0)
    const plain = resolve(sentence({ reprisal: undefined }))
    expect(event.reprisalCoefficient).toBe(0)
    expect(hit!.hpDamage).toBe(plain.hit!.hpDamage)
    expect(plain.event.reprisalCoefficient).toBeUndefined()
    expect(plain.event.hpTaken).toBeUndefined()
  })

  it('hits harder with more damage and stops at the cap', () => {
    const none = resolve(sentence(), 0).hit!.hpDamage
    const some = resolve(sentence(), FOE_HP * 0.02)
    const capped = resolve(sentence(), FOE_HP * 0.06)
    const over = resolve(sentence(), FOE_HP * 0.5)
    expect(some.event.reprisalCoefficient).toBeCloseTo(0.9)
    expect(some.hit!.hpDamage).toBeGreaterThan(none)
    expect(capped.event.reprisalCoefficient).toBe(2.7)
    expect(over.hit!.hpDamage).toBe(capped.hit!.hpDamage)
    expect(formatEvent(some.event)).toContain('Reprisal of +90% Power')
  })

  it('lands only the dodge share when the hero dodges it', () => {
    const skill = sentence({ dodgedDamageFraction: 0.5 })
    const full = resolve(skill, FOE_HP * 0.06).hit!.hpDamage
    const dodged = resolve(skill, FOE_HP * 0.06, (state) => {
      state.hero.skillDodgeUntilMs = 60_000
    })
    expect(dodged.hit!.hpDamage).toBeLessThan(full * 0.6)
    expect(dodged.hit!.hpDamage).toBeGreaterThan(full * 0.4)
  })

  it('is taken by a Ward Charm ward', () => {
    const warded = resolve(sentence(), FOE_HP * 0.06, (state) => {
      state.hero.telegraphWard = { untilMs: 60_000, eliteDamageFraction: 0, name: 'Charm', charges: 1 }
    })
    expect(warded.state.log.some((event) => event.type === 'ward')).toBe(true)
    expect(warded.hit).toBeUndefined()
  })

  it('counts the hero hits, is never cancelled and ignores barrier damage', () => {
    const run = (barrier: number) => {
      const { state, defs } = open(sentence())
      const enemy = state.enemies[0]!
      enemy.barrier = barrier
      enemy.barrierExpiresMs = 60_000
      while (!state.log.some((event) => event.type === 'telegraph' && event.phase === 'resolve') && state.timeMs < 20_000) {
        stepCombat(state, defs)
      }
      return state
    }
    const open_ = run(0)
    const event = open_.log.find((entry): entry is TelegraphEvent => entry.type === 'telegraph' && entry.phase === 'resolve')!
    expect(event.hpTaken).toBeGreaterThan(0)
    expect(interrupted(open_.log)).toBe(false)
    const shielded = run(10_000_000).log.find((entry): entry is TelegraphEvent => entry.type === 'telegraph' && entry.phase === 'resolve')!
    expect(shielded.hpTaken).toBe(0)
  })

  it("counts the hero's own damage over time", () => {
    const { state, defs } = open(sentence())
    state.hero.nextReadyMs = 60_000
    state.enemies[0]!.statuses.poison = {
      name: 'Poison',
      stacks: [{ power: 500, penetration: 0, coefficient: 1, attackerLevel: 20, sourceId: HERO_ID, sourceName: 'Warrior' }],
      expiresMs: 60_000,
      tickMs: 1000,
      nextTickMs: 1000,
    }
    while (!state.log.some((event) => event.type === 'telegraph' && event.phase === 'resolve') && state.timeMs < 20_000) {
      stepCombat(state, defs)
    }
    const event = state.log.find((entry): entry is TelegraphEvent => entry.type === 'telegraph' && entry.phase === 'resolve')!
    expect(event.hpTaken).toBeGreaterThan(0)
  })

  it('draws the same random numbers as an unflagged skill', () => {
    expect(resolve(sentence(), FOE_HP * 0.06).state.rng).toEqual(resolve(sentence({ reprisal: undefined })).state.rng)
  })

  it('rejects a Reprisal that can be interrupted, has no wind-up or a zero number', () => {
    const def = (skill: EnemySkillDef) => () => assertEnemyDef(foe([skill]))
    expect(def(sentence())).not.toThrow()
    expect(def(sentence({ interruptMaxHpFraction: 0.1 }))).toThrow(/cannot be interrupted/)
    expect(def(sentence({ telegraphMs: undefined }))).toThrow(/needs a telegraph/)
    expect(def(sentence({ reprisal: { perMaxHpPercent: 0, maxCoefficient: 1 } }))).toThrow(/perMaxHpPercent/)
    expect(def(sentence({ reprisal: { perMaxHpPercent: 1, maxCoefficient: 0 } }))).toThrow(/maxCoefficient/)
  })
})
