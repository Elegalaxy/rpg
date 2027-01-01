import { describe, expect, it } from 'vitest'

import { enemies } from '../content/enemies.ts'
import { gameDefs } from '../content/scenarios.ts'
import { nodes, routes } from '../content/world.ts'
import { stepExpedition, type ExpeditionState } from '../sim/expedition.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, type SaveData, purseOf } from './save.ts'
import {
  enemyFactLine,
  canStartRoute,
  discoverBeyondCleared,
  fightNodeIds,
  markerPosition,
  newlyDiscovered,
  nodeStatus,
  recordProgress,
  routeInfo,
  routeMastery,
  settleExpedition,
  MASTERY_RETURNS,
} from './world.ts'

function withHero(): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return made.save
}

function withRun(routeId: string, seed = 1): SaveData {
  const save = withHero()
  const hero = selectedHero(save)
  if (hero === null) throw new Error('no hero')
  return { ...save, expedition: startExpedition(hero, routeId, seed) }
}

function node(id: string) {
  const found = nodes[id]
  if (found === undefined) throw new Error(`no node ${id}`)
  return found
}

function victoryFor(expedition: ExpeditionState, count: number): void {
  const route = routes[expedition.id]
  if (route === undefined) throw new Error('no route')
  const opening = expedition.opening
  expedition.history = opening.slice(0, count).map((encounter, index) => ({
    index,
    encounterId: encounter.id,
    seed: index,
    outcome: 'victory' as const,
    durationMs: 1000,
  }))
}

describe('node states', () => {
  it('starts with the town and the road known and the rest locked', () => {
    const save = withHero()
    const hero = selectedHero(save)
    expect(nodeStatus(node('greyhaven'), save, hero).state).toBe('cleared')
    expect(nodeStatus(node('splintered-road'), save, hero).state).toBe('discovered')
    expect(nodeStatus(node('withered-grove'), save, hero)).toEqual({ state: 'locked', reason: 'Not discovered yet.' })
    expect(nodeStatus(node('fracture-gate'), save, hero).state).toBe('locked')
  })

  it('keeps the Fracture Gate locked for a hero until both elites are defeated', () => {
    let save = withHero()
    save = { ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:fracture-gate'] } }
    expect(nodeStatus(node('fracture-gate'), save, selectedHero(save))).toEqual({
      state: 'locked',
      reason: 'Defeat Rootmaw Stalker and Echo Knight first.',
    })
    const hero = selectedHero(save)!
    const one = { ...hero, defeatedEnemyIds: ['rootmaw-stalker'] }
    expect(nodeStatus(node('fracture-gate'), save, one).reason).toBe('Defeat Echo Knight first.')
    const both = { ...hero, defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] }
    expect(nodeStatus(node('fracture-gate'), save, both).state).toBe('discovered')
    const other = createHero(save, { name: 'Cinder', race: 'elf', classId: 'mage' })
    if (!other.ok) throw new Error(other.reason)
    const shared = { ...other.save, heroes: other.save.heroes.map((h) => (h.id === 'hero-1' ? both : h)) }
    expect(nodeStatus(node('fracture-gate'), shared, shared.heroes[1]!).state).toBe('locked')
    expect(nodeStatus(node('withered-grove'), shared, shared.heroes[0]!).state).toBe('locked')
  })

  it('marks a node cleared for the hero who cleared it', () => {
    const save = withHero()
    const hero = { ...selectedHero(save)!, clearedNodeIds: ['splintered-road'] }
    expect(nodeStatus(node('splintered-road'), save, hero).state).toBe('cleared')
    expect(nodeStatus(node('splintered-road'), save, null).state).toBe('discovered')
  })
})

