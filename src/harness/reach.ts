import { gameDefs } from '../content/scenarios.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { MAX_PRIORITY_ROWS } from '../sim/automation.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, PriorityRow } from '../sim/types.ts'

import { BARRENS_PREPARED_MODIFIERS, BARRENS_TIERS } from './barrens.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { blindSetup } from './telegraph.ts'
import { wardenSetup, type WardenTier } from './warden.ts'
import { matrixCell } from './shard.ts'

/**
 * Realistic heroes in the Pale Reach (Steps 15.3-15.6, GAME_DESIGN "Second region: The Pale Reach"). Tiers have 12 nodes and no
 * keystone. Arrived wears the capstone prepared set (Nimble on hands and feet), Prepared and Over-levelled swap in Emberward
 * (a magical status resistance, the answer to Chill) and carry a Warming Tonic. Measurements only.
 */
const REACH_ARRIVED_MODIFIERS: WardenTier['modifiers'] = { ...BARRENS_PREPARED_MODIFIERS, hands: 'nimble', feet: 'nimble' }

export const REACH_PREPARED_MODIFIERS: WardenTier['modifiers'] = { ...BARRENS_PREPARED_MODIFIERS, hands: 'emberward', feet: 'emberward' }

const PREPARED_SUPPLIES = ['healing-draught', 'healing-draught', 'warming-tonic', 'ward-charm'] as const

const barrensArrived = (): WardenTier => BARRENS_TIERS.find((tier) => tier.id === 'arrived')!

export function reachTier(id: string, label: string, level: number, quality: number, modifiers: WardenTier['modifiers'], supplies: readonly string[]): WardenTier {
  return { id, label, level, nodes: 12, quality, burnRow: false, antidoteRow: true, modifiers, supplies, classModifiers: barrensArrived().classModifiers }
}

