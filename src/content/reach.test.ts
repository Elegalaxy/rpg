import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from '../sim/combat.ts'
import { onEnemyHpChanged } from '../sim/enemyAi.ts'
import { xpFromEnemies } from '../sim/progression.ts'
import { deriveEnemyStats } from '../sim/stats.ts'
import type { CombatActor, CombatSetup, CombatState, GameDefs } from '../sim/types.ts'

import { alphaEncounter, encounters, houndPair, passDeep, passMixed, sentinelEncounter, toExpeditionEncounter } from './encounters.ts'
import { enemies, frostboundSentinel, rimecaller, rimefangAlpha, rimeHound } from './enemies.ts'
import { referenceHeroAtLevel, referenceHeroes } from './heroes.ts'
import { gameDefs } from './scenarios.ts'

function open(members: CombatSetup['enemies'], seed = 1): { state: CombatState; defs: GameDefs } {
  const defs = gameDefs()
  const hero = referenceHeroes.warrior
  return {
    state: createCombat(
      { hero: { id: hero.id, name: 'Warrior', level: hero.level, classId: hero.classId, attributes: hero.attributes, gear: hero.gear }, enemies: members },
      defs,
      seed,
    ),
    defs,
  }
}

function actorAt(state: CombatState, slot: number): CombatActor {
  const actor = state.enemies.find((enemy) => enemy.slot === slot)
  if (actor === undefined) throw new Error(`missing enemy slot ${slot}`)
  return actor
}

function stepUntil(state: CombatState, defs: GameDefs, done: () => boolean, limitMs = 30_000): void {
  const start = state.timeMs
  while (!done() && state.outcome === 'ongoing' && state.timeMs < start + limitMs) stepCombat(state, defs)
}

