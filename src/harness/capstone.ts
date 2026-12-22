import { gameDefs } from '../content/scenarios.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup } from '../sim/types.ts'

import { BARRENS_PREPARED_MODIFIERS, BARRENS_TIERS } from './barrens.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { blindSetup } from './telegraph.ts'
import { wardenSetup, type WardenTier } from './warden.ts'
import { matrixCell } from './shard.ts'

/**
 * Realistic heroes at the Sundered Sovereign (Step 14.7). Same construction as the Barrens tiers at the capstone's levels.
 * The Sovereign neither bleeds nor poisons much in the way of Staunch, so a prepared hero wears Nimble on hands and feet.
 * Just arrived wears the Barrens prepared set, as a hero fresh from the Matriarch would. Measurements only.
 */
const CAPSTONE_PREPARED_MODIFIERS: WardenTier['modifiers'] = {
  ...BARRENS_PREPARED_MODIFIERS,
  hands: 'nimble',
  feet: 'nimble',
}

const PREPARED_SUPPLIES = ['healing-draught', 'healing-draught', 'healing-draught', 'ward-charm'] as const

const barrensArrived = (): WardenTier => BARRENS_TIERS.find((tier) => tier.id === 'arrived')!

function capstoneTier(id: string, label: string, level: number, modifiers: WardenTier['modifiers'], supplies: readonly string[]): WardenTier {
  return {
    id,
    label,
    level,
    nodes: 12,
    quality: 1.24,
    burnRow: false,
    antidoteRow: true,
    modifiers,
    supplies,
    classModifiers: barrensArrived().classModifiers,
  }
}

export const CAPSTONE_TIERS: readonly WardenTier[] = [
  capstoneTier('arrived', 'Just arrived', 38, BARRENS_PREPARED_MODIFIERS, ['healing-draught', 'healing-draught', 'healing-draught']),
  capstoneTier('prepared', 'Well prepared', 40, CAPSTONE_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
  capstoneTier('over', 'Over-levelled', 43, CAPSTONE_PREPARED_MODIFIERS, PREPARED_SUPPLIES),
]

export const CAPSTONE_TIER_IDS: readonly string[] = CAPSTONE_TIERS.map((tier) => tier.id)

export const CAPSTONE_ENEMIES: CombatSetup['enemies'] = [{ defId: 'sundered-sovereign', slot: 0, level: 40 }]

export const CAPSTONE_MODES = ['rules', 'blind'] as const
export type CapstoneMode = (typeof CAPSTONE_MODES)[number]

export type CapstoneRow = {
  classId: HeroClass
  tier: string
  mode: CapstoneMode
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
  /** Mean share of the Sovereign's HP left at the end. */
  bossLeft: number
}

export function capstoneSetup(classId: HeroClass, tier: WardenTier, mode: CapstoneMode = 'rules'): CombatSetup {
  const base = { ...wardenSetup(classId, tier), enemies: CAPSTONE_ENEMIES }
  return mode === 'blind' ? blindSetup(base) : base
}

export type CapstoneFilter = {
  classes?: readonly HeroClass[]
  tiers?: readonly string[]
  modes?: readonly CapstoneMode[]
}

/** Every class at every tier, plus the prepared tier without its telegraph rules. */
export function runCapstoneMatrix(seed: number, runs: number, filter: CapstoneFilter = {}): CapstoneRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: CapstoneRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const tier of CAPSTONE_TIERS) {
      if (filter.tiers !== undefined && !filter.tiers.includes(tier.id)) continue
      for (const mode of CAPSTONE_MODES) {
        if (mode === 'blind' && tier.id !== 'prepared') continue
        if (filter.modes !== undefined && !filter.modes.includes(mode)) continue
        rows.push(matrixCell(() => {
          const setup = capstoneSetup(classId, tier, mode)
          let wins = 0
          let lost = 0
          let left = 0
          const times: number[] = []
          for (let index = 0; index < runs; index += 1) {
            const state = runCombat(createCombat(setup, defs, deriveSeed(seed, index)), defs, HARNESS_LIMIT_MS)
            if (state.outcome === 'victory') wins += 1
            times.push(state.timeMs)
            lost += 1 - Math.max(0, state.hero.hp) / state.hero.maxHp
            const boss = state.enemies[0]!
            left += Math.max(0, boss.hp) / boss.maxHp
          }
          times.sort((a, b) => a - b)
          return {
            classId,
            tier: tier.id,
            mode,
            winRate: wins / runs,
            hpLost: lost / runs,
            medianMs: times[Math.floor(times.length / 2)] ?? 0,
            bossLeft: left / runs,
          }
        }))
      }
    }
  }
  return rows
}

/** One line per class, tier and mode: wins, mean HP lost, median fight time and the Sovereign's HP left. */
export function formatCapstoneTable(rows: readonly CapstoneRow[]): string {
  const lines = rows.map(
    (row) =>
      `${row.classId} ${row.tier} ${row.mode}: ${Math.round(row.winRate * 100)}% (lost ${Math.round(row.hpLost * 100)}%, ${(row.medianMs / 1000).toFixed(0)}s, boss ${Math.round(row.bossLeft * 100)}%)`,
  )
  return `${lines.join('\n')}\n`
}