describe('route info', () => {
  it('lists the path, level band, fights, resources, and hides the boss', () => {
    const save = withHero()
    const road = routeInfo('splintered-road', save)
    expect(road.nodeNames).toEqual(['Greyhaven', 'Splintered Road'])
    expect(road.levels).toEqual({ min: 1, max: 7 })
    expect(road.fights).toBe(3)
    expect(road.travelSeconds).toBe(20)
    expect(road.resources).toEqual([{ name: 'Scrap Heap', materialId: 'scrap', quantity: 4 }])
    expect(road.enemyNames).toEqual(expect.arrayContaining(['Fracture Shardling', 'Starved Wolf', 'Deserter']))
    expect(road.bossHidden).toBe(false)
    const gate = routeInfo('fracture-via-grove', save)
    expect(gate.travelSeconds).toBe(60)
    expect(gate.bossHidden).toBe(true)
    expect(gate.enemyNames).not.toContain('Fractured Warden')
    expect(gate.resources.map((resource) => resource.materialId)).toEqual(['scrap', 'hide'])
    expect(gate.levels).toEqual({ min: 1, max: 20 })
    const arrived = { ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:fracture-gate'] } }
    const shown = routeInfo('fracture-via-bastion', arrived)
    expect(shown.bossHidden).toBe(false)
    expect(shown.enemyNames.join(' ')).toMatch(/Warden/)
    expect(() => routeInfo('nowhere', save)).toThrow(/unknown route/)
  })

  it('gives a plain line for each enemy that winds up a damaging skill', () => {
    const save = withHero()
    const facts = (routeId: string) => Object.fromEntries(routeInfo(routeId, save).enemyFacts.map((fact) => [fact.name, fact.line]))
    const road = facts('splintered-road')
    expect(road['Starved Wolf']).toBe('Pounce · 1.5 s wind-up')
    expect(road['Fracture Shardling']).toBeUndefined()
    expect(road['Deserter']).toBeUndefined()
    const grove = facts('fracture-via-grove')
    expect(grove['Thornbeast']).toBe('Bramble Slam · 1.8 s wind-up · can be interrupted')
    expect(grove['Blight Spider']).toBeUndefined()
    const bastion = facts('fracture-via-bastion')
    expect(bastion['Hollow Sentry']).toBe('Shield Bash · 1.8 s wind-up · can be interrupted')
    expect(bastion['Fallen Arbalist']).toBe('Aimed Bolt · 2.5 s wind-up')
    for (const fact of routeInfo('fracture-via-grove', save).enemyFacts) {
      expect(routeInfo('fracture-via-grove', save).enemyNames).toContain(fact.name)
    }
  })
})

describe('enemy fact lines', () => {
  it('says when a wind-up attack breaks barriers', () => {
    expect(enemyFactLine(enemies['cistern-almoner']!)).toBe('Drowning Alms · 2 s wind-up · can be interrupted · breaks barriers')
    expect(enemyFactLine(enemies['graft-surgeon']!)).toBe('Amputate · 2 s wind-up · can be interrupted')
  })
})

describe('starting a route', () => {
  it('needs a hero, an idle expedition, and every node open to the hero', () => {
    expect(canStartRoute(newSave(), 'splintered-road')).toEqual({ ok: false, reason: 'Select a hero first.' })
    const save = withHero()
    expect(canStartRoute(save, 'splintered-road')).toEqual({ ok: true })
    expect(canStartRoute(save, 'withered-grove')).toEqual({ ok: false, reason: 'Withered Grove: Not discovered yet.' })
    expect(canStartRoute(save, 'nowhere')).toEqual({ ok: false, reason: 'Unknown route.' })
    expect(canStartRoute(withRun('splintered-road'), 'splintered-road')).toEqual({
      ok: false,
      reason: 'An expedition is already running.',
    })
    const known = {
      ...save,
      account: { ...save.account, discoveries: [...save.account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:fracture-gate'] },
    }
    expect(canStartRoute(known, 'withered-grove')).toEqual({ ok: true })
    expect(canStartRoute(known, 'fracture-via-grove')).toEqual({
      ok: false,
      reason: 'Fracture Gate: Defeat Rootmaw Stalker and Echo Knight first.',
    })
  })
})

describe('hero marker', () => {
  it('follows the expedition state: walking out, fighting, and walking back', () => {
    const save = withRun('fracture-via-grove')
    const defs = gameDefs()
    const expedition = save.expedition!
    expect(markerPosition(expedition)).toEqual({ kind: 'between', fromId: 'greyhaven', toId: 'splintered-road', fraction: 0 })
    for (let step = 0; step < 1000; step += 1) stepExpedition(expedition, defs)
    const moving = markerPosition(expedition)
    expect(moving.kind).toBe('between')
    if (moving.kind === 'between') {
      expect(moving.fraction).toBeGreaterThan(0.4)
      expect(moving.fraction).toBeLessThan(0.6)
    }
    let guard = 0
    while (expedition.phase !== 'combat' && guard < 5000) {
      stepExpedition(expedition, defs)
      guard += 1
    }
    expect(markerPosition(expedition)).toEqual({ kind: 'at', nodeId: 'splintered-road' })
    expedition.phase = 'travel'
    expedition.encounterIndex = 3
    expedition.travelMs = 10_000
    expect(markerPosition(expedition)).toEqual({ kind: 'between', fromId: 'splintered-road', toId: 'withered-grove', fraction: 0.5 })
    expedition.encounterIndex = 1
    expect(markerPosition(expedition)).toEqual({ kind: 'at', nodeId: 'splintered-road' })
    expedition.returning = true
    expedition.travelMs = 5_000
    expect(markerPosition(expedition)).toEqual({ kind: 'between', fromId: 'splintered-road', toId: 'greyhaven', fraction: 0.25 })
    expedition.outcome = 'returned'
    expect(markerPosition(expedition)).toEqual({ kind: 'at', nodeId: 'greyhaven' })
  })

  it('maps each fight to its node, in route order', () => {
    expect(fightNodeIds(routes['fracture-via-bastion']!)).toEqual([
      'splintered-road',
      'splintered-road',
      'splintered-road',
      'fallen-bastion',
      'fallen-bastion',
      'fracture-gate',
    ])
  })
})

describe('recording progress', () => {
  it('discovers the node a hero arrives at, for the whole account', () => {
    const save = withRun('withered-grove')
    const expedition = save.expedition!
    victoryFor(expedition, 3)
    expedition.encounterIndex = 3
    expedition.phase = 'combat'
    expedition.current = { index: 3, encounterId: 'grove-mixed', seed: 3, enemies: [] }
    const next = recordProgress(save)
    expect(next.account.discoveries).toContain('node:withered-grove')
  })

  it('clears a node after all its fights, and opens the nodes beyond it', () => {
    const save = withRun('fracture-via-grove')
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(selectedHero(next)!.clearedNodeIds).toEqual(['splintered-road'])
    expect(next.account.discoveries).toEqual(expect.arrayContaining(['node:withered-grove', 'node:fallen-bastion']))
    expect(next.account.discoveries).not.toContain('node:fracture-gate')
    expect(selectedHero(next)!.defeatedEnemyIds).toEqual([])
    expect(recordProgress(next)).toBe(next)
  })

  it('records an elite defeat for the hero, and the Gate opens after both', () => {
    let save = withRun('fracture-via-grove')
    victoryFor(save.expedition!, 5)
    save = recordProgress(save)
    const hero = selectedHero(save)!
    expect(hero.clearedNodeIds).toEqual(['splintered-road', 'withered-grove'])
    expect(hero.defeatedEnemyIds).toEqual(['rootmaw-stalker'])
    expect(save.account.discoveries).toContain('defeated:rootmaw-stalker')
    expect(save.account.discoveries).toContain('node:fracture-gate')
    expect(nodeStatus(node('fracture-gate'), save, hero).reason).toBe('Defeat Echo Knight first.')
    const bastion = {
      ...save,
      heroes: save.heroes.map((h) => ({ ...h, defeatedEnemyIds: [...h.defeatedEnemyIds, 'echo-knight'] })),
    }
    expect(nodeStatus(node('fracture-gate'), bastion, selectedHero(bastion)).state).toBe('discovered')
  })

  it('does not clear a node when a fight there was lost', () => {
    const save = withRun('splintered-road')
    victoryFor(save.expedition!, 3)
    save.expedition!.history[2]!.outcome = 'defeat'
    expect(selectedHero(recordProgress(save))!.clearedNodeIds).toEqual([])
  })
})

describe('settling an expedition', () => {
  it('leaves a running expedition alone', () => {
    const save = withRun('splintered-road')
    expect(settleExpedition(save)).toBe(save)
    expect(settleExpedition(withHero())).toEqual(withHero())
  })

  it('banks secured loot and opens the first-return slot on a safe return', () => {
    const save = withRun('splintered-road')
    const expedition = save.expedition!
    expedition.outcome = 'returned'
    expedition.secured = [{ materialId: 'shard', quantity: 8 }, { materialId: 'scrap', quantity: 4 }]
    expedition.depositedGold = 5
    expedition.carriedGold = 7
    const settled = settleExpedition(save)
    expect(settled.expedition).toBeNull()
    expect(purseOf(settled).materials).toEqual({ shard: 8, scrap: 4 })
    expect(purseOf(settled).gold).toBe(12)
    expect(settled.account.slots).toBe(3)
    expect(settled.account.milestones).toEqual(['first-return'])
    expect(() => assertSaveData(settled)).not.toThrow()
  })

  it('banks only secured loot after a defeat, and opens no slot', () => {
    const save = withRun('splintered-road')
    const expedition = save.expedition!
    expedition.outcome = 'defeat'
    expedition.secured = [{ materialId: 'hide', quantity: 4 }]
    expedition.unsecured = [{ materialId: 'shard', quantity: 4 }]
    expedition.depositedGold = 5
    expedition.carriedGold = 7
    const settled = settleExpedition(save)
    expect(purseOf(settled).materials).toEqual({ hide: 4 })
    expect(purseOf(settled).gold).toBe(5)
    expect(settled.account.slots).toBe(2)
    expect(settled.account.milestones).toEqual([])
  })

  it('counts a safe return on the route, not a defeat, and masters the route at ten', () => {
    let save = withRun('splintered-road')
    expect(routeMastery(selectedHero(save), 'splintered-road')).toEqual({ returns: 0, mastered: false })
    for (let index = 0; index < MASTERY_RETURNS; index += 1) {
      const hero = selectedHero(save)!
      save = { ...save, expedition: startExpedition(hero, 'splintered-road', index + 1) }
      save.expedition!.outcome = 'returned'
      save = settleExpedition(save)
      expect(routeMastery(selectedHero(save), 'splintered-road').returns).toBe(index + 1)
    }
    expect(routeMastery(selectedHero(save), 'splintered-road').mastered).toBe(true)
    expect(routeMastery(selectedHero(save), 'withered-grove').mastered).toBe(false)
    save = { ...save, expedition: startExpedition(selectedHero(save)!, 'splintered-road', 99) }
    save.expedition!.outcome = 'defeat'
    expect(selectedHero(settleExpedition(save))!.routeReturns).toEqual({ 'splintered-road': MASTERY_RETURNS })
    expect(() => assertSaveData(settleExpedition(save))).not.toThrow()
  })

  it('plays a real road run to its end and settles it into a valid save', () => {
    let save = withRun('splintered-road', 5)
    const expedition = save.expedition!
    const defs = gameDefs()
    let guard = 0
    while (expedition.outcome === 'ongoing' && guard < 400_000) {
      const fights = expedition.history.length
      stepExpedition(expedition, defs)
      if (expedition.history.length !== fights) save = recordProgress(save)
      guard += 1
      if (expedition.history.length >= 4 && !expedition.returning && expedition.phase === 'travel') {
        expedition.returning = true
        expedition.travelMs = 0
      }
    }
    expect(expedition.outcome).not.toBe('ongoing')
    const settled = settleExpedition(save)
    expect(settled.expedition).toBeNull()
    expect(() => assertSaveData(settled)).not.toThrow()
  }, 360_000)
})

describe('discovery notices', () => {
  it('names the places whose discovery is new, and ignores ones already known', () => {
    expect(newlyDiscovered(['node:greyhaven', 'node:splintered-road'], ['node:greyhaven', 'node:splintered-road', 'node:withered-grove'])).toEqual(['Withered Grove'])
    expect(newlyDiscovered(['node:withered-grove'], ['node:withered-grove'])).toEqual([])
    expect(newlyDiscovered([], ['node:unknown-place'])).toEqual([])
  })
})

describe('Drowned Causeway in the save', () => {
  it('is discovered when the Splintered Road is cleared, and stays gated on both elites', () => {
    const save = withRun('sunken-causeway')
    expect(fightNodeIds(routes['sunken-causeway']!)).toEqual([
      'splintered-road',
      'splintered-road',
      'splintered-road',
      'drowned-causeway',
      'drowned-causeway',
      'drowned-causeway',
      'drowned-causeway',
    ])
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(next.account.discoveries).toContain('node:drowned-causeway')
    const hero = selectedHero(next)!
    expect(nodeStatus(node('drowned-causeway'), next, hero)).toEqual({
      state: 'locked',
      reason: 'Defeat Rootmaw Stalker and Echo Knight first.',
    })
    expect(canStartRoute({ ...next, expedition: null }, 'sunken-causeway')).toEqual({
      ok: false,
      reason: 'Drowned Causeway: Defeat Rootmaw Stalker and Echo Knight first.',
    })
    const ready = {
      ...next,
      expedition: null,
      heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] })),
    }
    expect(nodeStatus(node('drowned-causeway'), ready, selectedHero(ready)!).state).toBe('discovered')
    expect(canStartRoute(ready, 'sunken-causeway').ok).toBe(true)
  })

  it('records the Colossus as a defeated elite and lists the route info with its enemies', () => {
    let save = withRun('sunken-causeway')
    victoryFor(save.expedition!, 7)
    save = recordProgress(save)
    const hero = selectedHero(save)!
    expect(hero.defeatedEnemyIds).toEqual(['tidebound-colossus'])
    expect(hero.clearedNodeIds).toEqual(['splintered-road', 'drowned-causeway'])
    const info = routeInfo('sunken-causeway', save)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Mire Leech', 'Causeway Raider', 'Drowned Bulwark', 'Tidebound Colossus']))
    expect(info.levels).toEqual({ min: 1, max: 22 })
    expect(info.resources.map((entry) => entry.materialId)).toEqual(['scrap', 'riftglass'])
    expect(info.fights).toBe(7)
  })
})

