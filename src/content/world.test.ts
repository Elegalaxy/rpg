import { describe, expect, it } from 'vitest'

import { EXPEDITION_IDS } from '../sim/expedition.ts'

import { encounters } from './encounters.ts'
import { enemies } from './enemies.ts'
import {
  FRACTURE_GATE_NODE,
  GREYHAVEN_ID,
  LEG_TRAVEL_MS,
  FROSTFALL_PASS_NODE,
  bossRevealed,
  gateBlock,
  legs,
  nodes,
  regionOf,
  regions,
  routeEncounterIds,
  routes,
} from './world.ts'

describe('Fractured Frontier content', () => {
  it('has the twenty-six decided nodes and no others', () => {
    expect(Object.keys(nodes).sort()).toEqual(['bloodthorn-barrens', 'cinder-scar', 'drowned-causeway', 'fallen-bastion', 'first-wound', 'fracture-gate', 'frontier-breach', 'frostfall-pass', 'greyhaven', 'hailstone-barrow', 'high-bench', 'last-bedside', 'linden-wards', 'marrow-warrens', 'mirelight-grotto', 'oathless-foundry', 'rift-hollows', 'rime-throne', 'shiverglass-mere', 'splintered-road', 'stillwater-cisterns', 'sunless-stair', 'suture-orchard', 'tollgate-steps', 'whispering-gallery', 'withered-grove'])
    for (const [id, node] of Object.entries(nodes)) expect(node.id).toBe(id)
    expect(nodes[GREYHAVEN_ID]?.kind).toBe('town')
    expect(nodes[FRACTURE_GATE_NODE]?.kind).toBe('fracture')
    expect(new Set(Object.values(nodes).map((node) => node.discoveryId)).size).toBe(26)
  })

  it('resolves every reference: legs, routes, encounters, enemies, and materials', () => {
    for (const leg of legs) {
      expect(nodes[leg.from], leg.from).toBeDefined()
      expect(nodes[leg.to], leg.to).toBeDefined()
      expect(leg.travelMs).toBe(LEG_TRAVEL_MS)
    }
    for (const node of Object.values(nodes)) {
      for (const id of [...node.encounterIds, ...(node.drawEncounterIds ?? [])]) {
        const encounter = encounters[id]
        expect(encounter, `${node.id} encounter ${id}`).toBeDefined()
        for (const member of encounter?.members ?? []) expect(enemies[member.enemyId], member.enemyId).toBeDefined()
      }
      if (node.levels !== undefined) expect(node.levels.min).toBeLessThanOrEqual(node.levels.max)
    }
    const dropped = new Set(Object.values(enemies).flatMap((enemy) => (enemy.drop === undefined ? [] : [enemy.drop.materialId])))
    for (const node of Object.values(nodes)) {
      if (node.resource === undefined) continue
      expect(dropped.has(node.resource.materialId), node.resource.id).toBe(true)
      expect(node.resource.quantity).toBe(['drowned-causeway', 'rift-hollows', 'cinder-scar', 'bloodthorn-barrens', 'frostfall-pass', 'sunless-stair', 'tollgate-steps', 'linden-wards'].includes(node.id) ? 3 : 4)
    }
    expect(Object.values(nodes).filter((node) => node.resource !== undefined)).toHaveLength(11)
  })

  it('walks each route over real legs, and matches the expedition ids', () => {
    expect(Object.keys(routes).sort()).toEqual([...EXPEDITION_IDS].sort())
    for (const route of Object.values(routes)) {
      expect(route.nodeIds[0]).toBe(GREYHAVEN_ID)
      for (let index = 1; index < route.nodeIds.length; index += 1) {
        const from = route.nodeIds[index - 1]
        const to = route.nodeIds[index]
        expect(legs.some((leg) => leg.from === from && leg.to === to), `${route.id}: ${from} to ${to}`).toBe(true)
      }
      expect(routeEncounterIds(route).length).toBeGreaterThan(0)
    }
  })

  it('ends each branch in its elite and gates the Fracture Gate on both', () => {
    const grove = nodes['withered-grove']
    const bastion = nodes['fallen-bastion']
    expect(grove?.eliteEnemyId).toBe('rootmaw-stalker')
    expect(bastion?.eliteEnemyId).toBe('echo-knight')
    for (const id of [grove?.eliteEnemyId, bastion?.eliteEnemyId]) {
      expect(enemies[id ?? '']?.elite, id).toBe(true)
    }
    expect(grove?.encounterIds.at(-1)).toBe('rootmaw-stalker')
    expect(bastion?.encounterIds.at(-1)).toBe('echo-knight')
    const gate = nodes[FRACTURE_GATE_NODE]
    expect(gate?.gate?.defeatedEnemyIds).toEqual(['rootmaw-stalker', 'echo-knight'])
    expect(gate?.encounterIds).toEqual(['fractured-warden'])
    expect(enemies['fractured-warden']?.boss).toBe(true)
  })

  it('opens the Gate only after both elites, per hero, and shows the boss on arrival', () => {
    const gate = nodes[FRACTURE_GATE_NODE]
    if (gate === undefined) throw new Error('no gate')
    expect(gateBlock(gate, { defeatedEnemyIds: [] })).toBe('Defeat Rootmaw Stalker and Echo Knight first.')
    expect(gateBlock(gate, { defeatedEnemyIds: ['rootmaw-stalker'] })).toBe('Defeat Echo Knight first.')
    expect(gateBlock(gate, { defeatedEnemyIds: ['echo-knight'] })).toBe('Defeat Rootmaw Stalker first.')
    expect(gateBlock(gate, { defeatedEnemyIds: ['echo-knight', 'rootmaw-stalker'] })).toBeNull()
    expect(gateBlock(nodes['splintered-road']!, { defeatedEnemyIds: [] })).toBeNull()
    expect(bossRevealed(gate, false)).toBe(false)
    expect(bossRevealed(gate, true)).toBe(true)
    expect(bossRevealed(nodes['withered-grove']!, true)).toBe(false)
  })
})

