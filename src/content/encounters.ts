import type { ExpeditionEncounterDef } from '../sim/expedition.ts'
import { enemies } from './enemies.ts'

export type EncounterMember = {
  enemyId: string
  slot: number
  level: number
}

export type EncounterDef = {
  id: string
  name: string
  members: readonly EncounterMember[]
}

/** Two level-3 Fracture Shardlings. The Splintered Road opens with this pair. */
export const shardlingPair: EncounterDef = {
  id: 'shardling-pair',
  name: 'Fracture Shardling Pair',
  members: [
    { enemyId: 'fracture-shardling', slot: 0, level: 3 },
    { enemyId: 'fracture-shardling', slot: 1, level: 3 },
  ],
}

/** Two level-6 Starved Wolves. */
export const wolfPair: EncounterDef = {
  id: 'wolf-pair',
  name: 'Starved Wolf Pair',
  members: [
    { enemyId: 'starved-wolf', slot: 0, level: 6 },
    { enemyId: 'starved-wolf', slot: 1, level: 6 },
  ],
}

/** One level-6 Deserter. */
export const deserterEncounter: EncounterDef = {
  id: 'deserter',
  name: 'Deserter',
  members: [{ enemyId: 'deserter', slot: 0, level: 6 }],
}

/** One level-5 Shardling, one level-5 Wolf, and one level-5 Deserter. */
export const roadMixed: EncounterDef = {
  id: 'road-mixed',
  name: 'Splintered Road Mixed',
  members: [
    { enemyId: 'fracture-shardling', slot: 0, level: 5 },
    { enemyId: 'starved-wolf', slot: 1, level: 5 },
    { enemyId: 'deserter', slot: 2, level: 5 },
  ],
}

/** Splintered Road encounters 0, 1, and 2. These do not roll. */
export const splinteredRoadOpening: readonly EncounterDef[] = [shardlingPair, wolfPair, deserterEncounter]

/**
 * Equal draw from the fourth encounter on.
 * The index is `Math.floor(nextFloat * 4)` in this order.
 */
export const splinteredRoadDraw: readonly EncounterDef[] = [
  shardlingPair,
  wolfPair,
  deserterEncounter,
  roadMixed,
]

/** One level-10 Thornbeast and one level-10 Blight Spider. */
export const groveMixed: EncounterDef = {
  id: 'grove-mixed',
  name: 'Withered Grove Mixed',
  members: [
    { enemyId: 'thornbeast', slot: 0, level: 10 },
    { enemyId: 'blight-spider', slot: 1, level: 10 },
  ],
}

/** One level-12 Hollow Sentry and one level-12 Fallen Arbalist. */
export const bastionMixed: EncounterDef = {
  id: 'bastion-mixed',
  name: 'Fallen Bastion Mixed',
  members: [
    { enemyId: 'hollow-sentry', slot: 0, level: 12 },
    { enemyId: 'fallen-arbalist', slot: 1, level: 12 },
  ],
}

/** One level-12 Thornbeast and two level-10 Blight Spiders. Drawn after the fixed fights (Step 14.1). */
export const groveDeep: EncounterDef = {
  id: 'grove-deep',
  name: 'Withered Grove Deep',
  members: [
    { enemyId: 'thornbeast', slot: 0, level: 12 },
    { enemyId: 'blight-spider', slot: 1, level: 10 },
    { enemyId: 'blight-spider', slot: 2, level: 10 },
  ],
}

/** Two level-12 Hollow Sentries and one level-13 Fallen Arbalist. Drawn after the fixed fights (Step 14.1). */
export const bastionDeep: EncounterDef = {
  id: 'bastion-deep',
  name: 'Fallen Bastion Deep',
  members: [
    { enemyId: 'hollow-sentry', slot: 0, level: 12 },
    { enemyId: 'hollow-sentry', slot: 1, level: 12 },
    { enemyId: 'fallen-arbalist', slot: 2, level: 13 },
  ],
}

/** The Withered Grove elite, level 14. The Fracture Gate needs this defeat. */
export const rootmawEncounter: EncounterDef = {
  id: 'rootmaw-stalker',
  name: 'Rootmaw Stalker',
  members: [{ enemyId: 'rootmaw-stalker', slot: 0, level: 14 }],
}

/** The Fallen Bastion elite, level 16. The Fracture Gate needs this defeat. */
export const echoKnightEncounter: EncounterDef = {
  id: 'echo-knight',
  name: 'Echo Knight',
  members: [{ enemyId: 'echo-knight', slot: 0, level: 16 }],
}

/** The regional boss at Echo rank 0, level 20. */
export const wardenEncounter: EncounterDef = {
  id: 'fractured-warden',
  name: 'The Fractured Warden',
  members: [{ enemyId: 'fractured-warden', slot: 0, level: 20 }],
}

