import { describe, expect, it } from 'vitest'

import { nodes, routes } from '../content/world.ts'
import { REGENT_BONUS, SOVEREIGN_BONUS, bossFaced } from './reincarnation.ts'
import type { ExpeditionState } from '../sim/expedition.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { bonusesDue, reincarnate } from './reincarnation.ts'
import { ELITE_ENEMY_IDS, REMEMBERED_BOSS_IDS, unionElites } from './remembered.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, serializeSave, type SaveData } from './save.ts'
import { canStartRoute, fightNodeIds, nodeStatus, recordProgress, routeInfo } from './world.ts'

function heroSave(): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return made.save
}

function hero(save: SaveData) {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

function withHero(save: SaveData, patch: Partial<ReturnType<typeof hero>>): SaveData {
  return { ...save, heroes: save.heroes.map((entry, index) => (index === 0 ? { ...entry, ...patch } : entry)) }
}

function withDiscoveries(save: SaveData, ids: string[]): SaveData {
  return { ...save, account: { ...save.account, discoveries: [...save.account.discoveries, ...ids] } }
}

function victoryFor(expedition: ExpeditionState, count: number): void {
  expedition.history = expedition.opening.slice(0, count).map((encounter, index) => ({
    index,
    encounterId: encounter.id,
    seed: index,
    outcome: 'victory' as const,
    durationMs: 1000,
  }))
}

const pass = nodes['frostfall-pass']!

describe('Frostfall Pass gate', () => {
  it('is hidden until discovered, then open only for a hero who has beaten the Sovereign', () => {
    const base = heroSave()
    expect(nodeStatus(pass, base, hero(base))).toEqual({ state: 'locked', reason: 'Not discovered yet.' })
    const found = withDiscoveries(base, ['node:frostfall-pass'])
    expect(nodeStatus(pass, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Sundered Sovereign first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['sundered-sovereign'] })
    expect(nodeStatus(pass, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
  })

  it('stays open in life 2 by memory of the Sovereign, while the Breach (a fracture gate) does not', () => {
    const save = withDiscoveries(withHero(heroSave(), { defeatedEnemyIds: ['sundered-sovereign'], bossLossThisLife: true }), ['node:frostfall-pass', 'node:frontier-breach'])
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    const next = result.save
    expect(hero(next).defeatedEnemyIds).toEqual([])
    expect(hero(next).rememberedEnemyIds).toEqual(['sundered-sovereign'])
    expect(nodeStatus(pass, next, hero(next))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(nodeStatus(nodes['frontier-breach']!, next, hero(next)).state).toBe('locked')
    expect(canStartRoute(next, 'pale-pass').ok).toBe(true)
  })

  it('remembers the Sovereign and the Alpha in the lists', () => {
    expect(REMEMBERED_BOSS_IDS).toEqual(['sundered-sovereign', 'pale-regent', 'lightless-queen', 'last-arbiter'])
    expect(ELITE_ENEMY_IDS).toContain('rimefang-alpha')
    expect(unionElites(undefined, ['sundered-sovereign', 'fractured-warden', 'rimefang-alpha'])).toEqual(['sundered-sovereign', 'rimefang-alpha'])
  })

  it('backfills the Sovereign from an earlier life for a save that already has a remembered list', () => {
    const old = withHero(heroSave(), { lives: 1, claimedBonuses: ['elite:rootmaw-stalker', 'boss:sundered-sovereign'], rememberedEnemyIds: ['rootmaw-stalker'] })
    const parsed = parseSave(serializeSave(old))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(hero(parsed.data).rememberedEnemyIds).toEqual(['rootmaw-stalker', 'sundered-sovereign'])
    expect(() => assertSaveData(parsed.data)).not.toThrow()
    const fresh = withHero(heroSave(), { lives: 0, claimedBonuses: [], rememberedEnemyIds: ['rootmaw-stalker'] })
    const again = parseSave(serializeSave(fresh))
    expect(again.ok && hero(again.data).rememberedEnemyIds).toEqual(['rootmaw-stalker'])
    expect(SOVEREIGN_BONUS).toBe(30)
  })
})

describe('travel-only legs', () => {
  it('clearing the Road does not reveal the Pass', () => {
    const base = heroSave()
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(hero(next).clearedNodeIds).toEqual(['splintered-road'])
    expect(next.account.discoveries).not.toContain('node:frostfall-pass')
    expect(next.account.discoveries).toContain('node:withered-grove')
  })

  it('clearing the Frontier Breach reveals the Pass', () => {
    const base = heroSave()
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'frontier-breach', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    const next = recordProgress(save)
    expect(hero(next).defeatedEnemyIds).toContain('sundered-sovereign')
    expect(next.account.discoveries).toContain('node:frostfall-pass')
  })
})

describe('pale-pass route', () => {
  it('runs Greyhaven, the Road and the Pass with the Pass elite last, and drops only at the Pass', () => {
    const route = routes['pale-pass']!
    expect(route.nodeIds).toEqual(['greyhaven', 'splintered-road', 'frostfall-pass'])
    const fights = fightNodeIds(route)
    expect(fights.slice(-4)).toEqual(['frostfall-pass', 'frostfall-pass', 'frostfall-pass', 'frostfall-pass'])
    const base = withDiscoveries(heroSave(), ['node:frostfall-pass'])
    const info = routeInfo('pale-pass', base)
    expect(info.levels).toEqual({ min: 1, max: 44 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Rime Hound', 'Frostbound Sentinel', 'Rimecaller', 'Rimefang Alpha']))
    expect(info.resources).toContainEqual({ name: 'Rime Vein', materialId: 'rimesteel', quantity: 3 })
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['sundered-sovereign'] })), 'pale-pass', 1)
    expect(started.opening.at(-1)?.id).toBe('rimefang-alpha')
    expect(started.opening.slice(0, 3).every((encounter) => encounter.enemies.every((enemy) => enemy.materialId === undefined))).toBe(true)
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('rimesteel')
  })
})

describe('Frostfall Pass Legacy', () => {
  it('pays +3 once for the first Alpha defeat and +2 for the first Pass clear', () => {
    const base = heroSave()
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id.includes('rimefang') || bonus.id === 'zone:frostfall-pass')).toBe(false)
    const beaten = withHero(base, { defeatedEnemyIds: ['rimefang-alpha'], firstClearIds: ['frostfall-pass'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:rimefang-alpha')).toMatchObject({ amount: 3, text: 'First defeat of the Rimefang Alpha' })
    expect(due.find((bonus) => bonus.id === 'zone:frostfall-pass')).toMatchObject({ amount: 2, text: 'First clear of the Frostfall Pass' })
    const claimed = withHero(base, { defeatedEnemyIds: ['rimefang-alpha'], firstClearIds: ['frostfall-pass'], claimedBonuses: ['elite:rimefang-alpha', 'zone:frostfall-pass'] })
    expect(bonusesDue(hero(claimed))).toEqual([])
  })

  it('remembers the Alpha across lives', () => {
    const save = withHero(heroSave(), { defeatedEnemyIds: ['sundered-sovereign', 'rimefang-alpha'], bossLossThisLife: true })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).rememberedEnemyIds).toEqual(['sundered-sovereign', 'rimefang-alpha'])
    expect(hero(result.save).claimedBonuses).toEqual(expect.arrayContaining(['elite:rimefang-alpha', 'boss:sundered-sovereign']))
  })
})

describe('Shiverglass Mere', () => {
  const mere = nodes['shiverglass-mere']!

  it('opens for a hero who has beaten the Alpha, now or in an earlier life', () => {
    const found = withDiscoveries(heroSave(), ['node:frostfall-pass', 'node:shiverglass-mere'])
    expect(nodeStatus(mere, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Rimefang Alpha first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['rimefang-alpha'] })
    expect(nodeStatus(mere, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const save = withHero(found, { defeatedEnemyIds: ['sundered-sovereign', 'rimefang-alpha'], bossLossThisLife: true })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(mere, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'shiverglass-mere').ok).toBe(true)
  })

  it('is revealed by clearing the Pass, not the Road', () => {
    const base = heroSave()
    const road: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(road.expedition!, 3)
    expect(recordProgress(road).account.discoveries).not.toContain('node:shiverglass-mere')
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'pale-pass', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    expect(recordProgress(save).account.discoveries).toContain('node:shiverglass-mere')
  })

  it('runs Greyhaven, the Road and the Mere with the elite last, and drops rimesteel only at the Mere', () => {
    expect(fightNodeIds(routes['shiverglass-mere']!).slice(-3)).toEqual(['shiverglass-mere', 'shiverglass-mere', 'shiverglass-mere'])
    const base = withDiscoveries(heroSave(), ['node:shiverglass-mere'])
    const info = routeInfo('shiverglass-mere', base)
    expect(info.levels).toEqual({ min: 1, max: 47 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Shiverglass Wisp', 'Mirror Shade', 'Rimecaller', 'Glass Hierophant']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['rimefang-alpha'] })), 'shiverglass-mere', 1)
    expect(started.opening.at(-1)?.id).toBe('glass-hierophant')
    expect(started.opening.slice(0, 3).every((encounter) => encounter.enemies.every((enemy) => enemy.materialId === undefined))).toBe(true)
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('rimesteel')
  })

  it('pays +3 once for the first Hierophant defeat, +2 for the first Mere clear, and remembers the Hierophant', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['glass-hierophant'], firstClearIds: ['shiverglass-mere'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:glass-hierophant')).toMatchObject({ amount: 3, text: 'First defeat of the Glass Hierophant' })
    expect(due.find((bonus) => bonus.id === 'zone:shiverglass-mere')).toMatchObject({ amount: 2, text: 'First clear of the Shiverglass Mere' })
    expect(ELITE_ENEMY_IDS).toContain('glass-hierophant')
  })
})

describe('Hailstone Barrow', () => {
  const barrow = nodes['hailstone-barrow']!

  it('opens for a hero who has beaten the Alpha, now or in an earlier life', () => {
    const found = withDiscoveries(heroSave(), ['node:frostfall-pass', 'node:hailstone-barrow'])
    expect(nodeStatus(barrow, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Rimefang Alpha first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['rimefang-alpha'] })
    expect(nodeStatus(barrow, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const save = withHero(found, { defeatedEnemyIds: ['sundered-sovereign', 'rimefang-alpha'], bossLossThisLife: true })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(barrow, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'hailstone-barrow').ok).toBe(true)
  })

  it('is revealed by clearing the Pass, not the Road', () => {
    const base = heroSave()
    const road: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(road.expedition!, 3)
    expect(recordProgress(road).account.discoveries).not.toContain('node:hailstone-barrow')
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'pale-pass', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    expect(recordProgress(save).account.discoveries).toContain('node:hailstone-barrow')
  })

  it('runs Greyhaven, the Road and the Barrow with the elite last, and drops rimesteel only at the Barrow', () => {
    expect(fightNodeIds(routes['hailstone-barrow']!).slice(-3)).toEqual(['hailstone-barrow', 'hailstone-barrow', 'hailstone-barrow'])
    const base = withDiscoveries(heroSave(), ['node:hailstone-barrow'])
    const info = routeInfo('hailstone-barrow', base)
    expect(info.levels).toEqual({ min: 1, max: 48 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Barrow Wight', 'Cairn Archer', 'Cairn Thane']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['rimefang-alpha'] })), 'hailstone-barrow', 1)
    expect(started.opening.at(-1)?.id).toBe('cairn-thane')
    expect(started.opening.slice(0, 3).every((encounter) => encounter.enemies.every((enemy) => enemy.materialId === undefined))).toBe(true)
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('rimesteel')
  })

  it('pays +3 once for the first Thane defeat, +2 for the first Barrow clear, and remembers the Thane', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['cairn-thane'], firstClearIds: ['hailstone-barrow'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:cairn-thane')).toMatchObject({ amount: 3, text: 'First defeat of the Cairn Thane' })
    expect(due.find((bonus) => bonus.id === 'zone:hailstone-barrow')).toMatchObject({ amount: 2, text: 'First clear of the Hailstone Barrow' })
    expect(ELITE_ENEMY_IDS).toContain('cairn-thane')
  })
})

describe('The Rime Throne', () => {
  const throne = nodes['rime-throne']!

  it('opens only for a hero who has beaten the Hierophant and the Thane this life, and memory does not open it', () => {
    const found = withDiscoveries(heroSave(), ['node:rime-throne'])
    expect(nodeStatus(throne, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Glass Hierophant and Cairn Thane first.' })
    const half = withHero(found, { defeatedEnemyIds: ['glass-hierophant'] })
    expect(nodeStatus(throne, half, hero(half)).state).toBe('locked')
    const both = withHero(found, { defeatedEnemyIds: ['glass-hierophant', 'cairn-thane'] })
    expect(nodeStatus(throne, both, hero(both))).toEqual({ state: 'discovered', reason: null })
    const save = withHero(found, { defeatedEnemyIds: ['sundered-sovereign', 'rimefang-alpha', 'glass-hierophant', 'cairn-thane'], bossLossThisLife: true })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).rememberedEnemyIds).toEqual(expect.arrayContaining(['glass-hierophant', 'cairn-thane']))
    expect(nodeStatus(throne, result.save, hero(result.save)).state).toBe('locked')
    expect(canStartRoute(result.save, 'throne-via-mere').ok).toBe(false)
  })

  it('is revealed by clearing the Mere or the Barrow', () => {
    for (const route of ['shiverglass-mere', 'hailstone-barrow']) {
      const base = heroSave()
      const save: SaveData = { ...base, expedition: startExpedition(hero(base), route, 1) }
      victoryFor(save.expedition!, save.expedition!.opening.length)
      expect(recordProgress(save).account.discoveries, route).toContain('node:rime-throne')
    }
  })

  it('runs each Throne route through the Mere or the Barrow with the Regent last and its rimesteel drop', () => {
    const base = withDiscoveries(heroSave(), ['node:rime-throne'])
    for (const [id, via, elite, last] of [
      ['throne-via-mere', 'shiverglass-mere', 'glass-hierophant', 'Glass Hierophant'],
      ['throne-via-barrow', 'hailstone-barrow', 'cairn-thane', 'Cairn Thane'],
    ] as const) {
      const fights = fightNodeIds(routes[id]!)
      expect(fights.at(-1), id).toBe('rime-throne')
      expect(fights.filter((node) => node === via), id).toHaveLength(3)
      const info = routeInfo(id, base)
      expect(info.levels).toEqual({ min: 1, max: 50 })
      expect(info.enemyNames).toEqual(expect.arrayContaining([last, 'Pale Regent']))
      const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['rimefang-alpha', 'glass-hierophant', 'cairn-thane'] })), id, 1)
      expect(started.opening.at(-1)?.id).toBe('pale-regent')
      expect(started.opening.at(-2)?.id).toBe(elite)
      expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('rimesteel')
    }
  })

  it('pays +40 Legacy once for the first Regent defeat, with no zone credit, and remembers the Regent for the Gloamdeep', () => {
    expect(REGENT_BONUS).toBe(40)
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'], firstClearIds: ['rime-throne'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'boss:pale-regent')).toMatchObject({ amount: 40, text: 'First defeat of the Pale Regent' })
    expect(due.some((bonus) => bonus.id === 'zone:rime-throne')).toBe(false)
    expect(REMEMBERED_BOSS_IDS).toContain('pale-regent')
    const claimed = withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'], claimedBonuses: ['boss:pale-regent'] })
    expect(bonusesDue(hero(claimed))).toEqual([])
  })

  it('counts a Regent win or loss as a boss faced this life', () => {
    expect(bossFaced(hero(heroSave()))).toBeNull()
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'] })))).toBe('won')
    expect(bossFaced(hero(withHero(heroSave(), { bossLossThisLife: true })))).toBe('lost')
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'], bossLossThisLife: true })))).toBe('both')
  })

  it('reincarnation resets the Regent win and keeps the claim', () => {
    const save = withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'] })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).defeatedEnemyIds).toEqual([])
    expect(hero(result.save).claimedBonuses).toContain('boss:pale-regent')
    expect(hero(result.save).rememberedEnemyIds).toEqual(['pale-regent'])
  })
})
