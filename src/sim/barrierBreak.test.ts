import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from './combat.ts'
import { formatEvent } from './log.ts'
import type { HeroStatInput } from './stats.ts'
import type {
  CombatSetup,
  CombatState,
  DamageEvent,
  EnemyDef,
  EnemySkillDef,
  GameDefs,
  LogEvent,
  SkillDef,
} from './types.ts'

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
    effects: [{ kind: 'damage', school: 'physical', coefficient: 40 }],
    ...overrides,
  }
}

function foe(skills: readonly EnemySkillDef[], extra: Partial<EnemyDef> = {}): EnemyDef {
  return { id: 'foe', name: 'Foe', level: 20, archetype: 'standard', school: 'physical', skills, ...extra }
}

function defsFor(enemy: EnemyDef, supplies: readonly SkillDef[] = []): GameDefs {
  const skills: GameDefs['skills'] = {}
  for (const skill of supplies) skills[skill.id] = skill
  return { enemies: { foe: enemy }, skills, statuses: {} }
}

function open(defs: GameDefs, supplies: string[] = [], rows: readonly { skillId: string }[] = []): CombatState {
  const state = createCombat(warriorSetup(supplies, rows), defs, 3)
  state.hero.maxHp = 1_000_000
  state.hero.hp = 1_000_000
  return state
}

function ready(state: CombatState, untilMs: number, eliteDamageFraction: number, charges = 1): void {
  state.hero.telegraphWard = { untilMs, eliteDamageFraction, name: 'Charm', charges }
}

function runUntil(state: CombatState, defs: GameDefs, done: (log: readonly LogEvent[]) => boolean, limitMs = 20_000): void {
  while (!done(state.log) && state.outcome === 'ongoing' && state.timeMs < limitMs) stepCombat(state, defs)
}

function resolved(log: readonly LogEvent[], skillId = 'smash'): boolean {
  return log.some((event) => event.type === 'telegraph' && event.phase === 'resolve' && event.skillId === skillId)
}

function resolveTime(log: readonly LogEvent[], skillId = 'smash'): number {
  const event = log.find((entry) => entry.type === 'telegraph' && entry.phase === 'resolve' && entry.skillId === skillId)
  if (event === undefined) throw new Error('the telegraph never resolved')
  return event.timeMs
}

/** The hits the foe landed at one instant. */
function hitsAt(log: readonly LogEvent[], timeMs: number): DamageEvent[] {
  return log.filter((event): event is DamageEvent => event.type === 'damage' && event.actorId !== HERO_ID && event.timeMs === timeMs)
}

function barrierEvents(log: readonly LogEvent[]): LogEvent[] {
  return log.filter((event) => event.type === 'barrierExpired')
}

function run(skill: EnemySkillDef, setup: (state: CombatState) => void = () => undefined) {
  const defs = defsFor(foe([skill]))
  const state = open(defs)
  state.hero.barrier = 500
  state.hero.barrierExpiresMs = 60_000
  setup(state)
  runUntil(state, defs, (log) => resolved(log, skill.id) || log.some((event) => event.type === 'telegraph' && event.phase === 'cancel'))
  return state
}

describe('barrier break', () => {
  it('removes the barrier before the damage when the skill resolves', () => {
    const state = run(strike({ breaksBarrier: true }))
    const at = resolveTime(state.log)
    const broken = state.log.find((event) => event.type === 'barrierExpired')
    expect(broken).toMatchObject({ type: 'barrierExpired', timeMs: at, actorId: HERO_ID, amount: 500, reason: 'broken' })
    expect(state.hero.barrier).toBe(0)
    expect(hitsAt(state.log, at)).toHaveLength(1)
    expect(hitsAt(state.log, at)[0]!.hpDamage).toBeGreaterThan(0)
    expect(formatEvent(broken!)).toContain('barrier of 500 is broken')
  })

  it('leaves the barrier alone without the flag', () => {
    const state = run(strike())
    expect(barrierEvents(state.log)).toHaveLength(0)
  })

  it('does not break a barrier when the skill is interrupted', () => {
    const state = run(strike({ breaksBarrier: true, telegraphMs: 9000, interruptMaxHpFraction: 0.0001 }))
    expect(state.log.some((event) => event.type === 'telegraph' && event.phase === 'cancel' && event.reason === 'interrupt')).toBe(true)
    expect(barrierEvents(state.log)).toHaveLength(0)
    expect(state.hero.barrier).toBe(500)
  })

  it('does not break a barrier when a ready dodge takes the skill', () => {
    const state = run(strike({ breaksBarrier: true }), (open) => {
      open.hero.skillDodgeUntilMs = 60_000
    })
    expect(state.log.some((event) => event.type === 'skillDodge')).toBe(true)
    expect(barrierEvents(state.log)).toHaveLength(0)
    expect(state.hero.barrier).toBe(500)
  })

  it('does not break a barrier when a ward takes the skill', () => {
    const state = run(strike({ breaksBarrier: true }), (open) => ready(open, 60_000, 0.5))
    expect(state.log.some((event) => event.type === 'ward')).toBe(true)
    expect(barrierEvents(state.log)).toHaveLength(0)
    expect(state.hero.barrier).toBe(500)
  })

  it('logs nothing when there is no barrier', () => {
    const defs = defsFor(foe([strike({ breaksBarrier: true })]))
    const state = open(defs)
    runUntil(state, defs, (log) => resolved(log))
    expect(resolved(state.log)).toBe(true)
    expect(barrierEvents(state.log)).toHaveLength(0)
  })

  it('draws no random numbers', () => {
    const withBreak = run(strike({ breaksBarrier: true, canCrit: false }))
    const without = run(strike({ canCrit: false }))
    expect(withBreak.rng).toEqual(without.rng)
  })
})
