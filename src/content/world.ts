/**
 * The Fractured Frontier, decided in G7. Nodes are places, legs are the walks between them, and a
 * route is a path out from Greyhaven that an expedition follows. Node discovery is shared across the
 * account. The gate on the Fracture Gate is personal, because it reads what this hero has defeated.
 */

import { enemies } from './enemies.ts'

export type NodeKind = 'town' | 'zone' | 'fracture'

export type ResourceNode = {
  id: string
  name: string
  materialId: string
  /** What one visit gives. */
  quantity: number
}

export type NodeGate = {
  /** The hero must have defeated each of these enemies at least once. Personal to the hero. */
  defeatedEnemyIds: readonly string[]
}

export type WorldNode = {
  id: string
  name: string
  kind: NodeKind
  /** Recommended hero level range. Towns have none. */
  levels?: { min: number; max: number }
  /** Fights in order, each followed by the next leg's walk. Ids come from `encounters.ts`. */
  encounterIds: readonly string[]
  /** Where fights past the fixed list come from. Omitted repeats the fixed list. */
  drawEncounterIds?: readonly string[]
  resource?: ResourceNode
  /** The elite that ends a branch. Defeating it counts toward the Fracture Gate. */
  eliteEnemyId?: string
  gate?: NodeGate
  /** When the boss here becomes known to the hero. Only the Fracture Gate has one. */
  bossRevealedOn?: 'arrival'
  /** Account-wide discovery flag set the first time any hero arrives. */
  discoveryId: string
}

export type Leg = {
  from: string
  to: string
  travelMs: number
  /** Walkable by routes but never drawn on the map and never a discovery link (Road to Reach legs, Step 15.3). */
  travelOnly?: boolean
}

/** A map region: a named set of nodes with its own painted map (Step 15.3). */
export type Region = {
  id: string
  name: string
  nodeIds: readonly string[]
}

export type Route = {
  id: string
  name: string
  /** Nodes in order, starting at Greyhaven. */
  nodeIds: readonly string[]
}

/** Every leg is the road's ordinary 20 seconds. A return walk is the same. */
export const LEG_TRAVEL_MS = 20_000

export const GREYHAVEN_ID = 'greyhaven'
export const SPLINTERED_ROAD_NODE = 'splintered-road'
export const WITHERED_GROVE_NODE = 'withered-grove'
export const FALLEN_BASTION_NODE = 'fallen-bastion'
export const FRACTURE_GATE_NODE = 'fracture-gate'
export const DROWNED_CAUSEWAY_NODE = 'drowned-causeway'
export const RIFT_HOLLOWS_NODE = 'rift-hollows'
export const CINDER_SCAR_NODE = 'cinder-scar'
export const BLOODTHORN_BARRENS_NODE = 'bloodthorn-barrens'
export const FRONTIER_BREACH_NODE = 'frontier-breach'
export const FROSTFALL_PASS_NODE = 'frostfall-pass'
export const SHIVERGLASS_MERE_NODE = 'shiverglass-mere'
export const HAILSTONE_BARROW_NODE = 'hailstone-barrow'
export const RIME_THRONE_NODE = 'rime-throne'
export const SUNLESS_STAIR_NODE = 'sunless-stair'
export const MIRELIGHT_GROTTO_NODE = 'mirelight-grotto'
export const MARROW_WARRENS_NODE = 'marrow-warrens'
export const FIRST_WOUND_NODE = 'first-wound'
export const TOLLGATE_STEPS_NODE = 'tollgate-steps'
export const WHISPERING_GALLERY_NODE = 'whispering-gallery'
export const OATHLESS_FOUNDRY_NODE = 'oathless-foundry'
export const HIGH_BENCH_NODE = 'high-bench'
export const LINDEN_WARDS_NODE = 'linden-wards'
export const STILLWATER_CISTERNS_NODE = 'stillwater-cisterns'
export const SUTURE_ORCHARD_NODE = 'suture-orchard'
export const LAST_BEDSIDE_NODE = 'last-bedside'

