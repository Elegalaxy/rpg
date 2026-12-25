import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from '../sim/combat.ts'
import { onEnemyHpChanged } from '../sim/enemyAi.ts'
import { xpFromEnemies } from '../sim/progression.ts'
import { deriveEnemyStats } from '../sim/stats.ts'
import type { CombatSetup, GameDefs } from '../sim/types.ts'

import { advocateEncounter, bailiffEncounter, convictEncounter, encounters, foundryDeep, foundryMixed, galleryDeep, galleryMixed, headsmanEncounter, houndTollPair, jurorEncounter, mothSwarm, stepsDeep, stepsMixed, toExpeditionEncounter } from './encounters.ts'
import { brazenBailiff, chainedConvict, enemies, foundryHeadsman, hushedClerk, murmurMoth, nailcaster, quietAdvocate, stoneJuror, tollHound, writKeeper } from './enemies.ts'
import { referenceHeroAtLevel, referenceHeroes } from './heroes.ts'
import { gameDefs } from './scenarios.ts'

const REGULARS = [tollHound, stoneJuror, writKeeper]

describe('Tollgate Steps enemies', () => {
  it('registers the four enemies with their level ranges and tollbrass drops', () => {
    for (const def of [...REGULARS, brazenBailiff]) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('tollbrass')
    }
    expect([tollHound.levelMin, tollHound.levelMax]).toEqual([60, 64])
    expect([stoneJuror.levelMin, stoneJuror.levelMax]).toEqual([61, 64])
    expect([writKeeper.levelMin, writKeeper.levelMax]).toEqual([60, 67])
    expect(brazenBailiff.level).toBe(63)
    expect(brazenBailiff.elite).toBe(true)
  })

  it('has no Bleed, Poison or Wither, so the Antidote stays out of the region', () => {
    for (const def of [...REGULARS, brazenBailiff]) {
      for (const skill of def.skills ?? []) {
        for (const effect of skill.effects) {
          if (effect.kind === 'applyStatus') expect(['bleed', 'poison', 'wither'], `${def.id} ${skill.id}`).not.toContain(effect.statusId)
        }
      }
    }
  })

  it('gives at most one enemy per group a Reprisal, and no partner of it an interruptible wind-up', () => {
    for (const id of ['hound-toll-pair', 'juror', 'steps-mixed', 'steps-deep', 'brazen-bailiff']) {
      const members = encounters[id]!.members.map((member) => enemies[member.enemyId]!)
      const withReprisal = members.filter((def) => (def.skills ?? []).some((skill) => skill.reprisal !== undefined))
      expect(withReprisal.length, id).toBeLessThanOrEqual(1)
      if (withReprisal.length === 0) continue
      for (const def of members) {
        if (def === withReprisal[0]) continue
        expect((def.skills ?? []).some((skill) => skill.interruptMaxHpFraction !== undefined), id).toBe(false)
      }
    }
  })

  it('keeps the Bailiff inside its ranges, and the Juror Reprisal small', () => {
    const [mace, distraint, summon] = brazenBailiff.skills ?? []
    expect(mace?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(mace?.telegraphMs).toBeLessThanOrEqual(3500)
    expect(mace?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(mace?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(distraint?.interruptMaxHpFraction).toBeUndefined()
    expect(distraint?.reprisal?.perMaxHpPercent).toBeGreaterThanOrEqual(0.2)
    expect(distraint?.reprisal?.perMaxHpPercent).toBeLessThanOrEqual(0.8)
    expect(distraint?.reprisal?.maxCoefficient).toBeGreaterThanOrEqual(1.5)
    expect(distraint?.reprisal?.maxCoefficient).toBeLessThanOrEqual(3.5)
    expect(distraint?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(distraint?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    expect(summon?.effects).toEqual([
      { kind: 'summon', enemyId: 'toll-hound', level: 63 },
      { kind: 'summon', enemyId: 'toll-hound', level: 63 },
    ])
    expect(brazenBailiff.overrides?.maxHp).toBeGreaterThanOrEqual(6 * 1340)
    expect(brazenBailiff.overrides?.maxHp).toBeLessThanOrEqual(13 * 1340)
    expect(brazenBailiff.overrides?.power).toBeGreaterThanOrEqual(Math.round(1.2 * 71))
    expect(brazenBailiff.overrides?.power).toBeLessThanOrEqual(3 * 71)
    const [sentence] = stoneJuror.skills ?? []
    expect(sentence?.reprisal?.perMaxHpPercent).toBeLessThan(distraint!.reprisal!.perMaxHpPercent)
  })

  it('summons two Toll Hounds below the summon line', () => {
    const defs: GameDefs = gameDefs()
    const hero = referenceHeroes.warrior
    const members: CombatSetup['enemies'] = [{ defId: 'brazen-bailiff', slot: 0 }]
    const state = createCombat(
      { hero: { id: hero.id, name: 'Warrior', level: hero.level, classId: hero.classId, attributes: hero.attributes, gear: hero.gear }, enemies: members },
      defs,
      1,
    )
    const bailiff = state.enemies[0]!
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    bailiff.cooldowns['bailiffs-mace'] = 1_000_000
    bailiff.cooldowns['distraint'] = 1_000_000
    bailiff.nextReadyMs = 10
    bailiff.hp = bailiff.maxHp * 0.3
    onEnemyHpChanged(state, bailiff, state.timeMs)
    const hounds = () => state.enemies.filter((enemy) => enemy.defId === 'toll-hound')
    while (hounds().length < 2 && state.outcome === 'ongoing' && state.timeMs < 10_000) stepCombat(state, defs)
    expect(hounds()).toHaveLength(2)
    expect(hounds().every((actor) => actor.summon && actor.xp === 0 && actor.level === 63)).toBe(true)
  })

  it('builds the five encounters', () => {
    expect(houndTollPair.members.map((member) => member.level)).toEqual([60, 60])
    expect(jurorEncounter.members.map((member) => member.level)).toEqual([61])
    expect(stepsMixed.members.map((member) => [member.enemyId, member.level])).toEqual([['stone-juror', 62], ['writ-keeper', 62]])
    expect(stepsDeep.members.map((member) => [member.enemyId, member.level])).toEqual([['toll-hound', 63], ['stone-juror', 63], ['writ-keeper', 63]])
    expect(toExpeditionEncounter(bailiffEncounter).enemies[0]).toMatchObject({ materialId: 'tollbrass', baseQuantity: 10, gold: 189 })
  })

  it('pays about 35-45 steps-mixed fights per level at level 63', () => {
    const level = 63
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      stepsMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    console.log('steps-mixed fights per level', fights)
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Whispering Gallery enemies', () => {
  const GALLERY_REGULARS = [murmurMoth, hushedClerk, writKeeper]

  it('registers the three new enemies with their level ranges and tollbrass drops', () => {
    for (const def of [murmurMoth, hushedClerk, quietAdvocate]) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('tollbrass')
    }
    expect([murmurMoth.levelMin, murmurMoth.levelMax]).toEqual([63, 67])
    expect([hushedClerk.levelMin, hushedClerk.levelMax]).toEqual([63, 67])
    expect(quietAdvocate.level).toBe(66)
    expect(quietAdvocate.elite).toBe(true)
  })

  it('has no Bleed, Poison or Wither, no barrier breaker and no regular Reprisal', () => {
    for (const def of [...GALLERY_REGULARS, quietAdvocate]) {
      for (const skill of def.skills ?? []) {
        expect(skill.breaksBarrier, skill.id).toBeUndefined()
        for (const effect of skill.effects) {
          if (effect.kind === 'applyStatus') expect(['bleed', 'poison', 'wither'], `${def.id} ${skill.id}`).not.toContain(effect.statusId)
        }
      }
    }
    for (const def of GALLERY_REGULARS) expect((def.skills ?? []).some((skill) => skill.reprisal !== undefined), def.id).toBe(false)
  })

  it('keeps the Advocate inside its ranges', () => {
    const [objection, gag, summon] = quietAdvocate.skills ?? []
    expect(objection?.school).toBe('magical')
    expect(objection?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(objection?.telegraphMs).toBeLessThanOrEqual(3500)
    expect(objection?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(objection?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(gag?.school).toBe('magical')
    expect(gag?.interruptMaxHpFraction).toBeUndefined()
    expect(gag?.reprisal?.perMaxHpPercent).toBeGreaterThanOrEqual(0.2)
    expect(gag?.reprisal?.perMaxHpPercent).toBeLessThanOrEqual(0.8)
    expect(gag?.reprisal?.maxCoefficient).toBeGreaterThanOrEqual(1.5)
    expect(gag?.reprisal?.maxCoefficient).toBeLessThanOrEqual(3.5)
    expect(gag?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(gag?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    expect(summon?.effects).toEqual([1, 2, 3].map(() => ({ kind: 'summon', enemyId: 'murmur-moth', level: 66 })))
    expect(quietAdvocate.overrides?.maxHp).toBeGreaterThanOrEqual(6 * 1400)
    expect(quietAdvocate.overrides?.maxHp).toBeLessThanOrEqual(13 * 1400)
    expect(quietAdvocate.overrides?.power).toBeGreaterThanOrEqual(Math.round(1.2 * 74))
    expect(quietAdvocate.overrides?.power).toBeLessThanOrEqual(3 * 74)
  })

  it('builds the four encounters', () => {
    expect(mothSwarm.members.map((member) => member.level)).toEqual([63, 63, 63, 63])
    expect(galleryMixed.members.map((member) => [member.enemyId, member.level])).toEqual([['hushed-clerk', 65], ['writ-keeper', 65]])
    expect(galleryDeep.members.map((member) => [member.enemyId, member.level])).toEqual([['murmur-moth', 66], ['murmur-moth', 66], ['hushed-clerk', 66], ['writ-keeper', 66]])
    expect(toExpeditionEncounter(advocateEncounter).enemies[0]).toMatchObject({ materialId: 'tollbrass', baseQuantity: 12 })
  })

  it('pays about 35-45 gallery-mixed fights per level at level 66', () => {
    const level = 66
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      galleryMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    console.log('gallery-mixed fights per level', fights)
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Oathless Foundry enemies', () => {
  const FOUNDRY_REGULARS = [chainedConvict, nailcaster]

  it('registers the two regulars with their level ranges and tollbrass drops', () => {
    for (const def of FOUNDRY_REGULARS) {
      expect(enemies[def.id]).toBe(def)
      expect([def.levelMin, def.levelMax]).toEqual([64, 68])
      expect(def.drop?.materialId).toBe('tollbrass')
    }
  })

  it('has no status, barrier breaker or regular Reprisal', () => {
    for (const def of FOUNDRY_REGULARS) {
      for (const skill of def.skills ?? []) {
        expect(skill.breaksBarrier, skill.id).toBeUndefined()
        expect(skill.reprisal, skill.id).toBeUndefined()
        expect(skill.effects.some((effect) => effect.kind === 'applyStatus'), skill.id).toBe(false)
      }
    }
  })

  it('keeps the Headsman inside its ranges, with a Reprisal usable in either stance', () => {
    const [axe, sentence, summon] = foundryHeadsman.skills ?? []
    expect(foundryHeadsman.traitIds).toContain('stance-cycle')
    expect(axe?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(axe?.telegraphMs).toBeLessThanOrEqual(3500)
    expect(axe?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(axe?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(sentence?.interruptMaxHpFraction).toBeUndefined()
    expect(sentence?.reprisal?.perMaxHpPercent).toBeGreaterThanOrEqual(0.2)
    expect(sentence?.reprisal?.perMaxHpPercent).toBeLessThanOrEqual(0.8)
    expect(sentence?.reprisal?.maxCoefficient).toBeGreaterThanOrEqual(1.5)
    expect(sentence?.reprisal?.maxCoefficient).toBeLessThanOrEqual(3.5)
    expect(sentence?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(sentence?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    expect(summon?.effects).toEqual([1, 2].map(() => ({ kind: 'summon', enemyId: 'chained-convict', level: 67 })))
    expect(foundryHeadsman.overrides?.maxHp).toBeGreaterThanOrEqual(7810)
    expect(foundryHeadsman.overrides?.maxHp).toBeLessThanOrEqual(17040)
    expect(foundryHeadsman.overrides?.power).toBeGreaterThanOrEqual(90)
    expect(foundryHeadsman.overrides?.power).toBeLessThanOrEqual(225)
    expect(toExpeditionEncounter(headsmanEncounter).enemies[0]).toMatchObject({ materialId: 'tollbrass', baseQuantity: 12 })
  })

  it('builds the three regular encounters', () => {
    expect(convictEncounter.members.map((member) => [member.enemyId, member.level])).toEqual([['chained-convict', 64]])
    expect(foundryMixed.members.map((member) => [member.enemyId, member.level])).toEqual([['chained-convict', 66], ['nailcaster', 66]])
    expect(foundryDeep.members.map((member) => [member.enemyId, member.level])).toEqual([['chained-convict', 67], ['chained-convict', 67], ['nailcaster', 67]])
  })

  it('pays about 35-45 foundry-mixed fights per level at level 67', () => {
    const level = 67
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      foundryMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    console.log('foundry-mixed fights per level', fights)
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})