describe('Drowned Causeway', () => {
  it('is a gated zone reached by a leg from the Splintered Road, ending in the Colossus', () => {
    const node = nodes['drowned-causeway']
    if (node === undefined) throw new Error('no causeway')
    expect(node).toMatchObject({
      name: 'Drowned Causeway',
      kind: 'zone',
      levels: { min: 17, max: 22 },
      encounterIds: ['leech-swarm', 'raider', 'causeway-mixed', 'tidebound-colossus'],
      drawEncounterIds: ['causeway-mixed', 'causeway-deep', 'leech-swarm'],
      eliteEnemyId: 'tidebound-colossus',
      resource: { id: 'riftglass-shoal', name: 'Riftglass Shoal', materialId: 'riftglass', quantity: 3 },
    })
    expect(node.gate?.defeatedEnemyIds).toEqual(['rootmaw-stalker', 'echo-knight'])
    expect(legs.some((leg) => leg.from === 'splintered-road' && leg.to === 'drowned-causeway' && leg.travelMs === LEG_TRAVEL_MS)).toBe(true)
    expect(routes['sunken-causeway']?.nodeIds).toEqual(['greyhaven', 'splintered-road', 'drowned-causeway'])
    expect(routeEncounterIds(routes['sunken-causeway']!)).toEqual([
      'shardling-pair',
      'wolf-pair',
      'deserter',
      'leech-swarm',
      'raider',
      'causeway-mixed',
      'tidebound-colossus',
    ])
  })

  it('names enemies, not ids, in the gate message', () => {
    const node = nodes['drowned-causeway']!
    expect(gateBlock(node, { defeatedEnemyIds: [] })).toBe('Defeat Rootmaw Stalker and Echo Knight first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['echo-knight'] })).toBe('Defeat Rootmaw Stalker first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['echo-knight', 'rootmaw-stalker'] })).toBeNull()
  })
})