describe('Rift Hollows in the save', () => {
  it('is discovered when the Splintered Road is cleared, and stays gated on the Colossus', () => {
    const save = withRun('rift-hollows')
    expect(fightNodeIds(routes['rift-hollows']!)).toEqual([
      'splintered-road',
      'splintered-road',
      'splintered-road',
      'rift-hollows',
      'rift-hollows',
      'rift-hollows',
      'rift-hollows',
    ])
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(next.account.discoveries).toContain('node:rift-hollows')
    const hero = selectedHero(next)!
    expect(nodeStatus(node('rift-hollows'), next, hero)).toEqual({
      state: 'locked',
      reason: 'Defeat Tidebound Colossus first.',
    })
    expect(canStartRoute({ ...next, expedition: null }, 'rift-hollows')).toEqual({
      ok: false,
      reason: 'Rift Hollows: Defeat Tidebound Colossus first.',
    })
    const warden = { ...next, expedition: null, heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] })) }
    expect(nodeStatus(node('rift-hollows'), warden, selectedHero(warden)!).state).toBe('locked')
    const ready = { ...next, expedition: null, heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['tidebound-colossus'] })) }
    expect(nodeStatus(node('rift-hollows'), ready, selectedHero(ready)!).state).toBe('discovered')
    expect(canStartRoute(ready, 'rift-hollows').ok).toBe(true)
  })

  it('records the Reaver as a defeated elite and lists the route info with its enemies', () => {
    let save = withRun('rift-hollows')
    victoryFor(save.expedition!, 7)
    save = recordProgress(save)
    const hero = selectedHero(save)!
    expect(hero.defeatedEnemyIds).toEqual(['hollowmaw-reaver'])
    expect(hero.clearedNodeIds).toEqual(['splintered-road', 'rift-hollows'])
    expect(save.account.discoveries).toContain('defeated:hollowmaw-reaver')
    const info = routeInfo('rift-hollows', save)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Rift Shade', 'Riftborn Brute', 'Hollow Channeler', 'Hollowmaw Reaver']))
    expect(info.levels).toEqual({ min: 1, max: 28 })
    expect(info.resources.map((entry) => entry.materialId)).toEqual(['scrap', 'duskiron'])
    expect(info.fights).toBe(7)
  })
})