export const nodes: { readonly [id: string]: WorldNode } = {
  [GREYHAVEN_ID]: {
    id: GREYHAVEN_ID,
    name: 'Greyhaven',
    kind: 'town',
    encounterIds: [],
    discoveryId: 'node:greyhaven',
  },
  [SPLINTERED_ROAD_NODE]: {
    id: SPLINTERED_ROAD_NODE,
    name: 'Splintered Road',
    kind: 'zone',
    levels: { min: 1, max: 7 },
    encounterIds: ['shardling-pair', 'wolf-pair', 'deserter'],
    drawEncounterIds: ['shardling-pair', 'wolf-pair', 'deserter', 'road-mixed'],
    resource: { id: 'scrap-heap', name: 'Scrap Heap', materialId: 'scrap', quantity: 4 },
    discoveryId: 'node:splintered-road',
  },
  [WITHERED_GROVE_NODE]: {
    id: WITHERED_GROVE_NODE,
    name: 'Withered Grove',
    kind: 'zone',
    levels: { min: 6, max: 14 },
    encounterIds: ['grove-mixed', 'rootmaw-stalker'],
    drawEncounterIds: ['grove-mixed', 'grove-deep'],
    resource: { id: 'hollow-thicket', name: 'Hollow Thicket', materialId: 'hide', quantity: 4 },
    eliteEnemyId: 'rootmaw-stalker',
    discoveryId: 'node:withered-grove',
  },
  [FALLEN_BASTION_NODE]: {
    id: FALLEN_BASTION_NODE,
    name: 'Fallen Bastion',
    kind: 'zone',
    levels: { min: 8, max: 16 },
    encounterIds: ['bastion-mixed', 'echo-knight'],
    drawEncounterIds: ['bastion-mixed', 'bastion-deep'],
    resource: { id: 'shard-seam', name: 'Shard Seam', materialId: 'shard', quantity: 4 },
    eliteEnemyId: 'echo-knight',
    discoveryId: 'node:fallen-bastion',
  },
  [DROWNED_CAUSEWAY_NODE]: {
    id: DROWNED_CAUSEWAY_NODE,
    name: 'Drowned Causeway',
    kind: 'zone',
    levels: { min: 17, max: 22 },
    encounterIds: ['leech-swarm', 'raider', 'causeway-mixed', 'tidebound-colossus'],
    drawEncounterIds: ['causeway-mixed', 'causeway-deep', 'leech-swarm'],
    resource: { id: 'riftglass-shoal', name: 'Riftglass Shoal', materialId: 'riftglass', quantity: 3 },
    eliteEnemyId: 'tidebound-colossus',
    gate: { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] },
    discoveryId: 'node:drowned-causeway',
  },
  [RIFT_HOLLOWS_NODE]: {
    id: RIFT_HOLLOWS_NODE,
    name: 'Rift Hollows',
    kind: 'zone',
    levels: { min: 22, max: 28 },
    encounterIds: ['shade-pair', 'brute', 'hollows-mixed', 'hollowmaw-reaver'],
    drawEncounterIds: ['hollows-mixed', 'hollows-deep', 'shade-pair'],
    resource: { id: 'dusk-vein', name: 'Dusk Vein', materialId: 'duskiron', quantity: 3 },
    eliteEnemyId: 'hollowmaw-reaver',
    gate: { defeatedEnemyIds: ['tidebound-colossus'] },
    discoveryId: 'node:rift-hollows',
  },
  [CINDER_SCAR_NODE]: {
    id: CINDER_SCAR_NODE,
    name: 'Cinder Scar',
    kind: 'zone',
    levels: { min: 28, max: 34 },
    encounterIds: ['imp-swarm', 'golem', 'cinder-mixed', 'emberwrought-tyrant'],
    drawEncounterIds: ['cinder-mixed', 'cinder-deep', 'imp-swarm'],
    resource: { id: 'ember-seam', name: 'Ember Seam', materialId: 'cinderite', quantity: 3 },
    eliteEnemyId: 'emberwrought-tyrant',
    gate: { defeatedEnemyIds: ['hollowmaw-reaver'] },
    discoveryId: 'node:cinder-scar',
  },
  [BLOODTHORN_BARRENS_NODE]: {
    id: BLOODTHORN_BARRENS_NODE,
    name: 'Bloodthorn Barrens',
    kind: 'zone',
    levels: { min: 34, max: 40 },
    encounterIds: ['stalker-pair', 'crawler', 'barrens-mixed', 'briar-matriarch'],
    drawEncounterIds: ['barrens-mixed', 'barrens-deep', 'stalker-pair'],
    resource: { id: 'bloodstone-outcrop', name: 'Bloodstone Outcrop', materialId: 'bloodstone', quantity: 3 },
    eliteEnemyId: 'briar-matriarch',
    gate: { defeatedEnemyIds: ['emberwrought-tyrant'] },
    discoveryId: 'node:bloodthorn-barrens',
  },
  [FROSTFALL_PASS_NODE]: {
    id: FROSTFALL_PASS_NODE,
    name: 'Frostfall Pass',
    kind: 'zone',
    levels: { min: 40, max: 44 },
    encounterIds: ['hound-pair', 'sentinel', 'pass-mixed', 'rimefang-alpha'],
    drawEncounterIds: ['pass-mixed', 'pass-deep', 'hound-pair'],
    resource: { id: 'rime-vein', name: 'Rime Vein', materialId: 'rimesteel', quantity: 3 },
    eliteEnemyId: 'rimefang-alpha',
    gate: { defeatedEnemyIds: ['sundered-sovereign'] },
    discoveryId: 'node:frostfall-pass',
  },
  [SHIVERGLASS_MERE_NODE]: {
    id: SHIVERGLASS_MERE_NODE,
    name: 'Shiverglass Mere',
    kind: 'zone',
    levels: { min: 43, max: 47 },
    encounterIds: ['wisp-swarm', 'mere-mixed', 'glass-hierophant'],
    drawEncounterIds: ['mere-mixed', 'mere-deep'],
    eliteEnemyId: 'glass-hierophant',
    gate: { defeatedEnemyIds: ['rimefang-alpha'] },
    discoveryId: 'node:shiverglass-mere',
  },
  [HAILSTONE_BARROW_NODE]: {
    id: HAILSTONE_BARROW_NODE,
    name: 'Hailstone Barrow',
    kind: 'zone',
    levels: { min: 44, max: 48 },
    encounterIds: ['wight', 'barrow-mixed', 'cairn-thane'],
    drawEncounterIds: ['barrow-mixed', 'barrow-deep'],
    eliteEnemyId: 'cairn-thane',
    gate: { defeatedEnemyIds: ['rimefang-alpha'] },
    discoveryId: 'node:hailstone-barrow',
  },
  [SUNLESS_STAIR_NODE]: {
    id: SUNLESS_STAIR_NODE,
    name: 'The Sunless Stair',
    kind: 'zone',
    levels: { min: 50, max: 54 },
    encounterIds: ['crawler-pair', 'sentry', 'stair-mixed', 'blightmaw-broodmother'],
    drawEncounterIds: ['stair-mixed', 'stair-deep', 'crawler-pair'],
    resource: { id: 'gloam-seam', name: 'Gloam Seam', materialId: 'gloamsilver', quantity: 3 },
    eliteEnemyId: 'blightmaw-broodmother',
    gate: { defeatedEnemyIds: ['pale-regent'] },
    discoveryId: 'node:sunless-stair',
  },
  [MIRELIGHT_GROTTO_NODE]: {
    id: MIRELIGHT_GROTTO_NODE,
    name: 'Mirelight Grotto',
    kind: 'zone',
    levels: { min: 53, max: 57 },
    encounterIds: ['glowcap-swarm', 'grotto-mixed', 'lantern-oracle'],
    drawEncounterIds: ['grotto-mixed', 'grotto-deep'],
    eliteEnemyId: 'lantern-oracle',
    gate: { defeatedEnemyIds: ['blightmaw-broodmother'] },
    discoveryId: 'node:mirelight-grotto',
  },
  [MARROW_WARRENS_NODE]: {
    id: MARROW_WARRENS_NODE,
    name: 'The Marrow Warrens',
    kind: 'zone',
    levels: { min: 54, max: 58 },
    encounterIds: ['ghoul', 'warrens-mixed', 'ossuary-warlord'],
    drawEncounterIds: ['warrens-mixed', 'warrens-deep'],
    eliteEnemyId: 'ossuary-warlord',
    gate: { defeatedEnemyIds: ['blightmaw-broodmother'] },
    discoveryId: 'node:marrow-warrens',
  },
  [FIRST_WOUND_NODE]: {
    id: FIRST_WOUND_NODE,
    name: 'The First Wound',
    kind: 'fracture',
    levels: { min: 59, max: 60 },
    encounterIds: ['lightless-queen'],
    gate: { defeatedEnemyIds: ['lantern-oracle', 'ossuary-warlord'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:first-wound',
  },
  [TOLLGATE_STEPS_NODE]: {
    id: TOLLGATE_STEPS_NODE,
    name: 'The Tollgate Steps',
    kind: 'zone',
    levels: { min: 60, max: 64 },
    encounterIds: ['hound-toll-pair', 'juror', 'steps-mixed', 'brazen-bailiff'],
    drawEncounterIds: ['steps-mixed', 'steps-deep', 'hound-toll-pair'],
    resource: { id: 'toll-vein', name: 'Toll Vein', materialId: 'tollbrass', quantity: 3 },
    eliteEnemyId: 'brazen-bailiff',
    gate: { defeatedEnemyIds: ['lightless-queen'] },
    discoveryId: 'node:tollgate-steps',
  },
  [WHISPERING_GALLERY_NODE]: {
    id: WHISPERING_GALLERY_NODE,
    name: 'The Whispering Gallery',
    kind: 'zone',
    levels: { min: 63, max: 67 },
    encounterIds: ['moth-swarm', 'gallery-mixed', 'quiet-advocate'],
    drawEncounterIds: ['gallery-mixed', 'gallery-deep'],
    eliteEnemyId: 'quiet-advocate',
    gate: { defeatedEnemyIds: ['brazen-bailiff'] },
    discoveryId: 'node:whispering-gallery',
  },
  [OATHLESS_FOUNDRY_NODE]: {
    id: OATHLESS_FOUNDRY_NODE,
    name: 'The Oathless Foundry',
    kind: 'zone',
    levels: { min: 64, max: 68 },
    encounterIds: ['convict', 'foundry-mixed', 'foundry-headsman'],
    drawEncounterIds: ['foundry-mixed', 'foundry-deep'],
    eliteEnemyId: 'foundry-headsman',
    gate: { defeatedEnemyIds: ['brazen-bailiff'] },
    discoveryId: 'node:oathless-foundry',
  },
  [HIGH_BENCH_NODE]: {
    id: HIGH_BENCH_NODE,
    name: 'The High Bench',
    kind: 'fracture',
    levels: { min: 69, max: 70 },
    encounterIds: ['last-arbiter'],
    gate: { defeatedEnemyIds: ['quiet-advocate', 'foundry-headsman'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:high-bench',
  },
  [LINDEN_WARDS_NODE]: {
    id: LINDEN_WARDS_NODE,
    name: 'The Linden Wards',
    kind: 'zone',
    levels: { min: 70, max: 73 },
    encounterIds: ['orderly', 'patient-pair', 'wards-mixed', 'lampless-porter'],
    drawEncounterIds: ['wards-mixed', 'wards-deep', 'patient-pair'],
    resource: { id: 'resin-tap', name: 'Resin Tap', materialId: 'heartresin', quantity: 3 },
    eliteEnemyId: 'lampless-porter',
    gate: { defeatedEnemyIds: ['last-arbiter'] },
    discoveryId: 'node:linden-wards',
  },
  [STILLWATER_CISTERNS_NODE]: {
    id: STILLWATER_CISTERNS_NODE,
    name: 'The Stillwater Cisterns',
    kind: 'zone',
    levels: { min: 73, max: 76 },
    encounterIds: ['sleeper', 'sleeper-pair', 'cistern-mixed', 'cistern-almoner'],
    drawEncounterIds: ['cistern-mixed', 'cistern-deep', 'sleeper-pair'],
    eliteEnemyId: 'cistern-almoner',
    gate: { defeatedEnemyIds: ['lampless-porter'] },
    discoveryId: 'node:stillwater-cisterns',
  },
  [SUTURE_ORCHARD_NODE]: {
    id: SUTURE_ORCHARD_NODE,
    name: 'The Suture Orchard',
    kind: 'zone',
    levels: { min: 74, max: 77 },
    encounterIds: ['pruner', 'pruner-pair', 'orchard-mixed', 'graft-surgeon'],
    drawEncounterIds: ['orchard-mixed', 'orchard-deep', 'pruner-pair'],
    eliteEnemyId: 'graft-surgeon',
    gate: { defeatedEnemyIds: ['lampless-porter'] },
    discoveryId: 'node:suture-orchard',
  },
  [LAST_BEDSIDE_NODE]: {
    id: LAST_BEDSIDE_NODE,
    name: 'The Last Bedside',
    kind: 'fracture',
    levels: { min: 78, max: 79 },
    encounterIds: ['matron-everwake'],
    gate: { defeatedEnemyIds: ['cistern-almoner', 'graft-surgeon'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:last-bedside',
  },
  [FRACTURE_GATE_NODE]: {
    id: FRACTURE_GATE_NODE,
    name: 'Fracture Gate',
    kind: 'fracture',
    levels: { min: 18, max: 20 },
    encounterIds: ['fractured-warden'],
    gate: { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:fracture-gate',
  },
  [FRONTIER_BREACH_NODE]: {
    id: FRONTIER_BREACH_NODE,
    name: 'The Frontier Breach',
    kind: 'fracture',
    levels: { min: 38, max: 40 },
    encounterIds: ['sundered-sovereign'],
    gate: { defeatedEnemyIds: ['briar-matriarch'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:frontier-breach',
  },
  [RIME_THRONE_NODE]: {
    id: RIME_THRONE_NODE,
    name: 'The Rime Throne',
    kind: 'fracture',
    levels: { min: 49, max: 50 },
    encounterIds: ['pale-regent'],
    gate: { defeatedEnemyIds: ['glass-hierophant', 'cairn-thane'] },
    bossRevealedOn: 'arrival',
    discoveryId: 'node:rime-throne',
  },
}

export const legs: readonly Leg[] = [
  { from: GREYHAVEN_ID, to: SPLINTERED_ROAD_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: WITHERED_GROVE_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: FALLEN_BASTION_NODE, travelMs: LEG_TRAVEL_MS },
  { from: WITHERED_GROVE_NODE, to: FRACTURE_GATE_NODE, travelMs: LEG_TRAVEL_MS },
  { from: FALLEN_BASTION_NODE, to: FRACTURE_GATE_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: DROWNED_CAUSEWAY_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: RIFT_HOLLOWS_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: CINDER_SCAR_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SPLINTERED_ROAD_NODE, to: BLOODTHORN_BARRENS_NODE, travelMs: LEG_TRAVEL_MS },
  { from: BLOODTHORN_BARRENS_NODE, to: FRONTIER_BREACH_NODE, travelMs: LEG_TRAVEL_MS },
  // The Pale Reach (Step 15.3). The Road legs are walkable only: a Reach node is found by clearing the Breach, not the Road.
  { from: SPLINTERED_ROAD_NODE, to: FROSTFALL_PASS_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: FRONTIER_BREACH_NODE, to: FROSTFALL_PASS_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 15.4: the Mere is walked from the Road and found by clearing the Pass.
  { from: SPLINTERED_ROAD_NODE, to: SHIVERGLASS_MERE_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: FROSTFALL_PASS_NODE, to: SHIVERGLASS_MERE_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 15.5: the Barrow is walked from the Road and found by clearing the Pass, like the Mere.
  { from: SPLINTERED_ROAD_NODE, to: HAILSTONE_BARROW_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: FROSTFALL_PASS_NODE, to: HAILSTONE_BARROW_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 15.6: the Throne is found by clearing the Mere or the Barrow (both legs are drawn and discover).
  { from: SHIVERGLASS_MERE_NODE, to: RIME_THRONE_NODE, travelMs: LEG_TRAVEL_MS },
  { from: HAILSTONE_BARROW_NODE, to: RIME_THRONE_NODE, travelMs: LEG_TRAVEL_MS },
  // The Gloamdeep (Step 16.1). Walked from the Road, found by clearing the Rime Throne.
  { from: SPLINTERED_ROAD_NODE, to: SUNLESS_STAIR_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: RIME_THRONE_NODE, to: SUNLESS_STAIR_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 16.2: the Grotto is walked from the Road and found by clearing the Stair.
  { from: SPLINTERED_ROAD_NODE, to: MIRELIGHT_GROTTO_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: SUNLESS_STAIR_NODE, to: MIRELIGHT_GROTTO_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 16.3: the Warrens is walked from the Road and found by clearing the Stair.
  { from: SPLINTERED_ROAD_NODE, to: MARROW_WARRENS_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: SUNLESS_STAIR_NODE, to: MARROW_WARRENS_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 16.4: the Wound is found by clearing the Grotto or the Warrens (both legs are drawn and discover).
  { from: MIRELIGHT_GROTTO_NODE, to: FIRST_WOUND_NODE, travelMs: LEG_TRAVEL_MS },
  { from: MARROW_WARRENS_NODE, to: FIRST_WOUND_NODE, travelMs: LEG_TRAVEL_MS },
  // The Brass Assize (Step 17.1). Walked from the Road, found by clearing the First Wound.
  { from: SPLINTERED_ROAD_NODE, to: TOLLGATE_STEPS_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: FIRST_WOUND_NODE, to: TOLLGATE_STEPS_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 17.2: the Gallery is walked from the Road and found by clearing the Steps.
  { from: SPLINTERED_ROAD_NODE, to: WHISPERING_GALLERY_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: TOLLGATE_STEPS_NODE, to: WHISPERING_GALLERY_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 17.3: the Foundry is walked from the Road and found by clearing the Steps.
  { from: SPLINTERED_ROAD_NODE, to: OATHLESS_FOUNDRY_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: TOLLGATE_STEPS_NODE, to: OATHLESS_FOUNDRY_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 17.4: the Bench is found by clearing the Gallery or the Foundry (both legs are drawn and discover).
  { from: WHISPERING_GALLERY_NODE, to: HIGH_BENCH_NODE, travelMs: LEG_TRAVEL_MS },
  { from: OATHLESS_FOUNDRY_NODE, to: HIGH_BENCH_NODE, travelMs: LEG_TRAVEL_MS },
  // The Evertend (Step 19.1). Walked from the Road, found by beating the Last Arbiter at the Bench.
  { from: SPLINTERED_ROAD_NODE, to: LINDEN_WARDS_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: HIGH_BENCH_NODE, to: LINDEN_WARDS_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 19.2: the Cisterns are walked from the Road and found by clearing the Wards.
  { from: SPLINTERED_ROAD_NODE, to: STILLWATER_CISTERNS_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: LINDEN_WARDS_NODE, to: STILLWATER_CISTERNS_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 19.3: the Orchard is walked from the Road and found by clearing the Wards.
  { from: SPLINTERED_ROAD_NODE, to: SUTURE_ORCHARD_NODE, travelMs: LEG_TRAVEL_MS, travelOnly: true },
  { from: LINDEN_WARDS_NODE, to: SUTURE_ORCHARD_NODE, travelMs: LEG_TRAVEL_MS },
  // Step 19.4: the Last Bedside lies past both branches.
  { from: STILLWATER_CISTERNS_NODE, to: LAST_BEDSIDE_NODE, travelMs: LEG_TRAVEL_MS },
  { from: SUTURE_ORCHARD_NODE, to: LAST_BEDSIDE_NODE, travelMs: LEG_TRAVEL_MS },
]

/** Route ids match the expedition ids the simulation accepts. */
export const routes: { readonly [id: string]: Route } = {
  'splintered-road': {
    id: 'splintered-road',
    name: 'Splintered Road',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE],
  },
  'withered-grove': {
    id: 'withered-grove',
    name: 'Road to the Withered Grove',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, WITHERED_GROVE_NODE],
  },
  'fallen-bastion': {
    id: 'fallen-bastion',
    name: 'Road to the Fallen Bastion',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, FALLEN_BASTION_NODE],
  },
  'fracture-via-grove': {
    id: 'fracture-via-grove',
    name: 'Fracture Gate through the Grove',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, WITHERED_GROVE_NODE, FRACTURE_GATE_NODE],
  },
  'fracture-via-bastion': {
    id: 'fracture-via-bastion',
    name: 'Fracture Gate through the Bastion',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, FALLEN_BASTION_NODE, FRACTURE_GATE_NODE],
  },
  'sunken-causeway': {
    id: 'sunken-causeway',
    name: 'Road to the Drowned Causeway',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, DROWNED_CAUSEWAY_NODE],
  },
  'rift-hollows': {
    id: 'rift-hollows',
    name: 'Road to the Rift Hollows',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, RIFT_HOLLOWS_NODE],
  },
  'cinder-scar': {
    id: 'cinder-scar',
    name: 'Road to the Cinder Scar',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, CINDER_SCAR_NODE],
  },
  'bloodthorn-barrens': {
    id: 'bloodthorn-barrens',
    name: 'Road to the Bloodthorn Barrens',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, BLOODTHORN_BARRENS_NODE],
  },
  'frontier-breach': {
    id: 'frontier-breach',
    name: 'Road to the Frontier Breach',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, BLOODTHORN_BARRENS_NODE, FRONTIER_BREACH_NODE],
  },
  'pale-pass': {
    id: 'pale-pass',
    name: 'Road to the Frostfall Pass',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, FROSTFALL_PASS_NODE],
  },
  'shiverglass-mere': {
    id: 'shiverglass-mere',
    name: 'Road to the Shiverglass Mere',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, SHIVERGLASS_MERE_NODE],
  },
  'hailstone-barrow': {
    id: 'hailstone-barrow',
    name: 'Road to the Hailstone Barrow',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, HAILSTONE_BARROW_NODE],
  },
  'throne-via-mere': {
    id: 'throne-via-mere',
    name: 'Rime Throne through the Mere',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, SHIVERGLASS_MERE_NODE, RIME_THRONE_NODE],
  },
  'throne-via-barrow': {
    id: 'throne-via-barrow',
    name: 'Rime Throne through the Barrow',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, HAILSTONE_BARROW_NODE, RIME_THRONE_NODE],
  },
  'sunless-stair': {
    id: 'sunless-stair',
    name: 'Road to the Sunless Stair',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, SUNLESS_STAIR_NODE],
  },
  'mirelight-grotto': {
    id: 'mirelight-grotto',
    name: 'Road to the Mirelight Grotto',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, MIRELIGHT_GROTTO_NODE],
  },
  'marrow-warrens': {
    id: 'marrow-warrens',
    name: 'Road to the Marrow Warrens',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, MARROW_WARRENS_NODE],
  },
  'wound-via-grotto': {
    id: 'wound-via-grotto',
    name: 'First Wound through the Grotto',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, MIRELIGHT_GROTTO_NODE, FIRST_WOUND_NODE],
  },
  'wound-via-warrens': {
    id: 'wound-via-warrens',
    name: 'First Wound through the Warrens',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, MARROW_WARRENS_NODE, FIRST_WOUND_NODE],
  },
  'tollgate-steps': {
    id: 'tollgate-steps',
    name: 'Road to the Tollgate Steps',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, TOLLGATE_STEPS_NODE],
  },
  'whispering-gallery': {
    id: 'whispering-gallery',
    name: 'Road to the Whispering Gallery',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, WHISPERING_GALLERY_NODE],
  },
  'oathless-foundry': {
    id: 'oathless-foundry',
    name: 'Road to the Oathless Foundry',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, OATHLESS_FOUNDRY_NODE],
  },
  'bench-via-gallery': {
    id: 'bench-via-gallery',
    name: 'High Bench through the Gallery',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, WHISPERING_GALLERY_NODE, HIGH_BENCH_NODE],
  },
  'bench-via-foundry': {
    id: 'bench-via-foundry',
    name: 'High Bench through the Foundry',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, OATHLESS_FOUNDRY_NODE, HIGH_BENCH_NODE],
  },
  'linden-wards': {
    id: 'linden-wards',
    name: 'Road to the Linden Wards',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, LINDEN_WARDS_NODE],
  },
  'stillwater-cisterns': {
    id: 'stillwater-cisterns',
    name: 'Road to the Stillwater Cisterns',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, STILLWATER_CISTERNS_NODE],
  },
  'suture-orchard': {
    id: 'suture-orchard',
    name: 'Road to the Suture Orchard',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, SUTURE_ORCHARD_NODE],
  },
  'bedside-via-cisterns': {
    id: 'bedside-via-cisterns',
    name: 'Last Bedside through the Cisterns',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, STILLWATER_CISTERNS_NODE, LAST_BEDSIDE_NODE],
  },
  'bedside-via-orchard': {
    id: 'bedside-via-orchard',
    name: 'Last Bedside through the Orchard',
    nodeIds: [GREYHAVEN_ID, SPLINTERED_ROAD_NODE, SUTURE_ORCHARD_NODE, LAST_BEDSIDE_NODE],
  },
}