describe('Rift Hollows', () => {
  it('is a gated zone reached by a leg from the Splintered Road, ending in the Reaver', () => {
    const node = nodes['rift-hollows']
    if (node === undefined) throw new Error('no hollows')
    expect(node).toMatchObject({
      name: 'Rift Hollows',
      kind: 'zone',
      levels: { min: 22, max: 28 },
      encounterIds: ['shade-pair', 'brute', 'hollows-mixed', 'hollowmaw-reaver'],
      drawEncounterIds: ['hollows-mixed', 'hollows-deep', 'shade-pair'],
      eliteEnemyId: 'hollowmaw-reaver',
      resource: { id: 'dusk-vein', name: 'Dusk Vein', materialId: 'duskiron', quantity: 3 },
      discoveryId: 'node:rift-hollows',
    })
    expect(node.gate?.defeatedEnemyIds).toEqual(['tidebound-colossus'])
    expect(legs.some((leg) => leg.from === 'splintered-road' && leg.to === 'rift-hollows' && leg.travelMs === LEG_TRAVEL_MS)).toBe(true)
    expect(legs.some((leg) => leg.to === 'rift-hollows' && leg.from === 'drowned-causeway')).toBe(false)
    expect(routes['rift-hollows']?.nodeIds).toEqual(['greyhaven', 'splintered-road', 'rift-hollows'])
    expect(routeEncounterIds(routes['rift-hollows']!)).toEqual([
      'shardling-pair',
      'wolf-pair',
      'deserter',
      'shade-pair',
      'brute',
      'hollows-mixed',
      'hollowmaw-reaver',
    ])
  })

  it('names the Colossus, not its id, in the gate message', () => {
    const node = nodes['rift-hollows']!
    expect(gateBlock(node, { defeatedEnemyIds: [] })).toBe('Defeat Tidebound Colossus first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] })).toBe('Defeat Tidebound Colossus first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['tidebound-colossus'] })).toBeNull()
  })
})

describe('Cinder Scar', () => {
  it('is a gated zone reached by a leg from the Splintered Road, ending in the Tyrant', () => {
    const node = nodes['cinder-scar']
    if (node === undefined) throw new Error('no cinder scar')
    expect(node).toMatchObject({
      name: 'Cinder Scar',
      kind: 'zone',
      levels: { min: 28, max: 34 },
      encounterIds: ['imp-swarm', 'golem', 'cinder-mixed', 'emberwrought-tyrant'],
      drawEncounterIds: ['cinder-mixed', 'cinder-deep', 'imp-swarm'],
      eliteEnemyId: 'emberwrought-tyrant',
      resource: { id: 'ember-seam', name: 'Ember Seam', materialId: 'cinderite', quantity: 3 },
      discoveryId: 'node:cinder-scar',
    })
    expect(node.gate?.defeatedEnemyIds).toEqual(['hollowmaw-reaver'])
    expect(legs.some((leg) => leg.from === 'splintered-road' && leg.to === 'cinder-scar' && leg.travelMs === LEG_TRAVEL_MS)).toBe(true)
    expect(legs.some((leg) => leg.to === 'cinder-scar' && leg.from !== 'splintered-road')).toBe(false)
    expect(routes['cinder-scar']?.nodeIds).toEqual(['greyhaven', 'splintered-road', 'cinder-scar'])
    expect(routeEncounterIds(routes['cinder-scar']!)).toEqual([
      'shardling-pair',
      'wolf-pair',
      'deserter',
      'imp-swarm',
      'golem',
      'cinder-mixed',
      'emberwrought-tyrant',
    ])
  })

  it('names the Reaver, not its id, in the gate message', () => {
    const node = nodes['cinder-scar']!
    expect(gateBlock(node, { defeatedEnemyIds: [] })).toBe('Defeat Hollowmaw Reaver first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['tidebound-colossus'] })).toBe('Defeat Hollowmaw Reaver first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['hollowmaw-reaver'] })).toBeNull()
  })
})