/** Three level-17 Mire Leeches. */
export const leechSwarm: EncounterDef = {
  id: 'leech-swarm',
  name: 'Mire Leech Swarm',
  members: [
    { enemyId: 'mire-leech', slot: 0, level: 17 },
    { enemyId: 'mire-leech', slot: 1, level: 17 },
    { enemyId: 'mire-leech', slot: 2, level: 17 },
  ],
}

/** One level-18 Causeway Raider. */
export const raiderEncounter: EncounterDef = {
  id: 'raider',
  name: 'Causeway Raider',
  members: [{ enemyId: 'causeway-raider', slot: 0, level: 18 }],
}

/** One level-18 Drowned Bulwark and one level-18 Fracture Wisp. */
export const causewayMixed: EncounterDef = {
  id: 'causeway-mixed',
  name: 'Drowned Causeway Mixed',
  members: [
    { enemyId: 'drowned-bulwark', slot: 0, level: 18 },
    { enemyId: 'fracture-wisp', slot: 1, level: 18 },
  ],
}

/** Level-20 Drowned Bulwark, Causeway Raider, and Oathbound Echo. */
export const causewayDeep: EncounterDef = {
  id: 'causeway-deep',
  name: 'Drowned Causeway Deep',
  members: [
    { enemyId: 'drowned-bulwark', slot: 0, level: 20 },
    { enemyId: 'causeway-raider', slot: 1, level: 20 },
    { enemyId: 'oathbound-echo', slot: 2, level: 20 },
  ],
}

/** The Drowned Causeway elite, level 22. */
export const colossusEncounter: EncounterDef = {
  id: 'tidebound-colossus',
  name: 'Tidebound Colossus',
  members: [{ enemyId: 'tidebound-colossus', slot: 0, level: 22 }],
}

/** Two level-22 Rift Shades. */
export const shadePair: EncounterDef = {
  id: 'shade-pair',
  name: 'Rift Shade Pair',
  members: [
    { enemyId: 'rift-shade', slot: 0, level: 22 },
    { enemyId: 'rift-shade', slot: 1, level: 22 },
  ],
}

/** One level-23 Riftborn Brute. */
export const bruteEncounter: EncounterDef = {
  id: 'brute',
  name: 'Riftborn Brute',
  members: [{ enemyId: 'riftborn-brute', slot: 0, level: 23 }],
}

/** Level-23 Riftborn Brute and Hollow Channeler. */
export const hollowsMixed: EncounterDef = {
  id: 'hollows-mixed',
  name: 'Rift Hollows Mixed',
  members: [
    { enemyId: 'riftborn-brute', slot: 0, level: 23 },
    { enemyId: 'hollow-channeler', slot: 1, level: 23 },
  ],
}

/** Level-25 Rift Shade, Riftborn Brute and Hollow Channeler. */
export const hollowsDeep: EncounterDef = {
  id: 'hollows-deep',
  name: 'Rift Hollows Deep',
  members: [
    { enemyId: 'rift-shade', slot: 0, level: 25 },
    { enemyId: 'riftborn-brute', slot: 1, level: 25 },
    { enemyId: 'hollow-channeler', slot: 2, level: 25 },
  ],
}

/** The Rift Hollows elite, level 26. */
export const reaverEncounter: EncounterDef = {
  id: 'hollowmaw-reaver',
  name: 'Hollowmaw Reaver',
  members: [{ enemyId: 'hollowmaw-reaver', slot: 0, level: 26 }],
}

/** Three level-28 Cinder Imps. */
export const impSwarm: EncounterDef = {
  id: 'imp-swarm',
  name: 'Cinder Imp Swarm',
  members: [
    { enemyId: 'cinder-imp', slot: 0, level: 28 },
    { enemyId: 'cinder-imp', slot: 1, level: 28 },
    { enemyId: 'cinder-imp', slot: 2, level: 28 },
  ],
}

/** One level-29 Slag Golem. */
export const golemEncounter: EncounterDef = {
  id: 'golem',
  name: 'Slag Golem',
  members: [{ enemyId: 'slag-golem', slot: 0, level: 29 }],
}

/** Level-29 Slag Golem and Pyre Acolyte. */
export const cinderMixed: EncounterDef = {
  id: 'cinder-mixed',
  name: 'Cinder Scar Mixed',
  members: [
    { enemyId: 'slag-golem', slot: 0, level: 29 },
    { enemyId: 'pyre-acolyte', slot: 1, level: 29 },
  ],
}

