import { describe, expect, it } from 'vitest'

import { nodes, regionOf, routes } from '../content/world.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { ARBITER_BONUS, bonusesDue, bossFaced, reincarnate } from './reincarnation.ts'
import { ELITE_ENEMY_IDS, REMEMBERED_BOSS_IDS } from './remembered.ts'
import { createHero } from './roster.ts'
import { newSave, type SaveData } from './save.ts'
import { canStartRoute, discoverBeyondCleared, nodeStatus, recordProgress, routeInfo, visibleRegions } from './world.ts'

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

function withDiscovery(save: SaveData): SaveData {
  return { ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:tollgate-steps'] } }
}

const steps = nodes['tollgate-steps']!

describe('Tollgate Steps', () => {
  it('belongs to the Brass Assize, whose tab shows only once it is discovered', () => {
    expect(regionOf('tollgate-steps')?.name).toBe('The Brass Assize')
    expect(visibleRegions(heroSave()).map((region) => region.id)).not.toContain('brass-assize')
    expect(visibleRegions(withDiscovery(heroSave())).map((region) => region.id)).toContain('brass-assize')
  })

  it('is locked until the Lightless Queen falls, in this life or an earlier one', () => {
    const found = withDiscovery(heroSave())
    expect(nodeStatus(steps, found, hero(found))).toEqual({ state: 'locked', reason: 'Defeat Lightless Queen first.' })
    expect(REMEMBERED_BOSS_IDS).toContain('lightless-queen')
    const beaten = withDiscovery(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'], bossLossThisLife: true }))
    expect(nodeStatus(steps, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(steps, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'tollgate-steps').ok).toBe(true)
  })

  it('runs Greyhaven, the Road and the Steps with the Bailiff last', () => {
    expect(routes['tollgate-steps']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'tollgate-steps'])
    const base = withDiscovery(heroSave())
    const info = routeInfo('tollgate-steps', base)
    expect(info.levels).toEqual({ min: 1, max: 64 })
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Toll Hound', 'Stone Juror', 'Writ Keeper', 'Brazen Bailiff']))
    expect(info.resources).toContainEqual({ name: 'Toll Vein', materialId: 'tollbrass', quantity: 3 })
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['lightless-queen'] })), 'tollgate-steps', 1)
    expect(started.opening.at(-1)?.id).toBe('brazen-bailiff')
  })

  it('pays +3 for the first Bailiff defeat and +2 for the first clear', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['brazen-bailiff'], firstClearIds: ['tollgate-steps'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:brazen-bailiff')).toMatchObject({ amount: 3, text: 'First defeat of the Brazen Bailiff' })
    expect(due.find((bonus) => bonus.id === 'zone:tollgate-steps')).toMatchObject({ amount: 2, text: 'First clear of the Tollgate Steps' })
    expect(ELITE_ENEMY_IDS).toContain('brazen-bailiff')
  })
})

