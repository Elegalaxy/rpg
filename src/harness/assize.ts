import { gameDefs } from '../content/scenarios.ts'
import { addStatBonuses } from '../sim/economy.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, GameDefs, PriorityRow, RuleStack, SkillEffect } from '../sim/types.ts'

import { BARRENS_PREPARED_MODIFIERS } from './barrens.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { reachTier, tierFor, type ReachFight } from './reach.ts'
import { blindSetup } from './telegraph.ts'
import { uniqueBonuses } from './uniques.ts'
import { wardenSetup, type WardenTier } from './warden.ts'
import { matrixCell } from './shard.ts'

/**
 * Realistic heroes in the Brass Assize (Step 17.1 onwards, GAME_DESIGN "Fourth region: The Brass Assize"). Tiers have 12 nodes and
 * no keystone. Arrived wears Staunch, Prepared and Over-levelled wear Ironbound on hands and feet and carry a Ward Charm. Every tier
 * carries the "Hold your blows" stack, the answer to Reprisal. A separate matrix so the older ones stay clean guards. Measurements only.
 */
const STAUNCH_MODIFIERS = BARRENS_PREPARED_MODIFIERS
const IRONBOUND_MODIFIERS: WardenTier['modifiers'] = { ...BARRENS_PREPARED_MODIFIERS, hands: 'ironbound', feet: 'ironbound' }

const PREPARED_SUPPLIES = ['healing-draught', 'healing-draught', 'healing-draught', 'ward-charm'] as const

export const ASSIZE_TIERS: readonly WardenTier[] = [
  reachTier('arrived', 'Just arrived', 60, 1.32, STAUNCH_MODIFIERS, ['healing-draught', 'healing-draught', 'healing-draught']),
  reachTier('prepared', 'Well prepared', 62, 1.34, IRONBOUND_MODIFIERS, PREPARED_SUPPLIES),
  reachTier('over', 'Over-levelled', 66, 1.36, IRONBOUND_MODIFIERS, PREPARED_SUPPLIES),
]

const preparedTier = (): WardenTier => ASSIZE_TIERS.find((tier) => tier.id === 'prepared')!

const variant = (id: string, label: string, changes: Partial<WardenTier>): WardenTier => ({ ...preparedTier(), ...changes, id: `prepared-${id}`, label: `Well prepared, ${label}` })

/** Without the hold stack (the hold check, band (c)). */
export const NOHOLD_VARIANT = variant('nohold', 'no hold stack', {})
/** Staunch in place of Ironbound (recorded only). */
export const NOIRONBOUND_VARIANT = variant('noironbound', 'no Ironbound', { modifiers: STAUNCH_MODIFIERS })

/** The four supply mixes of the answer audit (recorded only). */
export const ASSIZE_SUPPLY_MIXES: readonly WardenTier[] = [
  variant('mixdraughts', '4 Healing Draughts', { supplies: ['healing-draught', 'healing-draught', 'healing-draught', 'healing-draught'] }),
  variant('mixcharms', '2 Ward Charms', { supplies: ['healing-draught', 'healing-draught', 'ward-charm', 'ward-charm'] }),
  variant('mixgreater', 'Greater Draughts', { supplies: ['greater-draught', 'greater-draught', 'greater-draught', 'ward-charm'] }),
  variant('mixriftglass', 'a Riftglass Ward', { supplies: ['healing-draught', 'healing-draught', 'riftglass-ward', 'ward-charm'] }),
]

/** The signatures of the four Reach and four Gloamdeep uniques on top of the prepared tier (recorded only). */
export const ALL8_VARIANT = variant('all8', 'eight uniques', {})
const ALL8_UNIQUES: readonly string[] = ['rimefang-striders', 'shiverglass-prism', 'cairnstone-hauberk', 'regents-rimebrand', 'blightmaw-grips', 'wickless-crown', 'marrowbone-charm', 'hollow-eye']

export const ASSIZE_VARIANTS: readonly WardenTier[] = [NOHOLD_VARIANT, NOIRONBOUND_VARIANT, ...ASSIZE_SUPPLY_MIXES, ALL8_VARIANT]