/** Level-31 Cinder Imp, Slag Golem and Pyre Acolyte. */
export const cinderDeep: EncounterDef = {
  id: 'cinder-deep',
  name: 'Cinder Scar Deep',
  members: [
    { enemyId: 'cinder-imp', slot: 0, level: 31 },
    { enemyId: 'slag-golem', slot: 1, level: 31 },
    { enemyId: 'pyre-acolyte', slot: 2, level: 31 },
  ],
}

/** The Cinder Scar elite, level 32. */
export const tyrantEncounter: EncounterDef = {
  id: 'emberwrought-tyrant',
  name: 'Emberwrought Tyrant',
  members: [{ enemyId: 'emberwrought-tyrant', slot: 0, level: 32 }],
}

/** Two level-34 Barbed Stalkers. */
export const stalkerPair: EncounterDef = {
  id: 'stalker-pair',
  name: 'Barbed Stalker Pair',
  members: [
    { enemyId: 'barbed-stalker', slot: 0, level: 34 },
    { enemyId: 'barbed-stalker', slot: 1, level: 34 },
  ],
}

/** One level-35 Venomhide Crawler. */
export const crawlerEncounter: EncounterDef = {
  id: 'crawler',
  name: 'Venomhide Crawler',
  members: [{ enemyId: 'venomhide-crawler', slot: 0, level: 35 }],
}

/** Level-35 Venomhide Crawler and Thornwitch. */
export const barrensMixed: EncounterDef = {
  id: 'barrens-mixed',
  name: 'Bloodthorn Barrens Mixed',
  members: [
    { enemyId: 'venomhide-crawler', slot: 0, level: 35 },
    { enemyId: 'thornwitch', slot: 1, level: 35 },
  ],
}

/** Level-37 Barbed Stalker, Venomhide Crawler and Thornwitch. */
export const barrensDeep: EncounterDef = {
  id: 'barrens-deep',
  name: 'Bloodthorn Barrens Deep',
  members: [
    { enemyId: 'barbed-stalker', slot: 0, level: 37 },
    { enemyId: 'venomhide-crawler', slot: 1, level: 37 },
    { enemyId: 'thornwitch', slot: 2, level: 37 },
  ],
}

/** The Bloodthorn Barrens elite, level 38. */
export const matriarchEncounter: EncounterDef = {
  id: 'briar-matriarch',
  name: 'Briar Matriarch',
  members: [{ enemyId: 'briar-matriarch', slot: 0, level: 38 }],
}

/** The Frontier capstone boss, level 40. */
export const sovereignEncounter: EncounterDef = {
  id: 'sundered-sovereign',
  name: 'Sundered Sovereign',
  members: [{ enemyId: 'sundered-sovereign', slot: 0, level: 40 }],
}

/** Two level-40 Rime Hounds. */
export const houndPair: EncounterDef = {
  id: 'hound-pair',
  name: 'Rime Hound Pair',
  members: [
    { enemyId: 'rime-hound', slot: 0, level: 40 },
    { enemyId: 'rime-hound', slot: 1, level: 40 },
  ],
}

/** One level-41 Frostbound Sentinel. */
export const sentinelEncounter: EncounterDef = {
  id: 'sentinel',
  name: 'Frostbound Sentinel',
  members: [{ enemyId: 'frostbound-sentinel', slot: 0, level: 41 }],
}

/** Level-42 Frostbound Sentinel and Rimecaller. */
export const passMixed: EncounterDef = {
  id: 'pass-mixed',
  name: 'Frostfall Pass Mixed',
  members: [
    { enemyId: 'frostbound-sentinel', slot: 0, level: 42 },
    { enemyId: 'rimecaller', slot: 1, level: 42 },
  ],
}

/** Level-43 Rime Hound, Frostbound Sentinel and Rimecaller. */
export const passDeep: EncounterDef = {
  id: 'pass-deep',
  name: 'Frostfall Pass Deep',
  members: [
    { enemyId: 'rime-hound', slot: 0, level: 43 },
    { enemyId: 'frostbound-sentinel', slot: 1, level: 43 },
    { enemyId: 'rimecaller', slot: 2, level: 43 },
  ],
}

/** The Frostfall Pass elite, level 43. */
export const alphaEncounter: EncounterDef = {
  id: 'rimefang-alpha',
  name: 'Rimefang Alpha',
  members: [{ enemyId: 'rimefang-alpha', slot: 0, level: 43 }],
}

/** Four level-43 Shiverglass Wisps. */
export const wispSwarm: EncounterDef = {
  id: 'wisp-swarm',
  name: 'Shiverglass Wisp Swarm',
  members: [
    { enemyId: 'shiverglass-wisp', slot: 0, level: 43 },
    { enemyId: 'shiverglass-wisp', slot: 1, level: 43 },
    { enemyId: 'shiverglass-wisp', slot: 2, level: 43 },
    { enemyId: 'shiverglass-wisp', slot: 3, level: 43 },
  ],
}