describe('Cinder Scar in the save', () => {
  it('is discovered when the Splintered Road is cleared, and stays gated on the Reaver', () => {
    const save = withRun('cinder-scar')
    expect(fightNodeIds(routes['cinder-scar']!)).toEqual([
      'splintered-road',
      'splintered-road',
      'splintered-road',
      'cinder-scar',
      'cinder-scar',
      'cinder-scar',
      'cinder-scar',
    ])
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(next.account.discoveries).toContain('node:cinder-scar')
    const hero = selectedHero(next)!
    expect(nodeStatus(node('cinder-scar'), next, hero)).toEqual({
      state: 'locked',
      reason: 'Defeat Hollowmaw Reaver first.',
    })
    expect(canStartRoute({ ...next, expedition: null }, 'cinder-scar')).toEqual({
      ok: false,
      reason: 'Cinder Scar: Defeat Hollowmaw Reaver first.',
    })
    const colossus = { ...next, expedition: null, heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['tidebound-colossus'] })) }
    expect(nodeStatus(node('cinder-scar'), colossus, selectedHero(colossus)!).state).toBe('locked')
    const ready = { ...next, expedition: null, heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['hollowmaw-reaver'] })) }
    expect(nodeStatus(node('cinder-scar'), ready, selectedHero(ready)!).state).toBe('discovered')
    expect(canStartRoute(ready, 'cinder-scar').ok).toBe(true)
  })

  it('records the Tyrant as a defeated elite and lists the route info with its enemies', () => {
    let save = withRun('cinder-scar')
    victoryFor(save.expedition!, 7)
    save = recordProgress(save)
    const hero = selectedHero(save)!
    expect(hero.defeatedEnemyIds).toEqual(['emberwrought-tyrant'])
    expect(hero.clearedNodeIds).toEqual(['splintered-road', 'cinder-scar'])
    expect(save.account.discoveries).toContain('defeated:emberwrought-tyrant')
    const info = routeInfo('cinder-scar', save)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Cinder Imp', 'Slag Golem', 'Pyre Acolyte', 'Emberwrought Tyrant']))
    expect(info.levels).toEqual({ min: 1, max: 34 })
    expect(info.resources.map((entry) => entry.materialId)).toEqual(['scrap', 'cinderite'])
    expect(info.fights).toBe(7)
  })
})

