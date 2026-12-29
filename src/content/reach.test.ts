import { describe, expect, it } from 'vitest'

import { createCombat, stepCombat } from '../sim/combat.ts'
import { onEnemyHpChanged } from '../sim/enemyAi.ts'
import { xpFromEnemies } from '../sim/progression.ts'
import { deriveEnemyStats } from '../sim/stats.ts'
import type { CombatActor, CombatSetup, CombatState, GameDefs } from '../sim/types.ts'

import { alphaEncounter, barrowDeep, barrowMixed, encounters, hierophantEncounter, houndPair, mereDeep, mereMixed, passDeep, passMixed, regentEncounter, sentinelEncounter, thaneEncounter, toExpeditionEncounter, wightEncounter, wispSwarm } from './encounters.ts'
import { barrowWight, bladeEcho, cairnArcher, cairnThane, enemies, fallenArbalist, frostboundSentinel, glassHierophant, mirrorShade, paleRegent, rimecaller, rimefangAlpha, rimeHound, shiverglassWisp } from './enemies.ts'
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
    expect(rimecaller).toMatchObject({ archetype: 'support', levelMin: 40, levelMax: 47 })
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

  it('defines Rend, a chilling interruptible Howl and the Hound summon', () => {
    const [rend, howl, summon] = rimefangAlpha.skills ?? []
    expect(rend).toMatchObject({ id: 'rimefang-rend', coefficient: 1.2, school: 'physical', cooldownSeconds: 6, telegraphMs: 1500 })
    expect(rend).not.toHaveProperty('interruptMaxHpFraction')
    expect(howl).toMatchObject({ id: 'howl', school: 'magical', telegraphMs: 2000, canCrit: false, cooldownSeconds: 10 })
    expect(howl?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(howl?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    // Step 15.8: Howl chills three times and Rend once, at one shared chance; an Evasion buff sidesteps Rend.
    const chills = (skill: typeof rend) => (skill?.effects ?? []).filter((effect) => effect.kind === 'applyStatus' && effect.statusId === 'chill')
    expect(chills(howl)).toHaveLength(3)
    expect(chills(rend)).toHaveLength(1)
    for (const effect of [...chills(rend), ...chills(howl)]) {
      expect(effect.kind === 'applyStatus' ? effect.baseChance : 0).toBeGreaterThanOrEqual(0.4)
      expect(effect.kind === 'applyStatus' ? effect.baseChance : 1).toBeLessThanOrEqual(0.8)
    }
    expect(rend?.sidestepDamageFraction).toBeGreaterThanOrEqual(0.3)
    expect(rend?.sidestepDamageFraction).toBeLessThanOrEqual(0.5)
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

describe('Shiverglass Mere enemies', () => {
  it('registers the three new enemies', () => {
    expect(enemies['shiverglass-wisp']).toBe(shiverglassWisp)
    expect(enemies['mirror-shade']).toBe(mirrorShade)
    expect(enemies['glass-hierophant']).toBe(glassHierophant)
  })

  it('gives the Wisp a swarm death burst that can chill and a rimesteel drop', () => {
    expect(shiverglassWisp).toMatchObject({ archetype: 'swarm', levelMin: 43, levelMax: 47, school: 'magical' })
    expect(shiverglassWisp.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 1 })
    const burst = shiverglassWisp.skills?.[0]
    expect(burst).toMatchObject({ id: 'glass-burst', coefficient: 0.6, school: 'magical', telegraphMs: 1000, trigger: 'death' })
    expect(burst?.effects[1]).toEqual({ kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 })
  })

  it('chills the hero from a Wisp that has died', () => {
    let chilled = 0
    for (let seed = 1; seed <= 20; seed += 1) {
      const { state, defs } = open([{ defId: 'shiverglass-wisp', slot: 0, level: 43 }, { defId: 'shiverglass-wisp', slot: 1, level: 43 }], seed)
      const wisp = actorAt(state, 0)
      state.hero.hp = 1_000_000
      state.hero.maxHp = 1_000_000
      actorAt(state, 1).nextReadyMs = 1_000_000
      wisp.nextReadyMs = 1_000_000
      wisp.hp = 1
      stepUntil(state, defs, () => state.hero.statuses.chill !== null, 20_000)
      if (state.hero.statuses.chill !== null) chilled += 1
    }
    expect(chilled).toBeGreaterThan(0)
  })

  it('gives the Mirror Shade a Shatter Ray that exposes Resistance', () => {
    expect(mirrorShade).toMatchObject({ archetype: 'skirmisher', levelMin: 43, levelMax: 47, school: 'magical' })
    expect(mirrorShade.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 3 })
    const ray = mirrorShade.skills?.[0]
    expect(ray).toMatchObject({ id: 'shatter-ray', coefficient: 1.8, school: 'magical', telegraphMs: 2000, cooldownSeconds: 9 })
    expect(ray?.effects[1]).toEqual({ kind: 'applyStatus', statusId: 'expose', baseChance: 1, resistanceMagnitude: 0.2 })
  })

  it('spawns the Hierophant as a level-46 elite whose heavy hit is a telegraphed, interruptible Shatterstorm', () => {
    const { state } = open([{ defId: 'glass-hierophant', slot: 0 }])
    const hierophant = actorAt(state, 0)
    expect(hierophant.level).toBe(46)
    expect(hierophant.elite).toBe(true)
    expect(hierophant.stance).toBeNull()
    expect(hierophant.maxHp).toBe(glassHierophant.overrides?.maxHp)
    expect(glassHierophant.overrides).toMatchObject({ consistency: 25, actionTime: 2.2 })
    expect(glassHierophant.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 12 })
    const [storm, summon] = glassHierophant.skills ?? []
    expect(storm).toMatchObject({ id: 'shatterstorm', coefficient: 2.8, school: 'magical', canCrit: false, cooldownSeconds: 7 })
    expect(storm?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(storm?.telegraphMs).toBeLessThanOrEqual(3000)
    expect(storm?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(storm?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(storm?.effects.filter((effect) => effect.kind === 'applyStatus' && effect.statusId === 'chill')).toHaveLength(2)
    expect(summon).toMatchObject({ trigger: 'hp', telegraphMs: 2000 })
    expect(summon?.effects).toHaveLength(3)
  })

  it('summons three Wisps when the Hierophant falls below the summon line', () => {
    const { state, defs } = open([{ defId: 'glass-hierophant', slot: 0 }])
    const hierophant = actorAt(state, 0)
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    hierophant.cooldowns['shatterstorm'] = 1_000_000
    hierophant.nextReadyMs = 10
    hierophant.hp = hierophant.maxHp * 0.3
    onEnemyHpChanged(state, hierophant, state.timeMs)
    stepUntil(state, defs, () => state.enemies.filter((enemy) => enemy.defId === 'shiverglass-wisp').length >= 3, 10_000)
    const wisps = state.enemies.filter((enemy) => enemy.defId === 'shiverglass-wisp')
    expect(wisps).toHaveLength(3)
    expect(wisps.every((wisp) => wisp.summon && wisp.xp === 0 && wisp.level === 46)).toBe(true)
  })

  it('lays out the encounters, their drops and their gold', () => {
    expect(wispSwarm.members.map((member) => [member.enemyId, member.level])).toEqual(Array.from({ length: 4 }, () => ['shiverglass-wisp', 43]))
    expect(mereMixed.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['mirror-shade', 45],
      ['rimecaller', 45],
    ])
    expect(mereDeep.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['shiverglass-wisp', 46],
      ['shiverglass-wisp', 46],
      ['mirror-shade', 46],
      ['rimecaller', 46],
    ])
    expect(hierophantEncounter.members).toEqual([{ enemyId: 'glass-hierophant', slot: 0, level: 46 }])
    for (const id of ['wisp-swarm', 'mere-mixed', 'mere-deep', 'glass-hierophant']) expect(encounters[id], id).toBeDefined()
    expect(toExpeditionEncounter(hierophantEncounter).enemies[0]).toMatchObject({ materialId: 'rimesteel', baseQuantity: 12, gold: 138 })
  })

  it('pays about 35-45 mere-mixed fights per level at level 46', () => {
    const level = 46
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      mereMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Hailstone Barrow enemies', () => {
  it('registers the three new enemies', () => {
    expect(enemies['barrow-wight']).toBe(barrowWight)
    expect(enemies['cairn-archer']).toBe(cairnArcher)
    expect(enemies['cairn-thane']).toBe(cairnThane)
  })

  it('gives the Wight regeneration and the Archer a copy of the Arbalist bolt', () => {
    expect(barrowWight).toMatchObject({ archetype: 'standard', levelMin: 44, levelMax: 48, school: 'physical', traitIds: ['regeneration'] })
    expect(barrowWight.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 4 })
    expect(cairnArcher).toMatchObject({ archetype: 'burst', levelMin: 44, levelMax: 48, school: 'physical' })
    expect(cairnArcher.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 3 })
    const bolt = cairnArcher.skills?.[0]
    const aimed = fallenArbalist.skills?.[0]
    expect(bolt).toEqual({ ...aimed, id: 'cairn-bolt', name: 'Cairn Bolt', tag: 'cairn-bolt' })
  })

  it('spawns the Thane as a level-47 elite that cycles stances, with two telegraphed attacks inside their ranges', () => {
    const { state } = open([{ defId: 'cairn-thane', slot: 0 }])
    const thane = actorAt(state, 0)
    expect(thane.level).toBe(47)
    expect(thane.elite).toBe(true)
    expect(thane.stance).not.toBeNull()
    expect(thane.maxHp).toBe(cairnThane.overrides?.maxHp)
    expect(cairnThane.overrides).toMatchObject({ consistency: 25, actionTime: 2.2 })
    expect(cairnThane.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 12 })
    const [slam, rend, summon] = cairnThane.skills ?? []
    expect(slam).toMatchObject({ id: 'avalanche-slam', coefficient: 2.8, school: 'physical', canCrit: false, cooldownSeconds: 7 })
    expect(slam?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(slam?.telegraphMs).toBeLessThanOrEqual(3000)
    expect(slam?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(slam?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    expect(slam?.effects[1]).toMatchObject({ kind: 'applyStatus', statusId: 'stun' })
    expect(rend?.telegraphMs).toBeGreaterThanOrEqual(1200)
    expect(rend?.telegraphMs).toBeLessThanOrEqual(2000)
    expect(rend?.interruptMaxHpFraction).toBeUndefined()
    expect(rend?.effects[1]).toEqual({ kind: 'applyStatus', statusId: 'expose', baseChance: 1, armorMagnitude: 0.2 })
    expect(summon).toMatchObject({ trigger: 'hp', telegraphMs: 2000 })
    expect(summon?.effects).toHaveLength(2)
  })

  it('summons two Wights when the Thane falls below the summon line', () => {
    const { state, defs } = open([{ defId: 'cairn-thane', slot: 0 }])
    const thane = actorAt(state, 0)
    state.hero.hp = 1_000_000
    state.hero.maxHp = 1_000_000
    state.hero.nextReadyMs = 1_000_000
    thane.cooldowns['avalanche-slam'] = 1_000_000
    thane.cooldowns['cairn-rend'] = 1_000_000
    thane.nextReadyMs = 10
    thane.hp = thane.maxHp * 0.3
    onEnemyHpChanged(state, thane, state.timeMs)
    stepUntil(state, defs, () => state.enemies.filter((enemy) => enemy.defId === 'barrow-wight').length >= 2, 10_000)
    const wights = state.enemies.filter((enemy) => enemy.defId === 'barrow-wight')
    expect(wights).toHaveLength(2)
    expect(wights.every((wight) => wight.summon && wight.xp === 0 && wight.level === 47)).toBe(true)
  })

  it('lays out the encounters, their drops and their gold', () => {
    expect(wightEncounter.members).toEqual([{ enemyId: 'barrow-wight', slot: 0, level: 44 }])
    expect(barrowMixed.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['barrow-wight', 46],
      ['cairn-archer', 46],
    ])
    expect(barrowDeep.members.map((member) => [member.enemyId, member.level])).toEqual([
      ['barrow-wight', 47],
      ['barrow-wight', 47],
      ['cairn-archer', 47],
    ])
    expect(thaneEncounter.members).toEqual([{ enemyId: 'cairn-thane', slot: 0, level: 47 }])
    for (const id of ['wight', 'barrow-mixed', 'barrow-deep', 'cairn-thane']) expect(encounters[id], id).toBeDefined()
    expect(toExpeditionEncounter(thaneEncounter).enemies[0]).toMatchObject({ materialId: 'rimesteel', baseQuantity: 12, gold: 141 })
  })

  it('pays about 35-45 barrow-mixed fights per level at level 47', () => {
    const level = 47
    const hero = referenceHeroAtLevel('warrior', level)
    const perLevel = Math.round(50 * level ** 1.5)
    const xp = xpFromEnemies(
      level,
      hero.attributes.spirit,
      barrowMixed.members.map((member) => {
        const def = enemies[member.enemyId]!
        return { xp: deriveEnemyStats({ level: member.level, archetype: def.archetype, elite: def.elite, overrides: def.overrides }).xp, level: member.level, summon: false }
      }),
    )
    const fights = perLevel / xp
    expect(fights).toBeGreaterThanOrEqual(35)
    expect(fights).toBeLessThanOrEqual(45)
  })
})

describe('Pale Regent', () => {
  function openRegent(): { state: CombatState; defs: GameDefs } {
    const { state, defs } = open([{ defId: 'pale-regent', slot: 0, level: 50 }])
    state.hero.maxHp = 1_000_000
    state.hero.hp = 1_000_000
    return { state, defs }
  }

  function dropTo(state: CombatState, defs: GameDefs, fraction: number): void {
    const boss = actorAt(state, 0)
    boss.hp = Math.floor(boss.maxHp * fraction)
    onEnemyHpChanged(state, boss, state.timeMs)
    const until = state.timeMs + 100
    while (state.outcome === 'ongoing' && state.timeMs < until) stepCombat(state, defs)
  }

  it('registers the boss, its level-50 encounter and the Blade Echo level range', () => {
    expect(enemies['pale-regent']).toBe(paleRegent)
    expect(encounters['pale-regent']).toBe(regentEncounter)
    expect(regentEncounter.members).toEqual([{ enemyId: 'pale-regent', slot: 0, level: 50 }])
    expect(paleRegent.boss).toBe(true)
    expect([paleRegent.echoRank, paleRegent.echoGrowth]).toEqual([true, 1.26])
    expect(paleRegent.timePressure).toBeUndefined()
    expect(paleRegent.drop).toEqual({ materialId: 'rimesteel', baseQuantity: 15 })
    // Step 16.4 raised the ceiling to 60 for the Lightless Queen's Court, Step 17.4 to 70 for the Last Arbiter's; the Regent still summons it at level 50.
    expect([bladeEcho.levelMin, bladeEcho.levelMax]).toEqual([20, 70])
    expect(toExpeditionEncounter(regentEncounter).enemies[0]).toMatchObject({ gold: 150, materialId: 'rimesteel', baseQuantity: 15 })
  })

  it('has the designed starting stats at level 50 inside the recorded ranges', () => {
    const stats = deriveEnemyStats({ level: 50, archetype: 'standard', overrides: paleRegent.overrides })
    expect([stats.accuracy, stats.evasion, stats.consistency, stats.actionTime]).toEqual([60, 35, 50, 2.2])
    expect(stats.maxHp).toBeGreaterThanOrEqual(8640)
    expect(stats.maxHp).toBeLessThanOrEqual(14040)
    expect(stats.power).toBeGreaterThanOrEqual(75)
    expect(stats.power).toBeLessThanOrEqual(116)
    expect(stats.armor).toBeGreaterThanOrEqual(105)
    expect(stats.armor).toBeLessThanOrEqual(210)
    expect(stats.resistance).toBeGreaterThanOrEqual(53)
    expect(stats.resistance).toBeLessThanOrEqual(158)
  })

  it('limits its skills to their phases, keeps its heavy hits telegraphed and inside their ranges', () => {
    expect(paleRegent.skills?.map((skill) => [skill.id, skill.phases ?? null])).toEqual([
      ['glacial-verdict', null],
      ['rime-mantle', [1]],
      ['hoarfrost-lance', [2]],
      ['whiteout-pulse', [3]],
      ['summon-rime-court', null],
    ])
    const [verdict, , lance, pulse] = paleRegent.skills ?? []
    expect(verdict?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(verdict?.telegraphMs).toBeLessThanOrEqual(3000)
    expect(verdict?.interruptMaxHpFraction).toBeGreaterThanOrEqual(0.04)
    expect(verdict?.interruptMaxHpFraction).toBeLessThanOrEqual(0.08)
    const stun = verdict?.effects[1]
    expect(stun).toMatchObject({ kind: 'applyStatus', statusId: 'stun' })
    expect(stun?.kind === 'applyStatus' ? stun.baseChance : 0).toBeGreaterThanOrEqual(0.4)
    expect(lance?.telegraphMs).toBeGreaterThanOrEqual(2000)
    expect(lance?.telegraphMs).toBeLessThanOrEqual(3000)
    expect(pulse?.telegraphMs).toBeGreaterThanOrEqual(1500)
    expect(pulse?.telegraphMs).toBeLessThanOrEqual(2500)
    // Step 15.8: Fade Back only partly dodges the Regent heavies, one shared value of at most 0.5 (the Ward Charm share).
    for (const skill of [verdict, lance, pulse]) {
      expect(skill?.dodgedDamageFraction).toBe(verdict?.dodgedDamageFraction)
      expect(skill?.dodgedDamageFraction).toBeGreaterThanOrEqual(0.2)
      expect(skill?.dodgedDamageFraction).toBeLessThanOrEqual(0.5)
    }
    for (const skill of paleRegent.skills ?? []) {
      for (const effect of skill.effects) {
        if (effect.kind === 'applyStatus') expect(['stun', 'chill']).toContain(effect.statusId)
      }
    }
    expect(paleRegent.phases?.map((phase) => [phase.phase, phase.atOrBelowHpFraction ?? 1])).toEqual([
      [1, 1],
      [2, 0.65],
      [3, 0.3],
    ])
  })

  it('summons one level-50 Blade Echo at phase 2, and phase 3 starts the pressure', () => {
    const { state, defs } = openRegent()
    dropTo(state, defs, 0.64)
    const boss = actorAt(state, 0)
    expect(boss.bossPhase).toBe(2)
    const court = state.enemies.slice(1)
    expect(court.map((actor) => [actor.defId, actor.level, actor.summon])).toEqual([['blade-echo', 50, true]])
    expect(court[0]!.maxHp).toBe(Math.round(boss.maxHp * 0.15))
    expect(court[0]!.actionTimeMs).toBe(1650)
    dropTo(state, defs, 0.29)
    expect(boss.bossPhase).toBe(3)
    expect(boss.pressureMaxStacks).toBe(10)
    expect(boss.pressureIntervalMs).toBeGreaterThanOrEqual(2000)
    expect(boss.pressureIntervalMs).toBeLessThanOrEqual(4000)
    expect(state.enemies).toHaveLength(2)
  })
})