/** Level-45 Mirror Shade and Rimecaller. */
export const mereMixed: EncounterDef = {
  id: 'mere-mixed',
  name: 'Shiverglass Mere Mixed',
  members: [
    { enemyId: 'mirror-shade', slot: 0, level: 45 },
    { enemyId: 'rimecaller', slot: 1, level: 45 },
  ],
}

/** Two level-46 Shiverglass Wisps, a Mirror Shade and a Rimecaller. */
export const mereDeep: EncounterDef = {
  id: 'mere-deep',
  name: 'Shiverglass Mere Deep',
  members: [
    { enemyId: 'shiverglass-wisp', slot: 0, level: 46 },
    { enemyId: 'shiverglass-wisp', slot: 1, level: 46 },
    { enemyId: 'mirror-shade', slot: 2, level: 46 },
    { enemyId: 'rimecaller', slot: 3, level: 46 },
  ],
}

/** The Shiverglass Mere elite, level 46. */
export const hierophantEncounter: EncounterDef = {
  id: 'glass-hierophant',
  name: 'Glass Hierophant',
  members: [{ enemyId: 'glass-hierophant', slot: 0, level: 46 }],
}

/** A lone level-44 Barrow Wight. */
export const wightEncounter: EncounterDef = {
  id: 'wight',
  name: 'Barrow Wight',
  members: [{ enemyId: 'barrow-wight', slot: 0, level: 44 }],
}

/** Level-46 Barrow Wight and Cairn Archer. */
export const barrowMixed: EncounterDef = {
  id: 'barrow-mixed',
  name: 'Hailstone Barrow Mixed',
  members: [
    { enemyId: 'barrow-wight', slot: 0, level: 46 },
    { enemyId: 'cairn-archer', slot: 1, level: 46 },
  ],
}

/** Two level-47 Barrow Wights and a Cairn Archer. */
export const barrowDeep: EncounterDef = {
  id: 'barrow-deep',
  name: 'Hailstone Barrow Deep',
  members: [
    { enemyId: 'barrow-wight', slot: 0, level: 47 },
    { enemyId: 'barrow-wight', slot: 1, level: 47 },
    { enemyId: 'cairn-archer', slot: 2, level: 47 },
  ],
}

/** The Hailstone Barrow elite, level 47. */
export const thaneEncounter: EncounterDef = {
  id: 'cairn-thane',
  name: 'Cairn Thane',
  members: [{ enemyId: 'cairn-thane', slot: 0, level: 47 }],
}

/** The Pale Reach capstone boss, level 50. */
export const regentEncounter: EncounterDef = {
  id: 'pale-regent',
  name: 'Pale Regent',
  members: [{ enemyId: 'pale-regent', slot: 0, level: 50 }],
}

/** Two level-50 Gloom Crawlers. */
export const crawlerPair: EncounterDef = {
  id: 'crawler-pair',
  name: 'Gloom Crawler Pair',
  members: [
    { enemyId: 'gloom-crawler', slot: 0, level: 50 },
    { enemyId: 'gloom-crawler', slot: 1, level: 50 },
  ],
}

/** One level-51 Deepstone Sentry. */
export const sentryEncounter: EncounterDef = {
  id: 'sentry',
  name: 'Deepstone Sentry',
  members: [
    { enemyId: 'deepstone-sentry', slot: 0, level: 51 },
  ],
}

/** Level-52 Deepstone Sentry and Spore Tender. */
export const stairMixed: EncounterDef = {
  id: 'stair-mixed',
  name: 'Sunless Stair Mixed',
  members: [
    { enemyId: 'deepstone-sentry', slot: 0, level: 52 },
    { enemyId: 'spore-tender', slot: 1, level: 52 },
  ],
}

/** Level-53 Gloom Crawler, Deepstone Sentry and Spore Tender. */
export const stairDeep: EncounterDef = {
  id: 'stair-deep',
  name: 'Sunless Stair Deep',
  members: [
    { enemyId: 'gloom-crawler', slot: 0, level: 53 },
    { enemyId: 'deepstone-sentry', slot: 1, level: 53 },
    { enemyId: 'spore-tender', slot: 2, level: 53 },
  ],
}

/** The Sunless Stair elite, level 53. */
export const broodmotherEncounter: EncounterDef = {
  id: 'blightmaw-broodmother',
  name: 'Blightmaw Broodmother',
  members: [
    { enemyId: 'blightmaw-broodmother', slot: 0, level: 53 },
  ],
}

