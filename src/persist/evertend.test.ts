import { describe, expect, it } from 'vitest'

import { nodes, regionOf, routes } from '../content/world.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { bonusesDue, bossFaced, reincarnate } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { newSave, parseSave, serializeSave, type SaveData } from './save.ts'
import { canStartRoute, discoverBeyondCleared, nodeStatus, visibleRegions } from './world.ts'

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

/** Save, read back as the game does on start, and run the start-up discovery pass. */
function load(save: SaveData): SaveData {
  const result = parseSave(serializeSave(save))
  if (!result.ok) throw new Error('save did not load')
  return discoverBeyondCleared(result.data)
}

const wards = nodes['linden-wards']!

describe('Linden Wards', () => {
  it('is hidden from a save that never beat the Last Arbiter', () => {
    const save = load(heroSave())
    expect(save.account.discoveries).not.toContain('node:linden-wards')
    expect(visibleRegions(save).map((region) => region.id)).not.toContain('evertend')
  })

  it('is found by clearing the High Bench', () => {
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'], clearedNodeIds: ['high-bench'] }))
    expect(regionOf('linden-wards')?.name).toBe('The Evertend')
    expect(visibleRegions(save).map((region) => region.id)).toContain('evertend')
    expect(nodeStatus(wards, save, hero(save))).toEqual({ state: 'discovered', reason: null })
    expect(canStartRoute(save, 'linden-wards').ok).toBe(true)
  })

  it('is found by a save whose hero beat the Arbiter in an earlier life, before the Wards existed', () => {
    // The shape an older build left: the victory is only in the claimed bonuses.
    const old = withHero(heroSave(), { lives: 1, claimedBonuses: ['boss:last-arbiter'], rememberedEnemyIds: ['quiet-advocate'] })
    const save = load(old)
    expect(hero(save).rememberedEnemyIds).toContain('last-arbiter')
    expect(save.account.discoveries).toContain('node:linden-wards')
    expect(canStartRoute(save, 'linden-wards').ok).toBe(true)
  })

  it('stays open after reincarnating', () => {
    const beaten = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'], bossLossThisLife: true }))
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(wards, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
  })

  it('runs Greyhaven, the Road and the Wards with the Porter last, dropping heartresin', () => {
    expect(routes['linden-wards']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'linden-wards'])
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'] }))
    const started = startExpedition(hero(save), 'linden-wards', 1)
    expect(started.opening.at(-1)?.id).toBe('lampless-porter')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('heartresin')
  })

  it('pays +3 for the first Porter defeat and +2 for the first clear', () => {
    const due = bonusesDue(hero(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter'], firstClearIds: ['linden-wards'] })))
    expect(due.find((bonus) => bonus.id === 'elite:lampless-porter')).toMatchObject({ amount: 3, text: 'First defeat of the Lampless Porter' })
    expect(due.find((bonus) => bonus.id === 'zone:linden-wards')).toMatchObject({ amount: 2, text: 'First clear of the Linden Wards' })
  })
})

const cisterns = nodes['stillwater-cisterns']!

describe('Stillwater Cisterns', () => {
  it('stays hidden until the Wards are cleared', () => {
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'] }))
    expect(save.account.discoveries).not.toContain('node:stillwater-cisterns')
    expect(canStartRoute(save, 'stillwater-cisterns').ok).toBe(false)
  })

  it('is found by a save that cleared the Wards before the Cisterns existed', () => {
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter', 'lampless-porter'], clearedNodeIds: ['linden-wards'] }))
    expect(nodeStatus(cisterns, save, hero(save))).toEqual({ state: 'discovered', reason: null })
    expect(canStartRoute(save, 'stillwater-cisterns').ok).toBe(true)
  })

  it('stays open after reincarnating', () => {
    const beaten = load(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter'], clearedNodeIds: ['linden-wards'], bossLossThisLife: true }))
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(cisterns, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
  })

  it('runs Greyhaven, the Road and the Cisterns with the Almoner last, dropping heartresin', () => {
    expect(routes['stillwater-cisterns']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'stillwater-cisterns'])
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter'], clearedNodeIds: ['linden-wards'] }))
    const started = startExpedition(hero(save), 'stillwater-cisterns', 1)
    expect(started.opening.at(-1)?.id).toBe('cistern-almoner')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('heartresin')
  })

  it('pays +3 for the first Almoner defeat and +2 for the first clear', () => {
    const due = bonusesDue(hero(withHero(heroSave(), { defeatedEnemyIds: ['cistern-almoner'], firstClearIds: ['stillwater-cisterns'] })))
    expect(due.find((bonus) => bonus.id === 'elite:cistern-almoner')).toMatchObject({ amount: 3, text: 'First defeat of the Cistern Almoner' })
    expect(due.find((bonus) => bonus.id === 'zone:stillwater-cisterns')).toMatchObject({ amount: 2, text: 'First clear of the Stillwater Cisterns' })
  })
})

const orchard = nodes['suture-orchard']!

describe('Suture Orchard', () => {
  it('stays hidden until the Wards are cleared', () => {
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter'] }))
    expect(save.account.discoveries).not.toContain('node:suture-orchard')
    expect(canStartRoute(save, 'suture-orchard').ok).toBe(false)
  })

  it('is found by a save that cleared the Wards before the Orchard existed', () => {
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['last-arbiter', 'lampless-porter'], clearedNodeIds: ['linden-wards'] }))
    expect(nodeStatus(orchard, save, hero(save))).toEqual({ state: 'discovered', reason: null })
    expect(canStartRoute(save, 'suture-orchard').ok).toBe(true)
  })

  it('stays open after reincarnating', () => {
    const beaten = load(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter'], clearedNodeIds: ['linden-wards'], bossLossThisLife: true }))
    const result = reincarnate(beaten, 'hero-1', null)
    if (!result.ok) throw new Error(result.reason)
    expect(nodeStatus(orchard, result.save, hero(result.save))).toEqual({ state: 'discovered', reason: null, remembered: true })
  })

  it('runs Greyhaven, the Road and the Orchard with the Surgeon last, dropping heartresin', () => {
    expect(routes['suture-orchard']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'suture-orchard'])
    const save = load(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter'], clearedNodeIds: ['linden-wards'] }))
    const started = startExpedition(hero(save), 'suture-orchard', 1)
    expect(started.opening.at(-1)?.id).toBe('graft-surgeon')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('heartresin')
  })

  it('pays +3 for the first Surgeon defeat and +2 for the first clear', () => {
    const due = bonusesDue(hero(withHero(heroSave(), { defeatedEnemyIds: ['graft-surgeon'], firstClearIds: ['suture-orchard'] })))
    expect(due.find((bonus) => bonus.id === 'elite:graft-surgeon')).toMatchObject({ amount: 3, text: 'First defeat of the Graft Surgeon' })
    expect(due.find((bonus) => bonus.id === 'zone:suture-orchard')).toMatchObject({ amount: 2, text: 'First clear of the Suture Orchard' })
  })
})

const bedside = nodes['last-bedside']!

describe('Last Bedside', () => {
  const both = { defeatedEnemyIds: ['lampless-porter', 'cistern-almoner', 'graft-surgeon'], clearedNodeIds: ['linden-wards', 'stillwater-cisterns', 'suture-orchard'] }

  it('needs both branch elites this life', () => {
    const one = load(withHero(heroSave(), { defeatedEnemyIds: ['lampless-porter', 'cistern-almoner'], clearedNodeIds: ['linden-wards', 'stillwater-cisterns'] }))
    expect(canStartRoute(one, 'bedside-via-cisterns').ok).toBe(false)
    const remembered = load(withHero(heroSave(), { rememberedEnemyIds: ['cistern-almoner', 'graft-surgeon'], clearedNodeIds: ['stillwater-cisterns', 'suture-orchard'] }))
    expect(canStartRoute(remembered, 'bedside-via-orchard').ok).toBe(false)
  })

  it('is found by a save that cleared both branches before the Bedside existed', () => {
    const save = load(withHero(heroSave(), both))
    expect(save.account.discoveries).toContain('node:last-bedside')
    expect(nodeStatus(bedside, save, hero(save))).toEqual({ state: 'discovered', reason: null })
    expect(canStartRoute(save, 'bedside-via-cisterns').ok).toBe(true)
    expect(canStartRoute(save, 'bedside-via-orchard').ok).toBe(true)
  })

  it('runs through either branch with the Matron last, dropping heartresin', () => {
    expect(routes['bedside-via-cisterns']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'stillwater-cisterns', 'last-bedside'])
    expect(routes['bedside-via-orchard']!.nodeIds).toEqual(['greyhaven', 'splintered-road', 'suture-orchard', 'last-bedside'])
    const save = load(withHero(heroSave(), both))
    const started = startExpedition(hero(save), 'bedside-via-orchard', 1)
    expect(started.opening.at(-1)?.id).toBe('matron-everwake')
    expect(started.opening.at(-1)?.enemies[0]?.materialId).toBe('heartresin')
  })

  it('pays +70 for the first defeat of the Matron, which counts as facing a boss', () => {
    const beaten = hero(withHero(heroSave(), { defeatedEnemyIds: ['matron-everwake'] }))
    expect(bonusesDue(beaten).find((bonus) => bonus.id === 'boss:matron-everwake')).toMatchObject({ amount: 70, text: 'First defeat of Matron Everwake' })
    expect(bossFaced(beaten)).toBe('won')
  })
})