describe('Bloodthorn Barrens', () => {
  it('is a gated zone reached by a leg from the Splintered Road, ending in the Matriarch', () => {
    const node = nodes['bloodthorn-barrens']
    if (node === undefined) throw new Error('no bloodthorn barrens')
    expect(node).toMatchObject({
      name: 'Bloodthorn Barrens',
      kind: 'zone',
      levels: { min: 34, max: 40 },
      encounterIds: ['stalker-pair', 'crawler', 'barrens-mixed', 'briar-matriarch'],
      drawEncounterIds: ['barrens-mixed', 'barrens-deep', 'stalker-pair'],
      eliteEnemyId: 'briar-matriarch',
      resource: { id: 'bloodstone-outcrop', name: 'Bloodstone Outcrop', materialId: 'bloodstone', quantity: 3 },
      discoveryId: 'node:bloodthorn-barrens',
    })
    expect(node.gate?.defeatedEnemyIds).toEqual(['emberwrought-tyrant'])
    expect(legs.some((leg) => leg.from === 'splintered-road' && leg.to === 'bloodthorn-barrens' && leg.travelMs === LEG_TRAVEL_MS)).toBe(true)
    expect(legs.some((leg) => leg.to === 'bloodthorn-barrens' && leg.from !== 'splintered-road')).toBe(false)
    expect(routes['bloodthorn-barrens']).toMatchObject({ name: 'Road to the Bloodthorn Barrens', nodeIds: ['greyhaven', 'splintered-road', 'bloodthorn-barrens'] })
    expect(routeEncounterIds(routes['bloodthorn-barrens']!)).toEqual([
      'shardling-pair',
      'wolf-pair',
      'deserter',
      'stalker-pair',
      'crawler',
      'barrens-mixed',
      'briar-matriarch',
    ])
  })

  it('names the Tyrant, not its id, in the gate message', () => {
    const node = nodes['bloodthorn-barrens']!
    expect(gateBlock(node, { defeatedEnemyIds: [] })).toBe('Defeat Emberwrought Tyrant first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['hollowmaw-reaver'] })).toBe('Defeat Emberwrought Tyrant first.')
    expect(gateBlock(node, { defeatedEnemyIds: ['emberwrought-tyrant'] })).toBeNull()
  })

  it('puts the Frostfall Pass in the Pale Reach behind the Sovereign, with travel-only Road legs', () => {
    const pass = nodes[FROSTFALL_PASS_NODE]
    expect(pass).toMatchObject({ kind: 'zone', levels: { min: 40, max: 44 }, eliteEnemyId: 'rimefang-alpha', discoveryId: 'node:frostfall-pass' })
    expect(pass?.gate?.defeatedEnemyIds).toEqual(['sundered-sovereign'])
    expect(pass?.encounterIds).toEqual(['hound-pair', 'sentinel', 'pass-mixed', 'rimefang-alpha'])
    expect(pass?.drawEncounterIds).toEqual(['pass-mixed', 'pass-deep', 'hound-pair'])
    expect(pass?.resource).toEqual({ id: 'rime-vein', name: 'Rime Vein', materialId: 'rimesteel', quantity: 3 })
    expect(routes['pale-pass']?.nodeIds).toEqual([GREYHAVEN_ID, 'splintered-road', FROSTFALL_PASS_NODE])
    expect(legs.filter((leg) => leg.to === FROSTFALL_PASS_NODE).map((leg) => [leg.from, leg.travelOnly === true])).toEqual([
      ['splintered-road', true],
      ['frontier-breach', false],
    ])
    expect(legs.filter((leg) => leg.travelOnly === true).map((leg) => leg.to)).toEqual([FROSTFALL_PASS_NODE, 'shiverglass-mere', 'hailstone-barrow', 'sunless-stair', 'mirelight-grotto', 'marrow-warrens', 'tollgate-steps', 'whispering-gallery', 'oathless-foundry', 'linden-wards', 'stillwater-cisterns', 'suture-orchard'])
  })

  it('puts the Shiverglass Mere behind the Rimefang Alpha, with no resource and its own route', () => {
    const mere = nodes['shiverglass-mere']
    expect(mere).toMatchObject({ kind: 'zone', levels: { min: 43, max: 47 }, eliteEnemyId: 'glass-hierophant', discoveryId: 'node:shiverglass-mere' })
    expect(mere?.gate?.defeatedEnemyIds).toEqual(['rimefang-alpha'])
    expect(mere?.encounterIds).toEqual(['wisp-swarm', 'mere-mixed', 'glass-hierophant'])
    expect(mere?.drawEncounterIds).toEqual(['mere-mixed', 'mere-deep'])
    expect(mere?.resource).toBeUndefined()
    expect(routes['shiverglass-mere']?.nodeIds).toEqual([GREYHAVEN_ID, 'splintered-road', 'shiverglass-mere'])
    expect(legs.filter((leg) => leg.to === 'shiverglass-mere').map((leg) => [leg.from, leg.travelOnly === true])).toEqual([
      ['splintered-road', true],
      [FROSTFALL_PASS_NODE, false],
    ])
    expect(regionOf('shiverglass-mere')?.name).toBe('The Pale Reach')
  })

  it('puts the Hailstone Barrow behind the Rimefang Alpha, with no resource and its own route', () => {
    const barrow = nodes['hailstone-barrow']
    expect(barrow).toMatchObject({ kind: 'zone', levels: { min: 44, max: 48 }, eliteEnemyId: 'cairn-thane', discoveryId: 'node:hailstone-barrow' })
    expect(barrow?.gate?.defeatedEnemyIds).toEqual(['rimefang-alpha'])
    expect(barrow?.encounterIds).toEqual(['wight', 'barrow-mixed', 'cairn-thane'])
    expect(barrow?.drawEncounterIds).toEqual(['barrow-mixed', 'barrow-deep'])
    expect(barrow?.resource).toBeUndefined()
    expect(routes['hailstone-barrow']?.nodeIds).toEqual([GREYHAVEN_ID, 'splintered-road', 'hailstone-barrow'])
    expect(legs.filter((leg) => leg.to === 'hailstone-barrow').map((leg) => [leg.from, leg.travelOnly === true])).toEqual([
      ['splintered-road', true],
      [FROSTFALL_PASS_NODE, false],
    ])
    expect(regionOf('hailstone-barrow')?.name).toBe('The Pale Reach')
  })

  it('puts the Rime Throne behind the Hierophant and the Thane, revealed on arrival, with two routes through the Mere or the Barrow', () => {
    const throne = nodes['rime-throne']
    expect(throne).toMatchObject({ kind: 'fracture', levels: { min: 49, max: 50 }, bossRevealedOn: 'arrival', discoveryId: 'node:rime-throne', encounterIds: ['pale-regent'] })
    expect(throne?.gate?.defeatedEnemyIds).toEqual(['glass-hierophant', 'cairn-thane'])
    expect(throne?.resource).toBeUndefined()
    expect(throne?.drawEncounterIds).toBeUndefined()
    expect(routes['throne-via-mere']?.nodeIds).toEqual([GREYHAVEN_ID, 'splintered-road', 'shiverglass-mere', 'rime-throne'])
    expect(routes['throne-via-barrow']?.nodeIds).toEqual([GREYHAVEN_ID, 'splintered-road', 'hailstone-barrow', 'rime-throne'])
    expect(legs.filter((leg) => leg.to === 'rime-throne').map((leg) => [leg.from, leg.travelMs, leg.travelOnly === true])).toEqual([
      ['shiverglass-mere', 20_000, false],
      ['hailstone-barrow', 20_000, false],
    ])
    expect(regionOf('rime-throne')?.name).toBe('The Pale Reach')
  })

  it('assigns every node to exactly one region, and the Pass to the Pale Reach', () => {
    expect(regions.map((region) => region.id)).toEqual(['fractured-frontier', 'pale-reach', 'gloamdeep', 'brass-assize', 'evertend'])
    const assigned = regions.flatMap((region) => region.nodeIds)
    expect([...assigned].sort()).toEqual(Object.keys(nodes).sort())
    expect(regionOf(FROSTFALL_PASS_NODE)?.name).toBe('The Pale Reach')
    expect(regionOf('splintered-road')?.name).toBe('Fractured Frontier')
    expect(regionOf('nowhere')).toBeUndefined()
  })
})