/** Four level-53 Glowcap Wisps. */
export const glowcapSwarm: EncounterDef = {
  id: 'glowcap-swarm',
  name: 'Glowcap Wisp Swarm',
  members: [
    { enemyId: 'glowcap-wisp', slot: 0, level: 53 },
    { enemyId: 'glowcap-wisp', slot: 1, level: 53 },
    { enemyId: 'glowcap-wisp', slot: 2, level: 53 },
    { enemyId: 'glowcap-wisp', slot: 3, level: 53 },
  ],
}

/** Level-55 Lantern Shade and Spore Tender. */
export const grottoMixed: EncounterDef = {
  id: 'grotto-mixed',
  name: 'Mirelight Grotto Mixed',
  members: [
    { enemyId: 'lantern-shade', slot: 0, level: 55 },
    { enemyId: 'spore-tender', slot: 1, level: 55 },
  ],
}

/** Two level-56 Glowcap Wisps, a Lantern Shade and a Spore Tender. */
export const grottoDeep: EncounterDef = {
  id: 'grotto-deep',
  name: 'Mirelight Grotto Deep',
  members: [
    { enemyId: 'glowcap-wisp', slot: 0, level: 56 },
    { enemyId: 'glowcap-wisp', slot: 1, level: 56 },
    { enemyId: 'lantern-shade', slot: 2, level: 56 },
    { enemyId: 'spore-tender', slot: 3, level: 56 },
  ],
}

/** The Mirelight Grotto elite, level 56. */
export const oracleEncounter: EncounterDef = {
  id: 'lantern-oracle',
  name: 'Lantern Oracle',
  members: [{ enemyId: 'lantern-oracle', slot: 0, level: 56 }],
}

/** One level-54 Ossuary Ghoul. */
export const ghoulEncounter: EncounterDef = {
  id: 'ghoul',
  name: 'Ossuary Ghoul',
  members: [
    { enemyId: 'ossuary-ghoul', slot: 0, level: 54 },
  ],
}

/** Level-56 Ossuary Ghoul and Marrow Slinger. */
export const warrensMixed: EncounterDef = {
  id: 'warrens-mixed',
  name: 'Marrow Warrens Mixed',
  members: [
    { enemyId: 'ossuary-ghoul', slot: 0, level: 56 },
    { enemyId: 'marrow-slinger', slot: 1, level: 56 },
  ],
}

/** Two level-57 Ossuary Ghouls and a Marrow Slinger. */
export const warrensDeep: EncounterDef = {
  id: 'warrens-deep',
  name: 'Marrow Warrens Deep',
  members: [
    { enemyId: 'ossuary-ghoul', slot: 0, level: 57 },
    { enemyId: 'ossuary-ghoul', slot: 1, level: 57 },
    { enemyId: 'marrow-slinger', slot: 2, level: 57 },
  ],
}

/** The Marrow Warrens elite, level 57. */
export const warlordEncounter: EncounterDef = {
  id: 'ossuary-warlord',
  name: 'Ossuary Warlord',
  members: [
    { enemyId: 'ossuary-warlord', slot: 0, level: 57 },
  ],
}

/** The Gloamdeep capstone boss, level 60. */
export const queenEncounter: EncounterDef = {
  id: 'lightless-queen',
  name: 'Lightless Queen',
  members: [{ enemyId: 'lightless-queen', slot: 0, level: 60 }],
}

/** Two level-60 Toll Hounds. */
export const houndTollPair: EncounterDef = {
  id: 'hound-toll-pair',
  name: 'Toll Hound Pair',
  members: [
    { enemyId: 'toll-hound', slot: 0, level: 60 },
    { enemyId: 'toll-hound', slot: 1, level: 60 },
  ],
}

/** One level-61 Stone Juror. */
export const jurorEncounter: EncounterDef = {
  id: 'juror',
  name: 'Stone Juror',
  members: [
    { enemyId: 'stone-juror', slot: 0, level: 61 },
  ],
}

/** Level-62 Stone Juror and Writ Keeper. */
export const stepsMixed: EncounterDef = {
  id: 'steps-mixed',
  name: 'Tollgate Steps Mixed',
  members: [
    { enemyId: 'stone-juror', slot: 0, level: 62 },
    { enemyId: 'writ-keeper', slot: 1, level: 62 },
  ],
}

/** Level-63 Toll Hound, Stone Juror and Writ Keeper. */
export const stepsDeep: EncounterDef = {
  id: 'steps-deep',
  name: 'Tollgate Steps Deep',
  members: [
    { enemyId: 'toll-hound', slot: 0, level: 63 },
    { enemyId: 'stone-juror', slot: 1, level: 63 },
    { enemyId: 'writ-keeper', slot: 2, level: 63 },
  ],
}

/** The Tollgate Steps elite, level 63. */
export const bailiffEncounter: EncounterDef = {
  id: 'brazen-bailiff',
  name: 'Brazen Bailiff',
  members: [
    { enemyId: 'brazen-bailiff', slot: 0, level: 63 },
  ],
}