describe('Whispering Gallery', () => {
  const gallery = nodes['whispering-gallery']!
  const found = (save: SaveData): SaveData => ({ ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:whispering-gallery'] } })

  it('belongs to the Brass Assize and is locked until the Bailiff falls, in this life or an earlier one', () => {
    expect(regionOf('whispering-gallery')?.name).toBe('The Brass Assize')
    const save = found(heroSave())
    expect(nodeStatus(gallery, save, hero(save))).toEqual({ state: 'locked', reason: 'Defeat Brazen Bailiff first.' })
    const beaten = found(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen', 'brazen-bailiff'], bossLossThisLife: true }))
    expect(nodeStatus(gallery, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(gallery, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'whispering-gallery').ok).toBe(true)
  })

  it('is found by clearing the Steps, also in an old save that cleared them', () => {
    const base = found(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'] }))
    const run = startExpedition(hero(base), 'tollgate-steps', 1)
    run.history = run.opening.map((encounter, index) => ({ index, encounterId: encounter.id, seed: index, outcome: 'victory' as const, durationMs: 1000 }))
    expect(recordProgress({ ...heroSave(), heroes: base.heroes, expedition: run }).account.discoveries).toContain('node:whispering-gallery')
    const old = withHero(heroSave(), { clearedNodeIds: ['tollgate-steps'] })
    expect(discoverBeyondCleared(old).account.discoveries).toContain('node:whispering-gallery')
  })

  it('runs Greyhaven, the Road and the Gallery with the Advocate last', () => {
    expect(routes['whispering-gallery']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'whispering-gallery'])
    const base = found(heroSave())
    const info = routeInfo('whispering-gallery', base)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Murmur Moth', 'Hushed Clerk', 'Writ Keeper', 'Quiet Advocate']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['brazen-bailiff'] })), 'whispering-gallery', 1)
    expect(started.opening.at(-1)?.id).toBe('quiet-advocate')
  })

  it('pays +3 for the first Advocate defeat and +2 for the first clear', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['quiet-advocate'], firstClearIds: ['whispering-gallery'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:quiet-advocate')).toMatchObject({ amount: 3, text: 'First defeat of the Quiet Advocate' })
    expect(due.find((bonus) => bonus.id === 'zone:whispering-gallery')).toMatchObject({ amount: 2, text: 'First clear of the Whispering Gallery' })
    expect(ELITE_ENEMY_IDS).toContain('quiet-advocate')
  })
})

describe('Oathless Foundry', () => {
  const foundry = nodes['oathless-foundry']!
  const found = (save: SaveData): SaveData => ({ ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:oathless-foundry'] } })

  it('belongs to the Brass Assize and is locked until the Bailiff falls, in this life or an earlier one', () => {
    expect(regionOf('oathless-foundry')?.name).toBe('The Brass Assize')
    const save = found(heroSave())
    expect(nodeStatus(foundry, save, hero(save))).toEqual({ state: 'locked', reason: 'Defeat Brazen Bailiff first.' })
    const beaten = found(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen', 'brazen-bailiff'], bossLossThisLife: true }))
    expect(nodeStatus(foundry, beaten, hero(beaten))).toEqual({ state: 'discovered', reason: null })
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(foundry, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
    expect(canStartRoute(result.save, 'oathless-foundry').ok).toBe(true)
  })

  it('is found by clearing the Steps, also in an old save that cleared them', () => {
    const base = found(withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen'] }))
    const run = startExpedition(hero(base), 'tollgate-steps', 1)
    run.history = run.opening.map((encounter, index) => ({ index, encounterId: encounter.id, seed: index, outcome: 'victory' as const, durationMs: 1000 }))
    expect(recordProgress({ ...heroSave(), heroes: base.heroes, expedition: run }).account.discoveries).toContain('node:oathless-foundry')
    const old = withHero(heroSave(), { clearedNodeIds: ['tollgate-steps'] })
    expect(discoverBeyondCleared(old).account.discoveries).toContain('node:oathless-foundry')
  })

  it('runs Greyhaven, the Road and the Foundry with the Headsman last', () => {
    expect(routes['oathless-foundry']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'oathless-foundry'])
    const base = found(heroSave())
    const info = routeInfo('oathless-foundry', base)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Chained Convict', 'Nailcaster', 'Foundry Headsman']))
    const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: ['brazen-bailiff'] })), 'oathless-foundry', 1)
    expect(started.opening.at(-1)?.id).toBe('foundry-headsman')
  })

  it('pays +3 for the first Headsman defeat and +2 for the first clear', () => {
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['foundry-headsman'], firstClearIds: ['oathless-foundry'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'elite:foundry-headsman')).toMatchObject({ amount: 3, text: 'First defeat of the Foundry Headsman' })
    expect(due.find((bonus) => bonus.id === 'zone:oathless-foundry')).toMatchObject({ amount: 2, text: 'First clear of the Oathless Foundry' })
    expect(ELITE_ENEMY_IDS).toContain('foundry-headsman')
  })
})

describe('High Bench', () => {
  const bench = nodes['high-bench']!
  const found = (save: SaveData): SaveData => ({ ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:high-bench'] } })
  const elites = ['lightless-queen', 'brazen-bailiff', 'quiet-advocate', 'foundry-headsman']

  it('is a Brass Assize fracture node that reveals its boss on arrival', () => {
    expect(regionOf('high-bench')?.name).toBe('The Brass Assize')
    expect(bench).toMatchObject({ kind: 'fracture', levels: { min: 69, max: 70 }, encounterIds: ['last-arbiter'], bossRevealedOn: 'arrival' })
    expect(bench.resource).toBeUndefined()
    expect(bench.eliteEnemyId).toBeUndefined()
  })

  it('opens only for a hero who has beaten the Advocate and the Headsman this life, and memory does not open it', () => {
    const save = found(heroSave())
    expect(nodeStatus(bench, save, hero(save))).toEqual({ state: 'locked', reason: 'Defeat Quiet Advocate and Foundry Headsman first.' })
    const half = found(withHero(heroSave(), { defeatedEnemyIds: ['quiet-advocate'] }))
    expect(nodeStatus(bench, half, hero(half)).state).toBe('locked')
    const both = found(withHero(heroSave(), { defeatedEnemyIds: elites, bossLossThisLife: true }))
    expect(nodeStatus(bench, both, hero(both))).toEqual({ state: 'discovered', reason: null })
    const result = reincarnate(both, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(bench, result.save, hero(result.save)).state).toBe('locked')
    expect(canStartRoute(result.save, 'bench-via-gallery').ok).toBe(false)
  })

  it('is found by clearing the Gallery or the Foundry, also in an old save that cleared them', () => {
    for (const route of ['whispering-gallery', 'oathless-foundry']) {
      const base = withHero(heroSave(), { defeatedEnemyIds: ['lightless-queen', 'brazen-bailiff'] })
      const run = startExpedition(hero(base), route, 1)
      run.history = run.opening.map((encounter, index) => ({ index, encounterId: encounter.id, seed: index, outcome: 'victory' as const, durationMs: 1000 }))
      expect(recordProgress({ ...base, expedition: run }).account.discoveries, route).toContain('node:high-bench')
      const old = withHero(heroSave(), { clearedNodeIds: [route] })
      expect(discoverBeyondCleared(old).account.discoveries, route).toContain('node:high-bench')
    }
  })

  it('runs each Bench route through its elite with the Arbiter last and his tollbrass drop', () => {
    for (const [id, via, elite] of [
      ['bench-via-gallery', 'whispering-gallery', 'quiet-advocate'],
      ['bench-via-foundry', 'oathless-foundry', 'foundry-headsman'],
    ] as const) {
      expect(routes[id]!.nodeIds, id).toEqual(['greyhaven', 'splintered-road', via, 'high-bench'])
      const base = found(heroSave())
      expect(routeInfo(id, base).enemyNames).toEqual(expect.arrayContaining(['Last Arbiter']))
      const started = startExpedition(hero(withHero(base, { defeatedEnemyIds: elites })), id, 1)
      expect(started.opening.at(-1)?.id).toBe('last-arbiter')
      expect(started.opening.at(-2)?.id).toBe(elite)
      expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('tollbrass')
    }
  })

  it('pays +60 Legacy once for the first Arbiter defeat, with no zone credit, and remembers him', () => {
    expect(ARBITER_BONUS).toBe(60)
    const beaten = withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'], firstClearIds: ['high-bench'] })
    const due = bonusesDue(hero(beaten))
    expect(due.find((bonus) => bonus.id === 'boss:last-arbiter')).toMatchObject({ amount: 60, text: 'First defeat of the Last Arbiter' })
    expect(due.some((bonus) => bonus.id === 'zone:high-bench')).toBe(false)
    // Remembered from Step 19.1: the Linden Wards gate reads a victory from any life.
    expect(REMEMBERED_BOSS_IDS).toContain('last-arbiter')
    expect(bonusesDue(hero(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'], claimedBonuses: ['boss:last-arbiter'] })))).toEqual([])
  })

  it('counts an Arbiter win or loss as a boss faced this life', () => {
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'] })))).toBe('won')
    expect(bossFaced(hero(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'], bossLossThisLife: true })))).toBe('both')
  })
})
