import { encounters } from '../content/encounters.ts'
import { gameDefs } from '../content/scenarios.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, PriorityRow, TargetPriority } from '../sim/types.ts'

import { ASCENT_ADAPTED, ascentBuilds, type AscentBuild } from './ascent.ts'
import { ASSIZE_TIERS, assizeSetup, holdStack } from './assize.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { overlayRace } from './races.ts'
import type { ReachFight } from './reach.ts'
import { matrixCell } from './shard.ts'
import type { WardenTier } from './warden.ts'

/**
 * The full build in the Evertend (Step 19.1 onwards, GAME_DESIGN "Fifth region: The Evertend"). The Assize prepared gear at quality
 * 1.36 with an item level equal to any hero level, 12 nodes, one keystone and the Human branch, no hold stack. Two rule sets on the
 * same hero: `menders` (every striking rule targets the lowest Armor, or Resistance for the Cleric and Mage) and `front` (no rule
 * names a target). Measurements only.
 */

export const EVERTEND_QUALITY = 1.36

export const EVERTEND_FIGHT_IDS = ['orderly', 'patient-pair', 'wards-mixed', 'wards-deep', 'lampless-porter'] as const
export type EvertendFight = (typeof EVERTEND_FIGHT_IDS)[number]

export const EVERTEND_RULES = ['menders', 'front'] as const
export type EvertendRules = (typeof EVERTEND_RULES)[number]

/** The full build of each class as seeds 1-3 chose it for the Porter (Step 19.1 record). */
export const EVERTEND_BUILDS: { readonly [classId in HeroClass]: string } = {
  warrior: 'unbroken+human',
  assassin: 'ghost~adapted+human',
  ranger: 'trailblazer+human',
  mage: 'elemental-convergence+human',
  cleric: 'sacred-balance~adapted+human',
  spellblade: 'arcane-bulwark+human',
}

/** The hero level of a fight: the highest level among its members. */
export function fightLevel(fight: EvertendFight): number {
  return Math.max(...encounters[fight]!.members.map((member) => member.level))
}

const targetOf = (classId: HeroClass): TargetPriority => (classId === 'cleric' || classId === 'mage' ? 'lowestResistance' : 'lowestArmor')

/** The rows with no target, then (for `menders`) the class's defence target on every rule that strikes. */
export function evertendRows(classId: HeroClass, rows: readonly PriorityRow[], rules: EvertendRules): PriorityRow[] {
  const untargeted = rows.map(({ targetPriority: _target, ...row }) => row as PriorityRow)
  if (rules === 'front') return untargeted
  const holds = new Set(holdStack(untargeted, gameDefs()))
  return untargeted.map((row) => (holds.has(row) ? row : { ...row, targetPriority: targetOf(classId) }))
}

/** The class's full builds: each keystone, with and without its adapted rules, on the Human branch. */
export function evertendBuilds(classId: HeroClass): AscentBuild[] {
  return ascentBuilds(classId).filter((build) => build.race === 'human' && build.keystone !== null)
}

export function evertendSetup(classId: HeroClass, fight: EvertendFight, level: number, rules: EvertendRules, buildId: string = EVERTEND_BUILDS[classId]): CombatSetup {
  const build = ascentBuilds(classId).find((entry) => entry.id === buildId)
  if (build === undefined) throw new Error(`unknown build '${buildId}' for the ${classId}`)
  const prepared = ASSIZE_TIERS.find((entry) => entry.id === 'prepared')!
  const tier: WardenTier = { ...prepared, level, quality: EVERTEND_QUALITY }
  const enemies = encounters[fight]!.members.map((member) => ({ defId: member.enemyId, slot: member.slot, level: member.level }))
  const reach: ReachFight = { id: fight, enemies, blind: false }
  const base = assizeSetup(classId, tier, reach)
  const { ruleStacks: _stacks, ...unheld } = base.hero
  let hero: CombatSetup['hero'] = unheld
  if (build.keystone !== null) {
    hero = { ...hero, allocatedNodeIds: [...(hero.allocatedNodeIds ?? []), build.keystone] }
    if (build.adapted) hero = ASCENT_ADAPTED[build.keystone]!(hero)
    // A route to the Wards has more than five fights, so momentum is at its cap.
    if (build.keystone === 'ranger-trailblazer') hero = { ...hero, expeditionMomentum: 5 }
  }
  if (build.race !== null) hero = overlayRace({ ...base, hero }, build.race, classId, 'branch').hero
  hero = { ...hero, priorityRows: evertendRows(classId, hero.priorityRows ?? [], rules) }
  return { ...base, hero }
}

export type EvertendResult = { winRate: number; hpLost: number; medianMs: number }

export function measureEvertend(setup: CombatSetup, seed: number, runs: number): EvertendResult {
  const defs = gameDefs()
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
  return { winRate: wins / runs, hpLost: lost / runs, medianMs: times[Math.floor(times.length / 2)] ?? 0 }
}

/** The lowest and highest hero levels the level-to-clear search tries. */
export const CLEAR_LEVELS = { min: 55, max: 95 } as const

/**
 * The lowest hero level at which the mean win rate over `seeds` is at least 50%. It searches outward from `start`, so it assumes
 * winning gets easier with level. `max + 1` when no level clears.
 */
export function levelToClear(classId: HeroClass, fight: EvertendFight, rules: EvertendRules, seeds: readonly number[], runs: number, buildId?: string, start = fightLevel(fight)): number {
  const clears = (level: number): boolean => {
    let total = 0
    for (const seed of seeds) total += measureEvertend(evertendSetup(classId, fight, level, rules, buildId), seed, runs).winRate
    return total / seeds.length >= 0.5
  }
  let level = start
  if (clears(level)) {
    while (level > CLEAR_LEVELS.min && clears(level - 1)) level -= 1
    return level
  }
  while (level < CLEAR_LEVELS.max) {
    level += 1
    if (clears(level)) return level
  }
  return CLEAR_LEVELS.max + 1
}

export type EvertendRow = EvertendResult & { classId: HeroClass; fight: EvertendFight; rules: EvertendRules; level: number; build: string }

export type EvertendFilter = {
  classes?: readonly HeroClass[]
  fights?: readonly EvertendFight[]
  rules?: readonly EvertendRules[]
  /** Hero levels. Omitted: each fight's own level. */
  levels?: readonly number[]
}

/** Every class against every Linden Wards fight with both rule sets. */
export function runEvertendMatrix(seed: number, runs: number, filter: EvertendFilter = {}): EvertendRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const rows: EvertendRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const fight of EVERTEND_FIGHT_IDS) {
      if (filter.fights !== undefined && !filter.fights.includes(fight)) continue
      for (const level of filter.levels ?? [fightLevel(fight)]) {
        for (const rules of EVERTEND_RULES) {
          if (filter.rules !== undefined && !filter.rules.includes(rules)) continue
          const build = EVERTEND_BUILDS[classId]
          rows.push(matrixCell(() => ({ classId, fight, rules, level, build, ...measureEvertend(evertendSetup(classId, fight, level, rules), seed, runs) })))
        }
      }
    }
  }
  return rows
}

export function formatEvertendTable(rows: readonly EvertendRow[]): string {
  const lines = rows.map(
    (row) => `${row.classId} ${row.build} ${row.fight} L${row.level} ${row.rules}: ${Math.round(row.winRate * 1000) / 10}% (lost ${Math.round(row.hpLost * 100)}%, ${(row.medianMs / 1000).toFixed(0)}s)`,
  )
  return `${lines.join('\n')}\n`
}