/** Four level-63 Murmur Moths. */
export const mothSwarm: EncounterDef = {
  id: 'moth-swarm',
  name: 'Murmur Moth Swarm',
  members: [
    { enemyId: 'murmur-moth', slot: 0, level: 63 },
    { enemyId: 'murmur-moth', slot: 1, level: 63 },
    { enemyId: 'murmur-moth', slot: 2, level: 63 },
    { enemyId: 'murmur-moth', slot: 3, level: 63 },
  ],
}

/** Level-65 Hushed Clerk and Writ Keeper. */
export const galleryMixed: EncounterDef = {
  id: 'gallery-mixed',
  name: 'Whispering Gallery Mixed',
  members: [
    { enemyId: 'hushed-clerk', slot: 0, level: 65 },
    { enemyId: 'writ-keeper', slot: 1, level: 65 },
  ],
}

/** Two level-66 Murmur Moths, a Hushed Clerk and a Writ Keeper. */
export const galleryDeep: EncounterDef = {
  id: 'gallery-deep',
  name: 'Whispering Gallery Deep',
  members: [
    { enemyId: 'murmur-moth', slot: 0, level: 66 },
    { enemyId: 'murmur-moth', slot: 1, level: 66 },
    { enemyId: 'hushed-clerk', slot: 2, level: 66 },
    { enemyId: 'writ-keeper', slot: 3, level: 66 },
  ],
}

/** The Whispering Gallery elite, level 66. */
export const advocateEncounter: EncounterDef = {
  id: 'quiet-advocate',
  name: 'Quiet Advocate',
  members: [
    { enemyId: 'quiet-advocate', slot: 0, level: 66 },
  ],
}

/** A level-64 Chained Convict. */
export const convictEncounter: EncounterDef = {
  id: 'convict',
  name: 'Chained Convict',
  members: [
    { enemyId: 'chained-convict', slot: 0, level: 64 },
  ],
}

/** Level-66 Chained Convict and Nailcaster. */
export const foundryMixed: EncounterDef = {
  id: 'foundry-mixed',
  name: 'Oathless Foundry Mixed',
  members: [
    { enemyId: 'chained-convict', slot: 0, level: 66 },
    { enemyId: 'nailcaster', slot: 1, level: 66 },
  ],
}

/** Two level-67 Chained Convicts and a Nailcaster. */
export const foundryDeep: EncounterDef = {
  id: 'foundry-deep',
  name: 'Oathless Foundry Deep',
  members: [
    { enemyId: 'chained-convict', slot: 0, level: 67 },
    { enemyId: 'chained-convict', slot: 1, level: 67 },
    { enemyId: 'nailcaster', slot: 2, level: 67 },
  ],
}

/** The Oathless Foundry elite, level 67. */
export const headsmanEncounter: EncounterDef = {
  id: 'foundry-headsman',
  name: 'Foundry Headsman',
  members: [
    { enemyId: 'foundry-headsman', slot: 0, level: 67 },
  ],
}

/** The Brass Assize boss, level 70. */
export const arbiterEncounter: EncounterDef = {
  id: 'last-arbiter',
  name: 'Last Arbiter',
  members: [{ enemyId: 'last-arbiter', slot: 0, level: 70 }],
}

/** One level-70 Night Orderly. */
export const orderlyEncounter: EncounterDef = {
  id: 'orderly',
  name: 'Night Orderly',
  members: [{ enemyId: 'night-orderly', slot: 0, level: 70 }],
}

/** Two level-71 Linden Patients. */
export const patientPair: EncounterDef = {
  id: 'patient-pair',
  name: 'Linden Patient Pair',
  members: [
    { enemyId: 'linden-patient', slot: 0, level: 71 },
    { enemyId: 'linden-patient', slot: 1, level: 71 },
  ],
}

/** A level-72 Linden Patient with a Ward Sister behind it. */
export const wardsMixed: EncounterDef = {
  id: 'wards-mixed',
  name: 'Linden Wards Mixed',
  members: [
    { enemyId: 'linden-patient', slot: 0, level: 72 },
    { enemyId: 'ward-sister', slot: 1, level: 72 },
  ],
}

/** Level-73 Night Orderly and Linden Patient with a Ward Sister behind them. */
export const wardsDeep: EncounterDef = {
  id: 'wards-deep',
  name: 'Linden Wards Deep',
  members: [
    { enemyId: 'night-orderly', slot: 0, level: 73 },
    { enemyId: 'linden-patient', slot: 1, level: 73 },
    { enemyId: 'ward-sister', slot: 2, level: 73 },
  ],
}