describe('Frostfall Pass enemies', () => {
  it('registers the four enemies', () => {
    expect(enemies['rime-hound']).toBe(rimeHound)
    expect(enemies['frostbound-sentinel']).toBe(frostboundSentinel)
    expect(enemies['rimecaller']).toBe(rimecaller)
    expect(enemies['rimefang-alpha']).toBe(rimefangAlpha)
  })

  it('gives the Hound a chilling Frostbite, the pack hunter trait and a rimesteel drop', () => {
    expect(rimeHound).toMatchObject({ archetype: 'skirmisher', levelMin: 40, levelMax: 44 })
    expect(rimeHound.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 2 })
    const bite = rimeHound.skills?.[0]
    expect(bite).toMatchObject({ id: 'frostbite', coefficient: 0.9, school: 'physical', cooldownSeconds: 4 })
    expect(bite?.effects[1]).toEqual({ kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 })
  })

  it('gives the Sentinel a 2.0 s Glacier Slam that stuns and can be interrupted at 20%', () => {
    expect(frostboundSentinel).toMatchObject({ archetype: 'standard', levelMin: 41, levelMax: 44 })
    expect(frostboundSentinel.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 4 })
    const slam = frostboundSentinel.skills?.[0]
    expect(slam).toMatchObject({ id: 'glacier-slam', coefficient: 2, school: 'physical', telegraphMs: 2000, interruptMaxHpFraction: 0.2, cooldownSeconds: 10 })
    expect(slam?.effects[1]).toMatchObject({ kind: 'applyStatus', statusId: 'stun', baseChance: 0.6 })
  })

  it('gives the Rimecaller a Rime Ward barrier, a chilling Frost Bolt and a rimesteel drop', () => {
    expect(rimecaller).toMatchObject({ archetype: 'support', levelMin: 40, levelMax: 44 })
    expect(rimecaller.overrides).toMatchObject({ armorMultiplier: 0.5, resistanceMultiplier: 1.5 })
    expect(rimecaller.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 3 })
    const [ward, bolt] = rimecaller.skills ?? []
    expect(ward).toMatchObject({ id: 'rime-ward', cooldownSeconds: 8, allyTarget: 'lowestBarrier' })
    expect(ward?.effects).toEqual([{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }])
    expect(bolt).toMatchObject({ id: 'frost-bolt', coefficient: 1, school: 'magical', cooldownSeconds: 0 })
    expect(bolt?.effects[1]).toEqual({ kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 })
  })

  it('spawns the Alpha as a level-43 standard elite with no stance', () => {
    const { state } = open([{ defId: 'rimefang-alpha', slot: 0 }])
    const alpha = actorAt(state, 0)
    expect(alpha.level).toBe(43)
    expect(alpha.elite).toBe(true)
    expect(alpha.stance).toBeNull()
    expect(rimefangAlpha.overrides).toMatchObject({ consistency: 25, actionTime: 2.2 })
    expect(alpha.maxHp).toBe(rimefangAlpha.overrides?.maxHp)
    expect(rimefangAlpha.timePressure).toMatchObject({ intervalMs: 3000, maxStacks: 10, power: 1.1, defense: 0.95, actionSpeed: 1.05 })
    expect(rimefangAlpha.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 10 })
  })

  it('defines Rend, a double-chilling interruptible Howl and the Hound summon', () => {
    const [rend, howl, summon] = rimefangAlpha.skills ?? []
    expect(rend).toMatchObject({ id: 'rimefang-rend', coefficient: 1.2, school: 'physical', cooldownSeconds: 6, telegraphMs: 1500 })
    expect(rend).not.toHaveProperty('interruptMaxHpFraction')
    expect(howl).toMatchObject({ id: 'howl', school: 'magical', telegraphMs: 2000, canCrit: false, cooldownSeconds: 10 })
    expect(howl?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(howl?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(howl?.effects.filter((effect) => effect.kind === 'applyStatus' && effect.statusId === 'chill')).toHaveLength(2)
    expect(summon).toMatchObject({ trigger: 'hp', telegraphMs: 2000 })
    expect(summon?.effects).toEqual([
      { kind: 'summon', enemyId: 'rime-hound', level: 43 },
      { kind: 'summon', enemyId: 'rime-hound', level: 43 },
    ])
  })

  it('summons two Rime Hounds when the Alpha falls below the summon line', () => {
    const { state, defs } = open([{ defId: 'rimefang-alpha', slot: 0 }])
    const alpha = actorAt(state, 0)
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    alpha.cooldowns['howl'] = 1_000_000
    alpha.nextReadyMs = 10
    alpha.hp = alpha.maxHp * 0.3
    onEnemyHpChanged(state, alpha, state.timeMs)
    stepUntil(state, defs, () => state.enemies.filter((enemy) => enemy.defId === 'rime-hound').length >= 2, 10_000)
    const hounds = state.enemies.filter((enemy) => enemy.defId === 'rime-hound')
    expect(hounds).toHaveLength(2)
    expect(hounds.every((hound) => hound.summon && hound.xp === 0 && hound.level === 43)).toBe(true)
  })

  it('chills the hero from a Hound bite', () => {
    const { state, defs } = open([{ defId: 'rime-hound', slot: 0, level: 40 }])
    const hound = actorAt(state, 0)
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    hound.nextReadyMs = 10
    stepUntil(state, defs, () => state.hero.statuses.chill !== null, 120_000)
    expect(state.hero.statuses.chill).not.toBeNull()
  })

  it('lays out the encounters and their drops and gold', () => {
    expect(houndPair.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['rime-hound', 40],
      ['rime-hound', 40],
    ])
    expect(sentinelEncounter.members).toEqual([{ enemyId: 'frostbound-sentinel', slot: 0, level: 41 }])
    expect(passMixed.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['frostbound-sentinel', 42],
      ['rimecaller', 42],
    ])
    expect(passDeep.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['rime-hound', 43],
      ['frostbound-sentinel', 43],
      ['rimecaller', 43],
    ])
    expect(alphaEncounter.members).toEqual([{ enemyId: 'rimefang-alpha', slot: 0, level: 43 }])
    for (const id of ['hound-pair', 'sentinel', 'pass-mixed', 'pass-deep', 'rimefang-alpha']) expect(encounters[id], id).toBeDefined()
    const mixed = toExpeditionEncounter(passMixed)
    expect(mixed.enemies[0]).toMatchObject({ materialId: 'rimesteel', baseQuantity: 4, gold: 84 })
    expect(mixed.enemies[1]).toMatchObject({ materialId: 'rimesteel', baseQuantity: 3 })
    expect(toExpeditionEncounter(alphaEncounter).enemies[0]).toMatchObject({ materialId: 'rimesteel', baseQuantity: 10, gold: 129 })
  })

  it('follows the Standard framework: 920 HP and 50 Power at level 42', () => {
    const stats = deriveEnemyStats({ level: 42, archetype: 'standard' })
    expect(stats.maxHp).toBe(920)
    expect(stats.power).toBe(50)
  })

  it('pays about 35-45 pass-mixed fights per level at level 43', () => {
    const level = 43
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      [['frostbound-sentinel', 42], ['rimecaller', 42]].map(([id, enemyLevel]) => {
        const def = enemies[id as string]!
        return { xp: deriveEnemyStats({ level: enemyLevel as number, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: enemyLevel as number, summon: false }
      }),
    )
    const fights = perLevel / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})
