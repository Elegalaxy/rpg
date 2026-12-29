import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, CombatState, GameDefs } from '../sim/types.ts'
import { gameDefs } from '../content/scenarios.ts'

import { ASCENT_ARBITER, ASCENT_BOSS_IDS, ascentBuildSetup, echoDefs, type AscentBoss } from './ascent.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { pairBuilds, type KeystoneChoice } from './roots.ts'
import { matrixCell } from './shard.ts'

/**
 * Crowned Echoes (Step 18.3, GAME_DESIGN "Step 18.3 measurement method"). The Assize prepared hero against the four late bosses at
 * Echo ranks 1-6 and hero levels 70, 73 and 76. The rank flag is set in memory only. Measurements only.
 */
export const CROWNED_LEVELS: readonly number[] = [70, 73, 76]
export const CROWNED_RANKS: readonly number[] = [1, 2, 3, 4, 5, 6]
export const CROWNED_GATE_LEVEL = 73

export type CrownedBuild = { id: string; keystones: KeystoneChoice[]; human: boolean }

/** `base`, then every single keystone and every pair the game allows, all with the Human branch. */
export function crownedBuilds(classId: HeroClass): CrownedBuild[] {
  const full = pairBuilds(classId).filter(
    (build) => build.human && (build.keystones.length < 2 || build.keystones.every((choice) => choice.id !== 'spellblade-arcane-bulwark')),
  )
  return [{ id: 'base', keystones: [], human: false }, ...full.map(({ id, keystones, human }) => ({ id, keystones, human }))]
}

export function crownedSetup(classId: HeroClass, build: CrownedBuild, boss: AscentBoss, rank: number, level: number): CombatSetup {
  return ascentBuildSetup(classId, build.keystones, build.human ? 'human' : null, boss, rank, level)
}

/** A rank growth per boss (Step 18.3 per-boss growth), used instead of the shared 1.12. */
export type CrownedGrowth = Partial<Record<AscentBoss, number>>

/**
 * One fight with the boss's rank stats at `growth ^ rank`, to try values the content does not have. The fight is created with the boss's Echo flag
 * off and its HP, Power, Armor and Resistance are then multiplied in memory, rounding as `applyEchoRank` does.
 */
export function createGrownCombat(setup: CombatSetup, defs: GameDefs, seed: number, boss: AscentBoss, growth: number): CombatState {
  const def = defs.enemies[boss]!
  const state = createCombat(setup, { ...defs, enemies: { ...defs.enemies, [boss]: { ...def, echoRank: false } } }, seed)
  for (const actor of state.enemies) {
    if (actor.defId !== boss) continue
    let factor = 1
    for (let step = 0; step < actor.rank; step += 1) factor *= growth
    actor.maxHp = actor.hp = actor.rankMaxHp = Math.round(actor.maxHp * factor)
    actor.power = actor.rankPower = Math.round(actor.power * factor)
    actor.armor = actor.rankArmor = Math.round(actor.armor * factor)
    actor.resistance = actor.rankResistance = Math.round(actor.resistance * factor)
    // The opening log (a phased boss's first phase) quotes the HP.
    for (const event of state.log) if (event.type === 'phase' && event.actorId === actor.id) event.hp = event.maxHp = actor.maxHp
  }
  return state
}

/** `choose`: every build at the gate cell. `ladder`: the given builds against every boss, rank and level. */
export const CROWNED_PARTS = ['choose', 'ladder'] as const
export type CrownedPart = (typeof CROWNED_PARTS)[number]

export type CrownedRow = {
  part: CrownedPart
  classId: HeroClass
  build: string
  boss: AscentBoss
  level: number
  rank: number
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
}

export type CrownedFilter = { classes?: readonly HeroClass[]; parts?: readonly CrownedPart[]; builds?: readonly string[]; bosses?: readonly AscentBoss[]; levels?: readonly number[]; ranks?: readonly number[]; growth?: CrownedGrowth }

export function runCrownedMatrix(seed: number, runs: number, filter: CrownedFilter = {}): CrownedRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = echoDefs(gameDefs())
  const rows: CrownedRow[] = []
  const measure = (part: CrownedPart, classId: HeroClass, build: CrownedBuild, boss: AscentBoss, level: number, rank: number): void => {
    rows.push(matrixCell(() => {
      const setup = crownedSetup(classId, build, boss, rank, level)
      let wins = 0
      let lost = 0
      const growth = filter.growth?.[boss]
      for (let index = 0; index < runs; index += 1) {
        const fightSeed = deriveSeed(seed, index)
        const fight = growth === undefined ? createCombat(setup, defs, fightSeed) : createGrownCombat(setup, defs, fightSeed, boss, growth)
        const state = runCombat(fight, defs, HARNESS_LIMIT_MS)
        if (state.outcome === 'victory') wins += 1
        lost += 1 - Math.max(0, state.hero.hp) / state.hero.maxHp
      }
      return { part, classId, build: build.id, boss, level, rank, winRate: wins / runs, hpLost: lost / runs }
    }))
  }
  const parts = filter.parts ?? CROWNED_PARTS
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const build of crownedBuilds(classId)) {
      if (filter.builds !== undefined && !filter.builds.includes(`${classId}:${build.id}`) && !filter.builds.includes(build.id)) continue
      if (parts.includes('choose')) {
        for (const boss of filter.bosses ?? [ASCENT_ARBITER]) {
          for (const level of filter.levels ?? [CROWNED_GATE_LEVEL]) for (const rank of filter.ranks ?? [1]) measure('choose', classId, build, boss, level, rank)
        }
      }
      if (!parts.includes('ladder')) continue
      for (const boss of ASCENT_BOSS_IDS) {
        if (filter.bosses !== undefined && !filter.bosses.includes(boss)) continue
        for (const level of filter.levels ?? CROWNED_LEVELS) for (const rank of filter.ranks ?? CROWNED_RANKS) measure('ladder', classId, build, boss, level, rank)
      }
    }
  }
  return rows
}

export function formatCrownedTable(rows: readonly CrownedRow[]): string {
  return `${rows.map((row) => `${row.part} ${row.classId} ${row.build} ${row.boss} L${row.level} r${row.rank}: ${Math.round(row.winRate * 1000) / 10}% (lost ${Math.round(row.hpLost * 1000) / 10}%)`).join('\n')}\n`
}