export const FRONTIER_REGION_ID = 'fractured-frontier'
export const PALE_REACH_REGION_ID = 'pale-reach'
export const GLOAMDEEP_REGION_ID = 'gloamdeep'
export const BRASS_ASSIZE_REGION_ID = 'brass-assize'
export const EVERTEND_REGION_ID = 'evertend'

/** The map regions in display order. Every node except Greyhaven and the Road (the Reach's portal) belongs to one. */
export const regions: readonly Region[] = [
  {
    id: FRONTIER_REGION_ID,
    name: 'Fractured Frontier',
    nodeIds: [
      GREYHAVEN_ID,
      SPLINTERED_ROAD_NODE,
      WITHERED_GROVE_NODE,
      FALLEN_BASTION_NODE,
      FRACTURE_GATE_NODE,
      DROWNED_CAUSEWAY_NODE,
      RIFT_HOLLOWS_NODE,
      CINDER_SCAR_NODE,
      BLOODTHORN_BARRENS_NODE,
      FRONTIER_BREACH_NODE,
    ],
  },
  { id: PALE_REACH_REGION_ID, name: 'The Pale Reach', nodeIds: [FROSTFALL_PASS_NODE, SHIVERGLASS_MERE_NODE, HAILSTONE_BARROW_NODE, RIME_THRONE_NODE] },
  { id: GLOAMDEEP_REGION_ID, name: 'The Gloamdeep', nodeIds: [SUNLESS_STAIR_NODE, MIRELIGHT_GROTTO_NODE, MARROW_WARRENS_NODE, FIRST_WOUND_NODE] },
  { id: BRASS_ASSIZE_REGION_ID, name: 'The Brass Assize', nodeIds: [TOLLGATE_STEPS_NODE, WHISPERING_GALLERY_NODE, OATHLESS_FOUNDRY_NODE, HIGH_BENCH_NODE] },
  { id: EVERTEND_REGION_ID, name: 'The Evertend', nodeIds: [LINDEN_WARDS_NODE, STILLWATER_CISTERNS_NODE, SUTURE_ORCHARD_NODE, LAST_BEDSIDE_NODE] },
]