/** The Linden Wards elite, level 73. */
export const porterEncounter: EncounterDef = {
  id: 'lampless-porter',
  name: 'Lampless Porter',
  members: [{ enemyId: 'lampless-porter', slot: 0, level: 73 }],
}

/** One level-73 Cistern Sleeper. */
export const sleeperEncounter: EncounterDef = {
  id: 'sleeper',
  name: 'Cistern Sleeper',
  members: [{ enemyId: 'cistern-sleeper', slot: 0, level: 73 }],
}

/** Two level-74 Cistern Sleepers. */
export const sleeperPair: EncounterDef = {
  id: 'sleeper-pair',
  name: 'Cistern Sleeper Pair',
  members: [
    { enemyId: 'cistern-sleeper', slot: 0, level: 74 },
    { enemyId: 'cistern-sleeper', slot: 1, level: 74 },
  ],
}

/** A level-75 Cistern Sleeper with a Font Cupbearer behind it. */
export const cisternMixed: EncounterDef = {
  id: 'cistern-mixed',
  name: 'Cisterns Mixed',
  members: [
    { enemyId: 'cistern-sleeper', slot: 0, level: 75 },
    { enemyId: 'font-cupbearer', slot: 1, level: 75 },
  ],
}

/** Two level-76 Cistern Sleepers with a Font Cupbearer behind them. */
export const cisternDeep: EncounterDef = {
  id: 'cistern-deep',
  name: 'Cisterns Deep',
  members: [
    { enemyId: 'cistern-sleeper', slot: 0, level: 76 },
    { enemyId: 'cistern-sleeper', slot: 1, level: 76 },
    { enemyId: 'font-cupbearer', slot: 2, level: 76 },
  ],
}

/** The Stillwater Cisterns elite, level 76. */
export const almonerEncounter: EncounterDef = {
  id: 'cistern-almoner',
  name: 'Cistern Almoner',
  members: [{ enemyId: 'cistern-almoner', slot: 0, level: 76 }],
}

/** One level-74 Orchard Pruner. */
export const prunerEncounter: EncounterDef = {
  id: 'pruner',
  name: 'Orchard Pruner',
  members: [{ enemyId: 'orchard-pruner', slot: 0, level: 74 }],
}

/** Two level-75 Orchard Pruners. */
export const prunerPair: EncounterDef = {
  id: 'pruner-pair',
  name: 'Orchard Pruner Pair',
  members: [
    { enemyId: 'orchard-pruner', slot: 0, level: 75 },
    { enemyId: 'orchard-pruner', slot: 1, level: 75 },
  ],
}

/** A level-76 Orchard Pruner with a Graft Tender behind it. */
export const orchardMixed: EncounterDef = {
  id: 'orchard-mixed',
  name: 'Orchard Mixed',
  members: [
    { enemyId: 'orchard-pruner', slot: 0, level: 76 },
    { enemyId: 'graft-tender', slot: 1, level: 76 },
  ],
}

/** Two level-77 Orchard Pruners with a Graft Tender behind them. */
export const orchardDeep: EncounterDef = {
  id: 'orchard-deep',
  name: 'Orchard Deep',
  members: [
    { enemyId: 'orchard-pruner', slot: 0, level: 77 },
    { enemyId: 'orchard-pruner', slot: 1, level: 77 },
    { enemyId: 'graft-tender', slot: 2, level: 77 },
  ],
}

/** The Suture Orchard elite, level 77. */
export const surgeonEncounter: EncounterDef = {
  id: 'graft-surgeon',
  name: 'Graft Surgeon',
  members: [{ enemyId: 'graft-surgeon', slot: 0, level: 77 }],
}

/** The Last Bedside boss, level 79. */
export const matronEncounter: EncounterDef = {
  id: 'matron-everwake',
  name: 'Matron Everwake',
  members: [{ enemyId: 'matron-everwake', slot: 0, level: 79 }],
}