export const ASSIZE_TIER_IDS: readonly string[] = [...ASSIZE_TIERS, ...ASSIZE_VARIANTS].map((tier) => tier.id)

/** Gallery hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const GALLERY_LEVELS: { readonly [tierId: string]: number } = { arrived: 63, prepared: 65, over: 69 }

/** Foundry hero levels: Arrived is the zone minimum, Prepared the elite level less 1, Over-levelled the elite level plus 3. */
export const FOUNDRY_LEVELS: { readonly [tierId: string]: number } = { arrived: 64, prepared: 66, over: 70 }

/** High Bench hero levels: Arrived is the zone minimum, Prepared the boss level, Over-levelled the boss level plus 3. */
export const BENCH_LEVELS: { readonly [tierId: string]: number } = { arrived: 69, prepared: 70, over: 73 }

/** The Tollgate Steps uses the base tier levels; later nodes give their own `levels`. */
export const ASSIZE_FIGHTS: readonly ReachFight[] = [
  {
    id: 'hound-toll-pair',
    enemies: [
      { defId: 'toll-hound', slot: 0, level: 60 },
      { defId: 'toll-hound', slot: 1, level: 60 },
    ],
    blind: false,
  },
  { id: 'juror', enemies: [{ defId: 'stone-juror', slot: 0, level: 61 }], blind: true },
  {
    id: 'steps-mixed',
    enemies: [
      { defId: 'stone-juror', slot: 0, level: 62 },
      { defId: 'writ-keeper', slot: 1, level: 62 },
    ],
    blind: false,
  },
  {
    id: 'steps-deep',
    enemies: [
      { defId: 'toll-hound', slot: 0, level: 63 },
      { defId: 'stone-juror', slot: 1, level: 63 },
      { defId: 'writ-keeper', slot: 2, level: 63 },
    ],
    blind: false,
  },
  { id: 'brazen-bailiff', enemies: [{ defId: 'brazen-bailiff', slot: 0, level: 63 }], blind: true },
  {
    id: 'moth-swarm',
    enemies: [0, 1, 2, 3].map((slot) => ({ defId: 'murmur-moth', slot, level: 63 })),
    blind: false,
    levels: GALLERY_LEVELS,
  },
  {
    id: 'gallery-mixed',
    enemies: [
      { defId: 'hushed-clerk', slot: 0, level: 65 },
      { defId: 'writ-keeper', slot: 1, level: 65 },
    ],
    blind: false,
    levels: GALLERY_LEVELS,
  },
  {
    id: 'gallery-deep',
    enemies: [
      { defId: 'murmur-moth', slot: 0, level: 66 },
      { defId: 'murmur-moth', slot: 1, level: 66 },
      { defId: 'hushed-clerk', slot: 2, level: 66 },
      { defId: 'writ-keeper', slot: 3, level: 66 },
    ],
    blind: false,
    levels: GALLERY_LEVELS,
  },
  { id: 'quiet-advocate', enemies: [{ defId: 'quiet-advocate', slot: 0, level: 66 }], blind: true, levels: GALLERY_LEVELS },
  { id: 'convict', enemies: [{ defId: 'chained-convict', slot: 0, level: 64 }], blind: false, levels: FOUNDRY_LEVELS },
  {
    id: 'foundry-mixed',
    enemies: [
      { defId: 'chained-convict', slot: 0, level: 66 },
      { defId: 'nailcaster', slot: 1, level: 66 },
    ],
    blind: false,
    levels: FOUNDRY_LEVELS,
  },
  {
    id: 'foundry-deep',
    enemies: [
      { defId: 'chained-convict', slot: 0, level: 67 },
      { defId: 'chained-convict', slot: 1, level: 67 },
      { defId: 'nailcaster', slot: 2, level: 67 },
    ],
    blind: false,
    levels: FOUNDRY_LEVELS,
  },
  { id: 'foundry-headsman', enemies: [{ defId: 'foundry-headsman', slot: 0, level: 67 }], blind: true, levels: FOUNDRY_LEVELS },
  { id: 'last-arbiter', enemies: [{ defId: 'last-arbiter', slot: 0, level: 70 }], blind: true, levels: BENCH_LEVELS },
]