/** The region a node belongs to, or undefined for an unknown id. */
export function regionOf(nodeId: string): Region | undefined {
  return regions.find((region) => region.nodeIds.includes(nodeId))
}

/** What a hero's record says about the Gate. Personal to the hero. */
export type HeroWorldRecord = {
  defeatedEnemyIds: readonly string[]
}

/** Null when the node is open to this hero. Otherwise what is still needed. */
export function gateBlock(node: WorldNode, record: HeroWorldRecord): string | null {
  if (node.gate === undefined) return null
  const missing = node.gate.defeatedEnemyIds.filter((id) => !record.defeatedEnemyIds.includes(id))
  if (missing.length === 0) return null
  return `Defeat ${missing.map((id) => enemies[id]?.name ?? id).join(' and ')} first.`
}

/** The boss at a node is shown to a hero who has arrived there. Nothing else reveals it. */
export function bossRevealed(node: WorldNode, arrived: boolean): boolean {
  return node.bossRevealedOn === 'arrival' && arrived
}

/**
 * Fights along a route with whether they drop materials. Only the route's last node drops them; fights at
 * earlier nodes (the Road's fixed fights on a longer route) give gold only (GAME_DESIGN §6, Step 13.2).
 */
export function routeOpeningPlan(route: Route): { encounterId: string; drops: boolean }[] {
  const plan: { encounterId: string; drops: boolean }[] = []
  route.nodeIds.forEach((nodeId, index) => {
    const node = nodes[nodeId]
    if (node === undefined) return
    const drops = index === route.nodeIds.length - 1
    for (const encounterId of node.encounterIds) plan.push({ encounterId, drops })
  })
  return plan
}

/** Fights along a route, in order: each node's fixed list. */
export function routeEncounterIds(route: Route): string[] {
  const ids: string[] = []
  for (const nodeId of route.nodeIds) {
    const node = nodes[nodeId]
    if (node !== undefined) ids.push(...node.encounterIds)
  }
  return ids
}