export const encounters: { [id: string]: EncounterDef } = {
  [shardlingPair.id]: shardlingPair,
  [wolfPair.id]: wolfPair,
  [deserterEncounter.id]: deserterEncounter,
  [roadMixed.id]: roadMixed,
  [groveMixed.id]: groveMixed,
  [bastionMixed.id]: bastionMixed,
  [groveDeep.id]: groveDeep,
  [bastionDeep.id]: bastionDeep,
  [rootmawEncounter.id]: rootmawEncounter,
  [echoKnightEncounter.id]: echoKnightEncounter,
  [wardenEncounter.id]: wardenEncounter,
  [leechSwarm.id]: leechSwarm,
  [raiderEncounter.id]: raiderEncounter,
  [causewayMixed.id]: causewayMixed,
  [causewayDeep.id]: causewayDeep,
  [colossusEncounter.id]: colossusEncounter,
  [shadePair.id]: shadePair,
  [bruteEncounter.id]: bruteEncounter,
  [hollowsMixed.id]: hollowsMixed,
  [hollowsDeep.id]: hollowsDeep,
  [reaverEncounter.id]: reaverEncounter,
  [impSwarm.id]: impSwarm,
  [golemEncounter.id]: golemEncounter,
  [cinderMixed.id]: cinderMixed,
  [cinderDeep.id]: cinderDeep,
  [tyrantEncounter.id]: tyrantEncounter,
  [stalkerPair.id]: stalkerPair,
  [crawlerEncounter.id]: crawlerEncounter,
  [barrensMixed.id]: barrensMixed,
  [barrensDeep.id]: barrensDeep,
  [matriarchEncounter.id]: matriarchEncounter,
  [sovereignEncounter.id]: sovereignEncounter,
  [houndPair.id]: houndPair,
  [sentinelEncounter.id]: sentinelEncounter,
  [passMixed.id]: passMixed,
  [passDeep.id]: passDeep,
  [alphaEncounter.id]: alphaEncounter,
  [wispSwarm.id]: wispSwarm,
  [mereMixed.id]: mereMixed,
  [mereDeep.id]: mereDeep,
  [hierophantEncounter.id]: hierophantEncounter,
  [wightEncounter.id]: wightEncounter,
  [barrowMixed.id]: barrowMixed,
  [barrowDeep.id]: barrowDeep,
  [thaneEncounter.id]: thaneEncounter,
  [regentEncounter.id]: regentEncounter,
  [crawlerPair.id]: crawlerPair,
  [sentryEncounter.id]: sentryEncounter,
  [stairMixed.id]: stairMixed,
  [stairDeep.id]: stairDeep,
  [broodmotherEncounter.id]: broodmotherEncounter,
  [glowcapSwarm.id]: glowcapSwarm,
  [grottoMixed.id]: grottoMixed,
  [grottoDeep.id]: grottoDeep,
  [oracleEncounter.id]: oracleEncounter,
  [ghoulEncounter.id]: ghoulEncounter,
  [warrensMixed.id]: warrensMixed,
  [warrensDeep.id]: warrensDeep,
  [warlordEncounter.id]: warlordEncounter,
  [queenEncounter.id]: queenEncounter,
  [houndTollPair.id]: houndTollPair,
  [jurorEncounter.id]: jurorEncounter,
  [stepsMixed.id]: stepsMixed,
  [stepsDeep.id]: stepsDeep,
  [bailiffEncounter.id]: bailiffEncounter,
  [mothSwarm.id]: mothSwarm,
  [galleryMixed.id]: galleryMixed,
  [galleryDeep.id]: galleryDeep,
  [advocateEncounter.id]: advocateEncounter,
  [convictEncounter.id]: convictEncounter,
  [foundryMixed.id]: foundryMixed,
  [foundryDeep.id]: foundryDeep,
  [headsmanEncounter.id]: headsmanEncounter,
  [orderlyEncounter.id]: orderlyEncounter,
  [patientPair.id]: patientPair,
  [wardsMixed.id]: wardsMixed,
  [wardsDeep.id]: wardsDeep,
  [porterEncounter.id]: porterEncounter,
  [sleeperEncounter.id]: sleeperEncounter,
  [sleeperPair.id]: sleeperPair,
  [cisternMixed.id]: cisternMixed,
  [cisternDeep.id]: cisternDeep,
  [almonerEncounter.id]: almonerEncounter,
  [prunerEncounter.id]: prunerEncounter,
  [prunerPair.id]: prunerPair,
  [orchardMixed.id]: orchardMixed,
  [orchardDeep.id]: orchardDeep,
  [surgeonEncounter.id]: surgeonEncounter,
  [matronEncounter.id]: matronEncounter,
  [arbiterEncounter.id]: arbiterEncounter,
}

/** An encounter as an expedition fight list entry, with each enemy's drops copied from its definition. Gold is level × 2, or × 3 for an elite or the boss (G1). */
export function toExpeditionEncounter(
  encounter: EncounterDef,
  options: { drops: boolean } = { drops: true },
): ExpeditionEncounterDef {
  return {
    id: encounter.id,
    enemies: encounter.members.map((member) => {
      const def = enemies[member.enemyId]
      if (def === undefined) throw new Error(`unknown enemy '${member.enemyId}'`)
      const gold = member.level * (def.elite === true || def.boss === true ? 3 : 2)
      const enemy = { defId: member.enemyId, slot: member.slot, level: member.level, gold }
      const drop = def.drop
      if (drop === undefined || !options.drops) return enemy
      return { ...enemy, materialId: drop.materialId, baseQuantity: drop.baseQuantity }
    }),
  }
}