export const ASSIZE_FIGHT_IDS: readonly string[] = ASSIZE_FIGHTS.map((fight) => fight.id)

export const ASSIZE_MODES = ['rules', 'blind'] as const
export type AssizeMode = (typeof ASSIZE_MODES)[number]

export type AssizeRow = {
  classId: HeroClass
  tier: string
  fight: string
  mode: AssizeMode
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
}

const STRIKING_EFFECTS: readonly SkillEffect['kind'][] = ['damage', 'chain', 'applyStatus', 'armTrap', 'field', 'loseHp']

/** The rows that do not strike, in their order: what a hero may still do while a Reprisal winds up. */
export function holdStack(rows: readonly PriorityRow[], defs: GameDefs): PriorityRow[] {
  return rows.filter((row) => !(defs.skills[row.skillId]?.effects ?? []).some((effect) => STRIKING_EFFECTS.includes(effect.kind)))
}

/** The stack a "Hold your blows" rule set carries: it takes over while a wind-up that cannot be interrupted is up. */
export function holdRuleStack(rows: readonly PriorityRow[], defs: GameDefs): RuleStack {
  return {
    id: 'hold',
    name: 'Hold your blows',
    noBasicAttack: true,
    when: [
      { kind: 'telegraph', operator: 'present' },
      { kind: 'interruptible', operator: 'absent' },
    ],
    rows: holdStack(rows, defs),
  }
}

/** The fight for a class at a tier: the Warden-style hero with the hold stack against the fight's enemies. Blind drops the stack. */
export function assizeSetup(classId: HeroClass, tier: WardenTier, fight: ReachFight, mode: AssizeMode = 'rules'): CombatSetup {
  const warden = wardenSetup(classId, tierFor(tier, fight))
  const base = { ...warden, enemies: fight.enemies }
  if (mode === 'blind') return blindSetup(base)
  if (tier.id === NOHOLD_VARIANT.id) return base
  const held = { ...base, hero: { ...base.hero, ruleStacks: [holdRuleStack(base.hero.priorityRows ?? [], gameDefs())] } }
  if (tier.id !== ALL8_VARIANT.id) return held
  const statBonuses = addStatBonuses(held.hero.statBonuses ?? {}, uniqueBonuses(ALL8_UNIQUES, tierFor(tier, fight).level, 1, false))
  return { ...held, hero: { ...held.hero, statBonuses } }
}

export type AssizeFilter = {
  classes?: readonly HeroClass[]
  tiers?: readonly string[]
  fights?: readonly string[]
  modes?: readonly AssizeMode[]
}

/** Every class at every tier (and the variants) against every Assize fight, with and without telegraph rules where they matter. */
export function runAssizeMatrix(seed: number, runs: number, filter: AssizeFilter = {}): AssizeRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: AssizeRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const tier of [...ASSIZE_TIERS, ...ASSIZE_VARIANTS]) {
      if (filter.tiers !== undefined && !filter.tiers.includes(tier.id)) continue
      for (const fight of ASSIZE_FIGHTS) {
        if (filter.fights !== undefined && !filter.fights.includes(fight.id)) continue
        for (const mode of ASSIZE_MODES) {
          if (mode === 'blind' && !fight.blind) continue
          if (filter.modes !== undefined && !filter.modes.includes(mode)) continue
          rows.push(matrixCell(() => {
            const setup = assizeSetup(classId, tier, fight, mode)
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
export function formatAssizeTable(rows: readonly AssizeRow[]): string {
  const lines: string[] = []
  for (const classId of HERO_CLASSES) {
    for (const tier of ASSIZE_TIER_IDS) {
      for (const mode of ASSIZE_MODES) {
        const cells: string[] = []
        for (const fight of ASSIZE_FIGHTS) {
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
