import { describe, expect, it } from 'vitest'

import { xpFromEnemies } from '../sim/progression.ts'
import { deriveEnemyStats } from '../sim/stats.ts'

import { cisternMixed, encounters, orchardMixed, wardsMixed } from './encounters.ts'
import { cisternAlmoner, cisternSleeper, enemies, fontCupbearer, graftSurgeon, graftTender, lamplessPorter, lindenPatient, matronEverwake, nightNurse, nightOrderly, orchardPruner, wardSister } from './enemies.ts'
import { referenceHeroAtLevel } from './heroes.ts'

const ALL = [lindenPatient, nightOrderly, wardSister, lamplessPorter]

describe('Linden Wards enemies', () => {
  it('registers the four enemies with heartresin drops', () => {
    for (const def of ALL) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('heartresin')
    }
    expect(lamplessPorter.elite).toBe(true)
  })

  it('has no Bleed, Poison or Wither', () => {
    for (const def of ALL) {
      for (const skill of def.skills ?? []) {
        for (const effect of skill.effects) {
          if (effect.kind === 'applyStatus') expect(['bleed', 'poison', 'wither'], `${def.id} ${skill.id}`).not.toContain(effect.statusId)
        }
      }
    }
  })

  it('gives the mender the lowest Armor and Resistance, and never the front slot', () => {
    const stats = (id: string) => {
      const def = enemies[id]!
      return deriveEnemyStats({ level: 73, archetype: def.archetype, elite: def.elite, overrides: def.overrides })
    }
    for (const other of ['linden-patient', 'night-orderly', 'lampless-porter']) {
      expect(stats('ward-sister').armor).toBeLessThan(stats(other).armor)
      expect(stats('ward-sister').resistance).toBeLessThan(stats(other).resistance)
    }
    for (const id of ['orderly', 'patient-pair', 'wards-mixed', 'wards-deep', 'lampless-porter']) {
      expect(encounters[id]!.members.find((member) => member.slot === 0)?.enemyId, id).not.toBe('ward-sister')
    }
  })

  it('pays about 35-45 wards-mixed fights per level at level 72', () => {
    const level = 72
    const hero = referenceHeroAtLevel('warrior', level)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      wardsMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = Math.round(50 * level ** 1.5) / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Stillwater Cisterns enemies', () => {
  const CISTERNS = [cisternSleeper, fontCupbearer, cisternAlmoner]
  const stats = (id: string) => {
    const def = enemies[id]!
    return deriveEnemyStats({ level: 76, archetype: def.archetype, elite: def.elite, overrides: def.overrides })
  }

  it('registers the three enemies with heartresin drops and no Bleed, Poison or Wither', () => {
    for (const def of CISTERNS) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('heartresin')
      for (const skill of def.skills ?? []) expect(skill.effects.some((effect) => effect.kind === 'applyStatus'), skill.id).toBe(false)
    }
    expect(cisternAlmoner.elite).toBe(true)
  })

  it('gives the mender the lowest Armor and Resistance, and never the front slot', () => {
    for (const other of ['cistern-sleeper', 'cistern-almoner']) {
      expect(stats('font-cupbearer').armor).toBeLessThan(stats(other).armor)
      expect(stats('font-cupbearer').resistance).toBeLessThan(stats(other).resistance)
    }
    for (const id of ['sleeper', 'sleeper-pair', 'cistern-mixed', 'cistern-deep', 'cistern-almoner']) {
      expect(encounters[id]!.members.find((member) => member.slot === 0)?.enemyId, id).not.toBe('font-cupbearer')
    }
  })

  it('pays about 35-45 cistern-mixed fights per level at level 75', () => {
    const level = 75
    const hero = referenceHeroAtLevel('warrior', level)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      cisternMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = Math.round(50 * level ** 1.5) / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Suture Orchard enemies', () => {
  const ORCHARD = [orchardPruner, graftTender, graftSurgeon]
  const stats = (id: string) => {
    const def = enemies[id]!
    return deriveEnemyStats({ level: 77, archetype: def.archetype, elite: def.elite, overrides: def.overrides })
  }

  it('registers the three enemies with heartresin drops and no Bleed, Poison or Wither', () => {
    for (const def of ORCHARD) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('heartresin')
      for (const skill of def.skills ?? []) expect(skill.effects.some((effect) => effect.kind === 'applyStatus'), skill.id).toBe(false)
    }
    expect(graftSurgeon.elite).toBe(true)
  })

  it('gives the mender the lowest Armor and Resistance, and never the front slot', () => {
    for (const other of ['orchard-pruner', 'graft-surgeon']) {
      expect(stats('graft-tender').armor).toBeLessThan(stats(other).armor)
      expect(stats('graft-tender').resistance).toBeLessThan(stats(other).resistance)
    }
    for (const id of ['pruner', 'pruner-pair', 'orchard-mixed', 'orchard-deep', 'graft-surgeon']) {
      expect(encounters[id]!.members.find((member) => member.slot === 0)?.enemyId, id).not.toBe('graft-tender')
    }
  })

  it('pays about 35-45 orchard-mixed fights per level at level 76', () => {
    const level = 76
    const hero = referenceHeroAtLevel('warrior', level)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      orchardMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = Math.round(50 * level ** 1.5) / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Last Bedside enemies', () => {
  const stats = (id: string) => {
    const def = enemies[id]!
    return deriveEnemyStats({ level: 79, archetype: def.archetype, elite: def.elite, overrides: def.overrides })
  }

  it('registers the Matron and her nurse with heartresin drops and no statuses', () => {
    for (const def of [matronEverwake, nightNurse]) {
      expect(enemies[def.id]).toBe(def)
      expect(def.drop?.materialId).toBe('heartresin')
      for (const skill of def.skills ?? []) expect(skill.effects.some((effect) => effect.kind === 'applyStatus'), skill.id).toBe(false)
    }
    expect(matronEverwake.boss).toBe(true)
    expect(matronEverwake.echoRank).toBeUndefined()
  })

  it('stands alone at level 79 and has phase pressure as her only enrage', () => {
    expect(encounters['matron-everwake']!.members).toEqual([{ enemyId: 'matron-everwake', slot: 0, level: 79 }])
    expect(matronEverwake.timePressure).toBeUndefined()
    expect(matronEverwake.phases?.filter((phase) => phase.pressureIntervalMs !== undefined).map((phase) => phase.phase)).toEqual([3])
  })

  it('calls Night Nurses on entering phases 2 and 3', () => {
    const calls = (matronEverwake.skills ?? []).filter((skill) => skill.trigger === 'phase')
    expect(calls.map((skill) => [skill.phase, skill.effects.length])).toEqual([[2, 2], [3, 2]])
    for (const skill of calls) for (const effect of skill.effects) expect(effect).toMatchObject({ kind: 'summon', enemyId: 'night-nurse', level: 79 })
  })

  it('gives the nurse lower Armor and Resistance than the Matron', () => {
    expect(stats('night-nurse').armor).toBeLessThan(stats('matron-everwake').armor)
    expect(stats('night-nurse').resistance).toBeLessThan(stats('matron-everwake').resistance)
  })
})
