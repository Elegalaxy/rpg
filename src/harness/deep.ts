import { gameDefs } from '../content/scenarios.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup } from '../sim/types.ts'

import { BARRENS_PREPARED_MODIFIERS } from './barrens.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { REACH_PREPARED_MODIFIERS, reachTier, tierFor, type ReachFight } from './reach.ts'
import { blindSetup } from './telegraph.ts'
import { wardenSetup, type WardenTier } from './warden.ts'
import { matrixCell } from './shard.ts'

/**
 * Realistic heroes in the Gloamdeep (Step 16.1 onwards, GAME_DESIGN "Third region: The Gloamdeep"). Tiers have 12 nodes and no
 * keystone. Arrived wears the Reach prepared set (Emberward), Prepared and Over-levelled wear Staunch (the answer to Bleed,
 * Poison and Wither) and carry an Antidote. A separate matrix so `--matrix reach` stays a clean guard. Measurements only.
 */
const PREPARED_SUPPLIES = ['healing-draught', 'healing-draught', 'antidote', 'ward-charm'] as const

export const DEEP_TIERS: readonly WardenTier[] = [
  reachTier('arrived', 'Just arrived', 50, 1.28, REACH_PREPARED_MODIFIERS, ['healing-draught', 'healing-draught', 'healing-draught']),
  reachTier('prepared', 'Well prepared', 52, 1.3, BARRENS_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
  reachTier('over', 'Over-levelled', 56, 1.32, BARRENS_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
]

/** The prepared tier with Emberward on hands and feet in place of Staunch (the Staunch check). */
export function nostaunchVariant(tier: WardenTier): WardenTier {
  return { ...tier, id: `${tier.id}-nostaunch`, label: `${tier.label}, no Staunch`, modifiers: REACH_PREPARED_MODIFIERS }
}

/** The prepared tier with the Antidote swapped for a Healing Draught (recorded only). */
export function noantidoteVariant(tier: WardenTier): WardenTier {
  return {
    ...tier,
    id: `${tier.id}-noantidote`,
    label: `${tier.label}, no Antidote`,
    supplies: tier.supplies.map((id) => (id === 'antidote' ? 'healing-draught' : id)),
  }
}

const preparedTier = (): WardenTier => DEEP_TIERS.find((tier) => tier.id === 'prepared')!

/** Measured beside the tiers, never instead of them. */
export const DEEP_VARIANTS: readonly WardenTier[] = [nostaunchVariant(preparedTier()), noantidoteVariant(preparedTier())]

export const DEEP_TIER_IDS: readonly string[] = [...DEEP_TIERS, ...DEEP_VARIANTS].map((tier) => tier.id)

/** Grotto hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const GROTTO_LEVELS: { readonly [tierId: string]: number } = { arrived: 53, prepared: 55, over: 59 }

/** Warrens hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const WARRENS_LEVELS: { readonly [tierId: string]: number } = { arrived: 54, prepared: 56, over: 60 }

/** First Wound hero levels: Arrived is the node minimum, Prepared the boss level, Over-levelled the boss level plus 3. */
export const WOUND_LEVELS: { readonly [tierId: string]: number } = { arrived: 59, prepared: 60, over: 63 }

/** The Sunless Stair uses the base tier levels; later nodes give their own `levels`. */
export const DEEP_FIGHTS: readonly ReachFight[] = [
  { id: 'crawler', enemies: [{ defId: 'gloom-crawler', slot: 0, level: 52 }], blind: false },
  {
    id: 'crawler-pair',
    enemies: [
      { defId: 'gloom-crawler', slot: 0, level: 50 },
      { defId: 'gloom-crawler', slot: 1, level: 50 },
    ],
    blind: false,
  },
  { id: 'sentry', enemies: [{ defId: 'deepstone-sentry', slot: 0, level: 51 }], blind: true },
  { id: 'spore-tender', enemies: [{ defId: 'spore-tender', slot: 0, level: 52 }], blind: false },
  {
    id: 'stair-mixed',
    enemies: [
      { defId: 'deepstone-sentry', slot: 0, level: 52 },
      { defId: 'spore-tender', slot: 1, level: 52 },
    ],
    blind: false,
  },
  {
    id: 'stair-deep',
    enemies: [
      { defId: 'gloom-crawler', slot: 0, level: 53 },
      { defId: 'deepstone-sentry', slot: 1, level: 53 },
      { defId: 'spore-tender', slot: 2, level: 53 },
    ],
    blind: false,
  },
  { id: 'blightmaw-broodmother', enemies: [{ defId: 'blightmaw-broodmother', slot: 0, level: 53 }], blind: true },
  { id: 'glowcap-wisp', enemies: [{ defId: 'glowcap-wisp', slot: 0, level: 55 }], blind: false, levels: GROTTO_LEVELS },
  {
    id: 'glowcap-swarm',
    enemies: [0, 1, 2, 3].map((slot) => ({ defId: 'glowcap-wisp', slot, level: 53 })),
    blind: false,
    levels: GROTTO_LEVELS,
  },
  { id: 'lantern-shade', enemies: [{ defId: 'lantern-shade', slot: 0, level: 54 }], blind: true, levels: GROTTO_LEVELS },
  {
    id: 'grotto-mixed',
    enemies: [
      { defId: 'lantern-shade', slot: 0, level: 55 },
      { defId: 'spore-tender', slot: 1, level: 55 },
    ],
    blind: false,
    levels: GROTTO_LEVELS,
  },
  {
    id: 'grotto-deep',
    enemies: [
      { defId: 'glowcap-wisp', slot: 0, level: 56 },
      { defId: 'glowcap-wisp', slot: 1, level: 56 },
      { defId: 'lantern-shade', slot: 2, level: 56 },
      { defId: 'spore-tender', slot: 3, level: 56 },
    ],
    blind: false,
    levels: GROTTO_LEVELS,
  },
  { id: 'lantern-oracle', enemies: [{ defId: 'lantern-oracle', slot: 0, level: 56 }], blind: true, levels: GROTTO_LEVELS },
  { id: 'ghoul', enemies: [{ defId: 'ossuary-ghoul', slot: 0, level: 54 }], blind: false, levels: WARRENS_LEVELS },
  { id: 'marrow-slinger', enemies: [{ defId: 'marrow-slinger', slot: 0, level: 55 }], blind: true, levels: WARRENS_LEVELS },
  {
    id: 'warrens-mixed',
    enemies: [
      { defId: 'ossuary-ghoul', slot: 0, level: 56 },
      { defId: 'marrow-slinger', slot: 1, level: 56 },
    ],
    blind: false,
    levels: WARRENS_LEVELS,
  },
  {
    id: 'warrens-deep',
    enemies: [
      { defId: 'ossuary-ghoul', slot: 0, level: 57 },
      { defId: 'ossuary-ghoul', slot: 1, level: 57 },
      { defId: 'marrow-slinger', slot: 2, level: 57 },
    ],
    blind: false,
    levels: WARRENS_LEVELS,
  },
  { id: 'ossuary-warlord', enemies: [{ defId: 'ossuary-warlord', slot: 0, level: 57 }], blind: true, levels: WARRENS_LEVELS },
  { id: 'lightless-queen', enemies: [{ defId: 'lightless-queen', slot: 0, level: 60 }], blind: true, levels: WOUND_LEVELS },
]

export const DEEP_FIGHT_IDS: readonly string[] = DEEP_FIGHTS.map((fight) => fight.id)

export const DEEP_MODES = ['rules', 'blind'] as const
export type DeepMode = (typeof DEEP_MODES)[number]

export type DeepRow = {
  classId: HeroClass
  tier: string
  fight: string
  mode: DeepMode
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
}

/** The fight for a class at a tier: the Warden-style hero against the fight's enemies. */
export function deepSetup(classId: HeroClass, tier: WardenTier, fight: ReachFight, mode: DeepMode = 'rules'): CombatSetup {
  const warden = wardenSetup(classId, tierFor(tier, fight))
  const base = { ...warden, enemies: fight.enemies }
  return mode === 'blind' ? blindSetup(base) : base
}

export type DeepFilter = {
  classes?: readonly HeroClass[]
  tiers?: readonly string[]
  fights?: readonly string[]
  modes?: readonly DeepMode[]
}

/** Every class at every tier (and the variants) against every Gloamdeep fight, with and without telegraph rules where they matter. */
export function runDeepMatrix(seed: number, runs: number, filter: DeepFilter = {}): DeepRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: DeepRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const tier of [...DEEP_TIERS, ...DEEP_VARIANTS]) {
      if (filter.tiers !== undefined && !filter.tiers.includes(tier.id)) continue
      for (const fight of DEEP_FIGHTS) {
        if (filter.fights !== undefined && !filter.fights.includes(fight.id)) continue
        for (const mode of DEEP_MODES) {
          if (mode === 'blind' && !fight.blind) continue
          if (filter.modes !== undefined && !filter.modes.includes(mode)) continue
          rows.push(matrixCell(() => {
            const setup = deepSetup(classId, tier, fight, mode)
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
export function formatDeepTable(rows: readonly DeepRow[]): string {
  const lines: string[] = []
  for (const classId of HERO_CLASSES) {
    for (const tier of DEEP_TIER_IDS) {
      for (const mode of DEEP_MODES) {
        const cells: string[] = []
        for (const fight of DEEP_FIGHTS) {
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