describe('Bloodthorn Barrens in the save', () => {
  it('is discovered when the Splintered Road is cleared, and stays gated on the Tyrant', () => {
    const save = withRun('bloodthorn-barrens')
    expect(fightNodeIds(routes['bloodthorn-barrens']!)).toEqual([
      'splintered-road',
      'splintered-road',
      'splintered-road',
      'bloodthorn-barrens',
      'bloodthorn-barrens',
      'bloodthorn-barrens',
      'bloodthorn-barrens',
    ])
    victoryFor(save.expedition!, 3)
    const next = recordProgress(save)
    expect(next.account.discoveries).toContain('node:bloodthorn-barrens')
    const hero = selectedHero(next)!
    expect(nodeStatus(node('bloodthorn-barrens'), next, hero)).toEqual({
      state: 'locked',
      reason: 'Defeat Emberwrought Tyrant first.',
    })
    expect(canStartRoute({ ...next, expedition: null }, 'bloodthorn-barrens')).toEqual({
      ok: false,
      reason: 'Bloodthorn Barrens: Defeat Emberwrought Tyrant first.',
    })
    const ready = { ...next, expedition: null, heroes: next.heroes.map((h) => ({ ...h, defeatedEnemyIds: ['emberwrought-tyrant'] })) }
    expect(nodeStatus(node('bloodthorn-barrens'), ready, selectedHero(ready)!).state).toBe('discovered')
    expect(canStartRoute(ready, 'bloodthorn-barrens').ok).toBe(true)
  })

  it('records the Matriarch as a defeated elite and lists the route info with its enemies', () => {
    let save = withRun('bloodthorn-barrens')
    victoryFor(save.expedition!, 7)
    save = recordProgress(save)
    const hero = selectedHero(save)!
    expect(hero.defeatedEnemyIds).toEqual(['briar-matriarch'])
    expect(hero.clearedNodeIds).toEqual(['splintered-road', 'bloodthorn-barrens'])
    expect(save.account.discoveries).toContain('defeated:briar-matriarch')
    const info = routeInfo('bloodthorn-barrens', save)
    expect(info.enemyNames).toEqual(expect.arrayContaining(['Barbed Stalker', 'Venomhide Crawler', 'Thornwitch', 'Briar Matriarch']))
    expect(info.levels).toEqual({ min: 1, max: 40 })
    expect(info.resources.map((entry) => entry.materialId)).toEqual(['scrap', 'bloodstone'])
    expect(info.fights).toBe(7)
  })
})

describe('discovering beyond cleared nodes', () => {
  it('opens the Sunless Stair for a save that cleared the Rime Throne before it existed', () => {
    const save = withHero()
    const hero = selectedHero(save)!
    const old: SaveData = {
      ...save,
      heroes: save.heroes.map((item) => (item.id === hero.id ? { ...item, clearedNodeIds: [...item.clearedNodeIds, 'rime-throne'] } : item)),
    }
    expect(old.account.discoveries).not.toContain('node:sunless-stair')
    const next = discoverBeyondCleared(old)
    expect(next.account.discoveries).toContain('node:sunless-stair')
    expect(discoverBeyondCleared(next)).toBe(next)
  })

  it('changes nothing when no hero has cleared a node with a place beyond it', () => {
    const save = withHero()
    expect(discoverBeyondCleared(save)).toBe(save)
  })
})
