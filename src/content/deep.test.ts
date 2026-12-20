import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from '../sim/combat.ts'
import { onEnemyHpChanged } from '../sim/enemyAi.ts'
import { xpFromEnemies } from '../sim/progression.ts'
import { deriveEnemyStats } from '../sim/stats.ts'
import type { CombatSetup } from '../sim/types.ts'

import { broodmotherEncounter, crawlerPair, encounters, glowcapSwarm, grottoDeep, grottoMixed, oracleEncounter, sentryEncounter, stairDeep, stairMixed, toExpeditionEncounter } from './encounters.ts'
import { blightmawBroodmother, deepstoneSentry, enemies, gloomCrawler, glowcapWisp, lanternOracle, lanternShade, sporeTender } from './enemies.ts'
import { referenceHeroAtLevel, referenceHeroes } from './heroes.ts'
import { gameDefs } from './scenarios.ts'

describe('Sunless Stair enemies', () => {
  it('registers the four enemies with their level ranges and gloamsilver drops', () => {
    for (const def of [gloomCrawler, deepstoneSentry, sporeTender, blightmawBroodmother]) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('gloamsilver')
    }
    expect([gloomCrawler.levelMin, gloomCrawler.levelMax]).toEqual([50, 54])
    expect([deepstoneSentry.levelMin, deepstoneSentry.levelMax]).toEqual([51, 54])
    expect([sporeTender.levelMin, sporeTender.levelMax]).toEqual([50, 57])
    expect(blightmawBroodmother.level).toBe(53)
    expect(blightmawBroodmother.elite).toBe(true)
  })

  it('keeps the Broodmother heavy inside its ranges', () => {
    const [rend, burst, summon] = blightmawBroodmother.skills ?? []
    expect(rend?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(rend?.telegraphMs).toBeLessThanOrEqual(3500)
    expect(rend?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(rend?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(rend?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(rend?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    expect(rend?.effects.some((effect) => effect.kind === 'applyStatus' && effect.statusId === 'wither')).toBe(true)
    expect(burst?.effects.filter((effect) => effect.kind === 'applyStatus' && effect.statusId === 'poison')).toHaveLength(2)
    expect(summon?.effects).toEqual([
      { kind: 'summon', enemyId: 'gloom-crawler', level: 53 },
      { kind: 'summon', enemyId: 'gloom-crawler', level: 53 },
    ])
    expect(blightmawBroodmother.overrides?.maxHp).toBeGreaterThanOrEqual(8000)
    expect(blightmawBroodmother.overrides?.maxHp).toBeLessThanOrEqual(13500)
    expect(blightmawBroodmother.overrides?.power).toBeGreaterThanOrEqual(85)
    expect(blightmawBroodmother.overrides?.power).toBeLessThanOrEqual(180)
  })

  it('summons two Gloom Crawlers below the summon line', () => {
    const defs = gameDefs()
    const hero = referenceHeroes.warrior
    const members: CombatSetup['enemies'] = [{ defId: 'blightmaw-broodmother', slot: 0 }]
    const state = createCombat(
      { hero: { id: hero.id, name: 'Warrior', level: hero.level, classId: hero.classId, attributes: hero.attributes, gear: hero.gear }, enemies: members },
      defs,
      1,
    )
    const brood = state.enemies[0]!
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    brood.cooldowns['gorging-rend'] = 1_000_000
    brood.cooldowns['spore-burst'] = 1_000_000
    brood.nextReadyMs = 10
    brood.hp = brood.maxHp * 0.3
    onEnemyHpChanged(state, brood, state.timeMs)
    const crawlers = () => state.enemies.filter((enemy) => enemy.defId === 'gloom-crawler')
    while (crawlers().length < 2 && state.outcome === 'ongoing' && state.timeMs < 10_000) stepCombat(state, defs)
    expect(crawlers()).toHaveLength(2)
    expect(crawlers().every((actor) => actor.summon && actor.xp === 0 && actor.level === 53)).toBe(true)
  })

  it('builds the five encounters', () => {
    expect(crawlerPair.members.map((member) => member.level)).toEqual([50, 50])
    expect(sentryEncounter.members.map((member) => member.level)).toEqual([51])
    expect(stairMixed.members.map((member) => [member.enemyId, member.level])).toEqual([['deepstone-sentry', 52], ['spore-tender', 52]])
    expect(stairDeep.members.map((member) => [member.enemyId, member.level])).toEqual([['gloom-crawler', 53], ['deepstone-sentry', 53], ['spore-tender', 53]])
    for (const id of ['crawler-pair', 'sentry', 'stair-mixed', 'stair-deep', 'blightmaw-broodmother']) expect(encounters[id], id).toBeDefined()
    expect(toExpeditionEncounter(broodmotherEncounter).enemies[0]).toMatchObject({ materialId: 'gloamsilver', baseQuantity: 10, gold: 159 })
  })

  it('pays about 35-45 stair-mixed fights per level at level 53', () => {
    const level = 53
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      stairMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    console.log('stair-mixed fights per level', fights)
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Mirelight Grotto enemies', () => {
  it('registers the three enemies with their level ranges and gloamsilver drops', () => {
    for (const def of [glowcapWisp, lanternShade, lanternOracle]) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('gloamsilver')
    }
    expect([glowcapWisp.levelMin, glowcapWisp.levelMax]).toEqual([53, 57])
    expect([lanternShade.levelMin, lanternShade.levelMax]).toEqual([53, 57])
    expect(lanternOracle.level).toBe(56)
    expect(lanternOracle.elite).toBe(true)
  })

  it('keeps the Oracle inside its ranges', () => {
    const [ray, summon] = lanternOracle.skills ?? []
    expect(ray?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(ray?.telegraphMs).toBeLessThanOrEqual(3500)
    expect(ray?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(ray?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(ray?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(ray?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    expect(ray?.effects.flatMap((effect) => (effect.kind === 'applyStatus' ? [effect.statusId] : []))).toEqual(['expose', 'wither'])
    expect(summon?.effects).toEqual([0, 1, 2].map(() => ({ kind: 'summon', enemyId: 'glowcap-wisp', level: 56 })))
    expect(lanternOracle.overrides?.maxHp).toBeGreaterThanOrEqual(8500)
    expect(lanternOracle.overrides?.maxHp).toBeLessThanOrEqual(13500)
    expect(lanternOracle.overrides?.power).toBeGreaterThanOrEqual(75)
    expect(lanternOracle.overrides?.power).toBeLessThanOrEqual(170)
  })

  it('builds the four encounters', () => {
    expect(glowcapSwarm.members.map((member) => member.level)).toEqual([53, 53, 53, 53])
    expect(grottoMixed.members.map((member) => [member.enemyId, member.level])).toEqual([['lantern-shade', 55], ['spore-tender', 55]])
    expect(grottoDeep.members.map((member) => member.level)).toEqual([56, 56, 56, 56])
    for (const id of ['glowcap-swarm', 'grotto-mixed', 'grotto-deep', 'lantern-oracle']) expect(encounters[id], id).toBeDefined()
    expect(toExpeditionEncounter(oracleEncounter).enemies[0]).toMatchObject({ materialId: 'gloamsilver', baseQuantity: 12, gold: 168 })
  })

  it('pays about 35-45 grotto-mixed fights per level at level 56', () => {
    const level = 56
    const hero = referenceHeroAtLevel('warrior', level)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      grottoMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = Math.round(50 * level ** 1.5) / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})
