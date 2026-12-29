import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from '../sim/combat.ts'
import { onEnemyHpChanged } from '../sim/enemyAi.ts'
import { deriveEnemyStats } from '../sim/stats.ts'
import type { CombatState, GameDefs } from '../sim/types.ts'

import { encounters, sovereignEncounter, toExpeditionEncounter } from './encounters.ts'
import { enemies, fracturedWarden, sunderedSovereign } from './enemies.ts'
import { referenceHeroes } from './heroes.ts'
import { gameDefs } from './scenarios.ts'

function open(seed = 1): { state: CombatState; defs: GameDefs } {
  const defs = gameDefs()
  const hero = referenceHeroes.warrior
  const state = createCombat(
    {
      hero: { id: hero.id, name: 'Warrior', level: hero.level, classId: hero.classId, attributes: hero.attributes, gear: hero.gear },
      enemies: sovereignEncounter.members.map((member) => ({ defId: member.enemyId, slot: member.slot, level: member.level })),
    },
    defs,
    seed,
  )
  state.hero.maxHp = 1_000_000
  state.hero.hp = 1_000_000
  return { state, defs }
}

/** Puts the boss at a share of its HP and runs the phase trait and a short stretch of the fight. */
function dropTo(state: CombatState, defs: GameDefs, fraction: number): void {
  const boss = state.enemies[0]!
  boss.hp = Math.floor(boss.maxHp * fraction)
  onEnemyHpChanged(state, boss, state.timeMs)
  const until = state.timeMs + 100
  while (state.outcome === 'ongoing' && state.timeMs < until) stepCombat(state, defs)
}

describe('Sundered Sovereign', () => {
  it('registers the boss and its level-40 encounter', () => {
    expect(enemies['sundered-sovereign']).toBe(sunderedSovereign)
    expect(encounters['sundered-sovereign']).toBe(sovereignEncounter)
    expect(sunderedSovereign.boss).toBe(true)
    expect([sunderedSovereign.echoRank, sunderedSovereign.echoGrowth]).toEqual([true, 1.36])
    expect(sunderedSovereign.timePressure).toBeUndefined()
    expect(sunderedSovereign.drop).toEqual({ materialId: 'bloodstone', baseQuantity: 12 })
    expect(toExpeditionEncounter(sovereignEncounter).enemies[0]).toMatchObject({ gold: 120, materialId: 'bloodstone', baseQuantity: 12 })
  })

  it('has the designed stats at level 40', () => {
    const stats = deriveEnemyStats({ level: 40, archetype: 'standard', overrides: sunderedSovereign.overrides })
    expect([stats.maxHp, stats.power, stats.armor, stats.resistance, stats.accuracy, stats.evasion, stats.consistency, stats.actionTime]).toEqual([
      8140, 77, 170, 43, 60, 35, 50, 2.2,
    ])
  })

  it('never bleeds or poisons the hero', () => {
    for (const skill of sunderedSovereign.skills ?? []) {
      for (const effect of skill.effects) {
        if (effect.kind === 'applyStatus') expect(effect.statusId).toBe('chill')
      }
    }
  })

  it('uses the Warden pressure numbers in phase 3 and limits skills to their phases', () => {
    const pressure = sunderedSovereign.phases?.[2]
    expect({ ...pressure, name: '' }).toEqual({ ...fracturedWarden.phases?.[2], name: '' })
    expect(sunderedSovereign.skills?.map((skill) => [skill.id, skill.phases ?? null])).toEqual([
      ['breaking-verdict', null],
      ['sundered-mantle', [1]],
      ['breach-lance', [2]],
      ['breach-pulse', [3]],
      ['summon-sovereign-court', null],
    ])
  })

  it('summons one level-40 Blade Echo, and no Ward Echo, built from its own stats at 70%', () => {
    const { state, defs } = open()
    dropTo(state, defs, 0.69)
    const boss = state.enemies[0]!
    expect(boss.bossPhase).toBe(2)
    const court = state.enemies.slice(1)
    expect(court.map((actor) => [actor.defId, actor.level, actor.maxHp, actor.armor, actor.resistance, actor.power, actor.actionTimeMs])).toEqual([
      ['blade-echo', 40, 1221, 128, 32, 54, 1650],
    ])
    dropTo(state, defs, 0.34)
    expect(boss.bossPhase).toBe(3)
    expect(boss.pressureMaxStacks).toBe(10)
    expect(boss.pressureIntervalMs).toBe(3000)
    expect(state.enemies).toHaveLength(2)
  })
})
