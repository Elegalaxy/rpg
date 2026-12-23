import { describe, expect, it } from 'vitest'

import { nodes, regionOf, routes } from '../content/world.ts'
import type { ExpeditionState } from '../sim/expedition.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { QUEEN_BONUS, bonusesDue, bossFaced, reincarnate } from './reincarnation.ts'
import { ELITE_ENEMY_IDS, REMEMBERED_BOSS_IDS } from './remembered.ts'
import { createHero } from './roster.ts'
import { newSave, parseSave, serializeSave, type SaveData } from './save.ts'
import { canStartRoute, fightNodeIds, nodeStatus, recordProgress, routeInfo, visibleRegions } from './world.ts'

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

const stair = nodes['sunless-stair']!

describe('Sunless Stair', () => {
  it('belongs to the Gloamdeep, whose tab shows only once it is discovered', () => {
    expect(regionOf('sunless-stair')?.id).toBe('gloamdeep')
    const base = heroSave()
    expect(visibleRegions(base).map((region) => region.id)).not.toContain('gloamdeep')
    const found = withDiscoveries(base, ['node:sunless-stair'])
    expect(visibleRegions(found).map((region) => region.id)).toContain('gloamdeep')
  })

  it('is locked until the Pale Regent falls', () => {
    const base = heroSave()
    expect(nodeStatus(stair, base, hero(base))).toEqual({ state: 'locked', reason: 'Not discovered yet.' })
    const found = withDiscoveries(base, ['node:sunless-stair'])
    expect(nodeStatus(stair, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Pale Regent first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['pale-regent'] })
    expect(nodeStatus(stair, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
  })

  it('remembers the Regent in life 2, and backfills him from an earlier claim', () => {
    expect(REMEMBERED_BOSS_IDS).toContain('pale-regent')
    const save = withDiscoveries(withHero(heroSave(), { defeatedEnemyIds: ['pale-regent'], bossLossThisLife: true }), ['node:sunless-stair'])
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).rememberedEnemyIds).toEqual(['pale-regent'])
    expect(nodeStatus(stair, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'sunless-stair').ok).toBe(true)
    const old = withHero(heroSave(), { lives: 1, claimedBonuses: ['boss:pale-regent'], rememberedEnemyIds: ['rootmaw-stalker'] })
    const parsed = parseSave(serializeSave(old))
    expect(parsed.ok && hero(parsed.data).rememberedEnemyIds).toEqual(['rootmaw-stalker', 'pale-regent'])
  })

  it('is not revealed by the Road, but by clearing the Rime Throne', () => {
    const base = heroSave()
    const road: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(road.expedition!, 3)
    expect(recordProgress(road).account.discoveries).not.toContain('node:sunless-stair')
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'throne-via-mere', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    expect(recordProgress(save).account.discoveries).toContain('node:sunless-stair')
  })

  it('runs Greyhaven, the Road and the Stair with the Broodmother last', () => {
    expect(routes['sunless-stair']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'sunless-stair'])
    const base = withDiscoveries(heroSave(), ['node:sunless-stair'])
    const info = routeInfo('sunless-stair', base)
    expect(info.levels).toEqual({ min: 1, max: 54 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Gloom Crawler', 'Deepstone Sentry', 'Spore Tender', 'Blightmaw Broodmother']))
    expect(info.resources).toContainEqual({ name: 'Gloam Seam', materialId: 'gloamsilver', quantity: 3 })
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['pale-regent'] })), 'sunless-stair', 1)
    expect(started.opening.at(-1)?.id).toBe('blightmaw-broodmother')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('gloamsilver')
  })

  it('pays +3 for the first Broodmother defeat and +2 for the first Stair clear, and remembers her', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['blightmaw-broodmother'], firstClearIds: ['sunless-stair'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:blightmaw-broodmother')).toMatchObject({ amount: 3, text: 'First defeat of the Blightmaw Broodmother' })
    expect(due.find((bonus) => bonus.id === 'zone:sunless-stair')).toMatchObject({ amount: 2, text: 'First clear of the Sunless Stair' })
    expect(ELITE_ENEMY_IDS).toContain('blightmaw-broodmother')
  })
})

const grotto = nodes['mirelight-grotto']!