export const REACH_TIERS: readonly WardenTier[] = [
  reachTier('arrived', 'Just arrived', 40, 1.24, REACH_ARRIVED_MODIFIERS, ['healing-draught', 'healing-draught', 'healing-draught']),
  reachTier('prepared', 'Well prepared', 42, 1.26, REACH_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
  reachTier('over', 'Over-levelled', 46, 1.28, REACH_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
]

/** The prepared tier with Nimble back on hands and feet in place of Emberward (the warding check). */
export function nowardVariant(tier: WardenTier): WardenTier {
  return {
    ...tier,
    id: `${tier.id}-noward`,
    label: `${tier.label}, no Emberward`,
    modifiers: { ...tier.modifiers, hands: 'nimble', feet: 'nimble' },
  }
}

/** The prepared tier with the Warming Tonic swapped for a Healing Draught (recorded only). */
export function notonicVariant(tier: WardenTier): WardenTier {
  return {
    ...tier,
    id: `${tier.id}-notonic`,
    label: `${tier.label}, no Warming Tonic`,
    supplies: tier.supplies.map((id) => (id === 'warming-tonic' ? 'healing-draught' : id)),
  }
}

const preparedTier = (): WardenTier => REACH_TIERS.find((tier) => tier.id === 'prepared')!

/** Measured beside the tiers, never instead of them. */
export const REACH_VARIANTS: readonly WardenTier[] = [nowardVariant(preparedTier()), notonicVariant(preparedTier())]

export const REACH_TIER_IDS: readonly string[] = [...REACH_TIERS, ...REACH_VARIANTS].map((tier) => tier.id)

export type ReachFight = {
  id: string
  enemies: CombatSetup['enemies']
  /** Fights with a telegraph or interruptible wind-up also run without the hero's telegraph rows. */
  blind: boolean
  /** The Assassin gets a Smoke Step row that answers a telegraph late (the Rimefang Alpha's sidestep-able Rend, Step 15.8). */
  assassinSmokeRow?: true
  /** The node's tier levels, where they differ from the Pass's (the Shiverglass Mere, Step 15.4; the Hailstone Barrow, Step 15.5). */
  levels?: { readonly [tierId: string]: number }
}

/** Mere hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const MERE_LEVELS: { readonly [tierId: string]: number } = { arrived: 43, prepared: 45, over: 49 }

/** Barrow hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const BARROW_LEVELS: { readonly [tierId: string]: number } = { arrived: 44, prepared: 46, over: 50 }

/** Throne hero levels: Arrived is the node minimum, Prepared the boss level, Over-levelled the boss level plus 3. */
export const THRONE_LEVELS: { readonly [tierId: string]: number } = { arrived: 49, prepared: 50, over: 53 }

/** The tier a fight is measured at: the fight's own level for the base tier (a variant follows its base), else the tier as it is. */
export function tierFor(tier: WardenTier, fight: ReachFight): WardenTier {
  const level = fight.levels?.[tier.id.split('-')[0]!]
  return level === undefined ? tier : { ...tier, level }
}

export const REACH_FIGHTS: readonly ReachFight[] = [
  { id: 'hound', enemies: [{ defId: 'rime-hound', slot: 0, level: 42 }], blind: false },
  {
    id: 'hound-pair',
    enemies: [
      { defId: 'rime-hound', slot: 0, level: 40 },
      { defId: 'rime-hound', slot: 1, level: 40 },
    ],
    blind: false,
  },
  { id: 'sentinel', enemies: [{ defId: 'frostbound-sentinel', slot: 0, level: 41 }], blind: true },
  { id: 'rimecaller', enemies: [{ defId: 'rimecaller', slot: 0, level: 42 }], blind: false },
  {
    id: 'pass-mixed',
    enemies: [
      { defId: 'frostbound-sentinel', slot: 0, level: 42 },
      { defId: 'rimecaller', slot: 1, level: 42 },
    ],
    blind: false,
  },
  {
    id: 'pass-deep',
    enemies: [
      { defId: 'rime-hound', slot: 0, level: 43 },
      { defId: 'frostbound-sentinel', slot: 1, level: 43 },
      { defId: 'rimecaller', slot: 2, level: 43 },
    ],
    blind: false,
  },
  { id: 'rimefang-alpha', enemies: [{ defId: 'rimefang-alpha', slot: 0, level: 43 }], blind: true, assassinSmokeRow: true },
  {
    id: 'wisp-swarm',
    enemies: [0, 1, 2, 3].map((slot) => ({ defId: 'shiverglass-wisp', slot, level: 43 })),
    blind: false,
    levels: MERE_LEVELS,
  },
  { id: 'mirror-shade', enemies: [{ defId: 'mirror-shade', slot: 0, level: 44 }], blind: true, levels: MERE_LEVELS },
  {
    id: 'mere-mixed',
    enemies: [
      { defId: 'mirror-shade', slot: 0, level: 45 },
      { defId: 'rimecaller', slot: 1, level: 45 },
    ],
    blind: false,
    levels: MERE_LEVELS,
  },
  {
    id: 'mere-deep',
    enemies: [
      { defId: 'shiverglass-wisp', slot: 0, level: 46 },
      { defId: 'shiverglass-wisp', slot: 1, level: 46 },
      { defId: 'mirror-shade', slot: 2, level: 46 },
      { defId: 'rimecaller', slot: 3, level: 46 },
    ],
    blind: false,
    levels: MERE_LEVELS,
  },
  { id: 'glass-hierophant', enemies: [{ defId: 'glass-hierophant', slot: 0, level: 46 }], blind: true, levels: MERE_LEVELS },
  { id: 'wight', enemies: [{ defId: 'barrow-wight', slot: 0, level: 44 }], blind: false, levels: BARROW_LEVELS },
  { id: 'cairn-archer', enemies: [{ defId: 'cairn-archer', slot: 0, level: 45 }], blind: true, levels: BARROW_LEVELS },
  {
    id: 'barrow-mixed',
    enemies: [
      { defId: 'barrow-wight', slot: 0, level: 46 },
      { defId: 'cairn-archer', slot: 1, level: 46 },
    ],
    blind: false,
    levels: BARROW_LEVELS,
  },
  {
    id: 'barrow-deep',
    enemies: [
      { defId: 'barrow-wight', slot: 0, level: 47 },
      { defId: 'barrow-wight', slot: 1, level: 47 },
      { defId: 'cairn-archer', slot: 2, level: 47 },
    ],
    blind: false,
    levels: BARROW_LEVELS,
  },
  { id: 'cairn-thane', enemies: [{ defId: 'cairn-thane', slot: 0, level: 47 }], blind: true, levels: BARROW_LEVELS },
  { id: 'pale-regent', enemies: [{ defId: 'pale-regent', slot: 0, level: 50 }], blind: true, levels: THRONE_LEVELS },
]

export const REACH_FIGHT_IDS: readonly string[] = REACH_FIGHTS.map((fight) => fight.id)

export const REACH_MODES = ['rules', 'blind'] as const
export type ReachMode = (typeof REACH_MODES)[number]

export type ReachRow = {
  classId: HeroClass
  tier: string
  fight: string
  mode: ReachMode
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
}

const SMOKE_ROW: PriorityRow = { skillId: 'smoke-step', conditions: [{ kind: 'telegraph', operator: 'atMost', value: 1000 }] }

/** Puts the Smoke Step answer ahead of the class rows (behind the supply rows); past the row limit the unconditional Smoke Step filler goes. */
function withSmokeRow(hero: CombatSetup['hero']): CombatSetup['hero'] {
  const rows = [...(hero.priorityRows ?? [])]
  const supplies = gameDefs().skills
  const firstClassRow = rows.findIndex((row) => supplies[row.skillId]?.supply !== true)
  rows.splice(firstClassRow < 0 ? rows.length : firstClassRow, 0, SMOKE_ROW)
  if (rows.length > MAX_PRIORITY_ROWS) {
    const filler = rows.findLastIndex((row) => row.skillId === 'smoke-step' && row.conditions === undefined)
    if (filler >= 0) rows.splice(filler, 1)
  }
  return { ...hero, priorityRows: rows }
}

/** The fight for a class at a tier: the Warden-style hero against the fight's enemies. */
export function reachSetup(classId: HeroClass, tier: WardenTier, fight: ReachFight, mode: ReachMode = 'rules'): CombatSetup {
  const warden = wardenSetup(classId, tierFor(tier, fight))
  const hero = classId === 'assassin' && fight.assassinSmokeRow === true ? withSmokeRow(warden.hero) : warden.hero
  const base = { ...warden, hero, enemies: fight.enemies }
  return mode === 'blind' ? blindSetup(base) : base
}

export type ReachFilter = {
  classes?: readonly HeroClass[]
  tiers?: readonly string[]
  fights?: readonly string[]
  modes?: readonly ReachMode[]
}

/** Every class at every tier (and the variants) against every Reach fight, with and without telegraph rules where they matter. */
export function runReachMatrix(seed: number, runs: number, filter: ReachFilter = {}): ReachRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: ReachRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const tier of [...REACH_TIERS, ...REACH_VARIANTS]) {
      if (filter.tiers !== undefined && !filter.tiers.includes(tier.id)) continue
      for (const fight of REACH_FIGHTS) {
        if (filter.fights !== undefined && !filter.fights.includes(fight.id)) continue
        for (const mode of REACH_MODES) {
          if (mode === 'blind' && !fight.blind) continue
          if (filter.modes !== undefined && !filter.modes.includes(mode)) continue
          rows.push(matrixCell(() => {
            const setup = reachSetup(classId, tier, fight, mode)
            let wins = 0
            let lost = 0
            const times: number[] = []
            for (let index = 0; index < runs; index += 1) {
              const state = runCombat(createCombat(setup, defs, deriveSeed(seed, index)), defs, HARNESS_LIMIT_MS)
              if (state.outcome === 'victory') wins += 1
              times.push(state.timeMs)
              lost += 1 - Math.max(0, state.hero.hp) / state.hero.maxHp
            }
            times.sort((a, b) => a - b)
            return {
              classId,
              tier: tier.id,
              fight: fight.id,
              mode,
              winRate: wins / runs,
              hpLost: lost / runs,
              medianMs: times[Math.floor(times.length / 2)] ?? 0,
            }
          }))
        }
      }
    }
  }
  return rows
}

/** One line per class, tier and mode, with a cell per fight: wins, mean HP lost, median fight time. */
export function formatReachTable(rows: readonly ReachRow[]): string {
  const lines: string[] = []
  for (const classId of HERO_CLASSES) {
    for (const tier of REACH_TIER_IDS) {
      for (const mode of REACH_MODES) {
        const cells: string[] = []
        for (const fight of REACH_FIGHTS) {
          const row = rows.find((entry) => entry.classId === classId && entry.tier === tier && entry.mode === mode && entry.fight === fight.id)
          if (row === undefined) continue
          cells.push(`${fight.id} ${Math.round(row.winRate * 100)}% (lost ${Math.round(row.hpLost * 100)}%, ${(row.medianMs / 1000).toFixed(0)}s)`)
        }
        if (cells.length === 0) continue
        lines.push(`${classId} ${tier} ${mode}: ${cells.join(' | ')}`)
      }
    }
  }
  return `${lines.join('\n')}\n`
}