describe('Mirelight Grotto', () => {
  it('is the second Gloamdeep node, locked until the Broodmother falls in any life', () => {
    expect(regionOf('mirelight-grotto')?.id).toBe('gloamdeep')
    expect(ELITE_ENEMY_IDS).toContain('lantern-oracle')
    const found = withDiscoveries(heroSave(), ['node:mirelight-grotto'])
    expect(nodeStatus(grotto, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Blightmaw Broodmother first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['blightmaw-broodmother'] })
    expect(nodeStatus(grotto, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const remembered = withHero(found, { lives: 1, rememberedEnemyIds: ['blightmaw-broodmother'] })
    expect(canStartRoute(remembered, 'mirelight-grotto').ok).toBe(true)
  })

  it('is not revealed by the Road, but by clearing the Stair', () => {
    const base = heroSave()
    const road: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(road.expedition!, 3)
    expect(recordProgress(road).account.discoveries).not.toContain('node:mirelight-grotto')
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'sunless-stair', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    expect(recordProgress(save).account.discoveries).toContain('node:mirelight-grotto')
  })

  it('runs Greyhaven, the Road and the Grotto with the Oracle last', () => {
    expect(routes['mirelight-grotto']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'mirelight-grotto'])
    const base = withDiscoveries(heroSave(), ['node:mirelight-grotto'])
    const info = routeInfo('mirelight-grotto', base)
    expect(info.levels).toEqual({ min: 1, max: 57 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Glowcap Wisp', 'Lantern Shade', 'Spore Tender', 'Lantern Oracle']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['blightmaw-broodmother'] })), 'mirelight-grotto', 1)
    expect(started.opening.at(-1)?.id).toBe('lantern-oracle')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('gloamsilver')
  })

  it('pays +3 for the first Oracle defeat and +2 for the first Grotto clear', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['lantern-oracle'], firstClearIds: ['mirelight-grotto'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:lantern-oracle')).toMatchObject({ amount: 3, text: 'First defeat of the Lantern Oracle' })
    expect(due.find((bonus) => bonus.id === 'zone:mirelight-grotto')).toMatchObject({ amount: 2, text: 'First clear of the Mirelight Grotto' })
  })
})

const warrens = nodes['marrow-warrens']!

describe('Marrow Warrens', () => {
  it('is the third Gloamdeep node, locked until the Broodmother falls in any life', () => {
    expect(regionOf('marrow-warrens')?.id).toBe('gloamdeep')
    expect(ELITE_ENEMY_IDS).toContain('ossuary-warlord')
    const found = withDiscoveries(heroSave(), ['node:marrow-warrens'])
    expect(nodeStatus(warrens, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Blightmaw Broodmother first.' })
    const beaten = withHero(found, { defeatedEnemyIds: ['blightmaw-broodmother'] })
    expect(nodeStatus(warrens, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const remembered = withHero(found, { lives: 1, rememberedEnemyIds: ['blightmaw-broodmother'] })
    expect(canStartRoute(remembered, 'marrow-warrens').ok).toBe(true)
  })

  it('is not revealed by the Road, but by clearing the Stair', () => {
    const base = heroSave()
    const road: SaveData = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    victoryFor(road.expedition!, 3)
    expect(recordProgress(road).account.discoveries).not.toContain('node:marrow-warrens')
    const save: SaveData = { ...base, expedition: startExpedition(hero(base), 'sunless-stair', 1) }
    victoryFor(save.expedition!, save.expedition!.opening.length)
    expect(recordProgress(save).account.discoveries).toContain('node:marrow-warrens')
  })

  it('runs Greyhaven, the Road and the Warrens with the Warlord last', () => {
    expect(routes['marrow-warrens']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'marrow-warrens'])
    const base = withDiscoveries(heroSave(), ['node:marrow-warrens'])
    const info = routeInfo('marrow-warrens', base)
    expect(info.levels).toEqual({ min: 1, max: 58 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Ossuary Ghoul', 'Marrow Slinger', 'Ossuary Warlord']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['blightmaw-broodmother'] })), 'marrow-warrens', 1)
    expect(started.opening.at(-1)?.id).toBe('ossuary-warlord')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('gloamsilver')
  })

  it('pays +3 for the first Warlord defeat and +2 for the first Warrens clear', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['ossuary-warlord'], firstClearIds: ['marrow-warrens'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:ossuary-warlord')).toMatchObject({ amount: 3, text: 'First defeat of the Ossuary Warlord' })
    expect(due.find((bonus) => bonus.id === 'zone:marrow-warrens')).toMatchObject({ amount: 2, text: 'First clear of the Marrow Warrens' })
  })
})

describe('The First Wound', () => {
  const wound = nodes['first-wound']!

  it('is the fourth Gloamdeep node, a fracture node that reveals its boss on arrival', () => {
    expect(regionOf('first-wound')?.id).toBe('gloamdeep')
    expect(wound).toMatchObject({ kind: 'fracture', levels: { min: 59, max: 60 }, encounterIds: ['lightless-queen'], bossRevealedOn: 'arrival' })
    expect(wound.resource).toBeUndefined()
    expect(wound.eliteEnemyId).toBeUndefined()
  })

  it('opens only for a hero who has beaten the Oracle and the Warlord this life, and memory does not open it', () => {
    const found = withDiscoveries(heroSave(), ['node:first-wound'])
    expect(nodeStatus(wound, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Lantern Oracle and Ossuary Warlord first.' })
    const half = withHero(found, { defeatedEnemyIds: ['lantern-oracle'] })
    expect(nodeStatus(wound, half, hero(half)).state).toBe('locked')
    const both = withHero(found, { defeatedEnemyIds: ['lantern-oracle', 'ossuary-warlord'] })
    expect(nodeStatus(wound, both, hero(both))).toEqual({ state: 'discovered', reason: null })
    const save = withHero(found, { defeatedEnemyIds: ['sundered-sovereign', 'lantern-oracle', 'ossuary-warlord'], bossLossThisLife: true })
    const result = reincarnate(save, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).rememberedEnemyIds).toEqual(expect.arrayContaining(['lantern-oracle', 'ossuary-warlord']))
    expect(nodeStatus(wound, result.save, hero(result.save)).state).toBe('locked')
    expect(canStartRoute(result.save, 'wound-via-grotto').ok).toBe(false)
  })

  it('is revealed by clearing the Grotto or the Warrens', () => {
    for (const route of ['mirelight-grotto', 'marrow-warrens']) {
      const base = withDiscoveries(heroSave(), [`node:${route}`])
      const save: SaveData = { ...base, expedition: startExpedition(hero(base), route, 1) }
      victoryFor(save.expedition!, save.expedition!.opening.length)
      expect(recordProgress(save).account.discoveries, route).toContain('node:first-wound')
    }
  })

  it('runs each Wound route through the Grotto or the Warrens with the Queen last and her gloamsilver drop', () => {
    const base = withDiscoveries(heroSave(), ['node:first-wound'])
    for (const [id, via, elite, last] of [
      ['wound-via-grotto', 'mirelight-grotto', 'lantern-oracle', 'Lantern Oracle'],
      ['wound-via-warrens', 'marrow-warrens', 'ossuary-warlord', 'Ossuary Warlord'],
    ] as const) {
      const fights = fightNodeIds(routes[id]!)
      expect(fights.at(-1), id).toBe('first-wound')
      expect(fights.filter((node) => node === via), id).toHaveLength(3)
      const info = routeInfo(id, base)
      expect(info.levels).toEqual({ min: 1, max: 60 })
      expect(info.enemyNames).toEqual(expect.arrayContaining([last, 'Lightless Queen']))
      const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['blightmaw-broodmother', 'lantern-oracle', 'ossuary-warlord'] })), id, 1)
      expect(started.opening.at(-1)?.id).toBe('lightless-queen')
      expect(started.opening.at(-2)?.id).toBe(elite)
      expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('gloamsilver')
    }
  })

  it('pays +50 Legacy once for the first Queen defeat, with no zone credit, and remembers her for the Brass Assize', () => {
    expect(QUEEN_BONUS).toBe(50)
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'], firstClearIds: ['first-wound'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'boss:lightless-queen')).toMatchObject({ amount: 50, text: 'First defeat of the Lightless Queen' })
    expect(due.some((bonus) => bonus.id === 'zone:first-wound')).toBe(false)
    expect(REMEMBERED_BOSS_IDS).toContain('lightless-queen')
    const claimed = withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'], claimedBonuses: ['boss:lightless-queen'] })
    expect(bonusesDue(hero(claimed))).toEqual([])
  })

  it('counts a Queen win or loss as a boss faced this life, and reincarnation resets the win and keeps the claim', () => {
    expect(bossFaced(hero(heroSave()))).toBeNull()
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'] })))).toBe('won')
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'], bossLossThisLife: true })))).toBe('both')
    const result = reincarnate(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'] }), 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).defeatedEnemyIds).toEqual([])
    expect(hero(result.save).claimedBonuses).toContain('boss:lightless-queen')
    expect(hero(result.save).rememberedEnemyIds).toContain('lightless-queen')
  })
})
