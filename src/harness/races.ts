import { gameDefs } from '../content/scenarios.ts'
import { classWebs } from '../content/webs/index.ts'
import { racialWebs } from '../content/webs/racial.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { HERO_RACES, renaissanceActive, type HeroRace } from '../sim/progression.ts'
import { CURSE_HOLLOW_HUNGER } from '../sim/races/racialNodes.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup } from '../sim/types.ts'

import { BARRENS_FIGHTS, BARRENS_TIERS, barrensSetup } from './barrens.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { CAPSTONE_TIERS, capstoneSetup } from './capstone.ts'
import { WARDEN_TIERS, wardenSetup } from './warden.ts'
import { matrixCell } from './shard.ts'

/**
 * Race measurement (Step 14.9). The prepared hero of the Warden, the Matriarch and the Sovereign (rules mode) with a race
 * laid over it. `core` adds no racial node. `branch` appends the four racial nodes, computes Renaissance for Humans, and
 * gives the other races their carry-ins (Undead Hollow Hunger with 5 Souls, Beastfolk Ferocity 4, Elf Focus 50, Dwarf none).
 * Attributes stay the reference ones: racial starting attributes are not measured. Measurements only.
 */
export const RACE_BOSSES = ['warden', 'matriarch', 'sovereign'] as const
export type RaceBoss = (typeof RACE_BOSSES)[number]

export const RACE_VARIANTS = ['core', 'branch'] as const
export type RaceVariant = (typeof RACE_VARIANTS)[number]

const BRANCH_ELF_FOCUS = 50
const BRANCH_BEASTFOLK_FEROCITY = 4
const BRANCH_UNDEAD_SOULS = 5

const preparedWarden = () => WARDEN_TIERS.find((tier) => tier.id === 'prepared')!
const preparedBarrens = () => BARRENS_TIERS.find((tier) => tier.id === 'prepared')!
const preparedCapstone = () => CAPSTONE_TIERS.find((tier) => tier.id === 'prepared')!
const matriarchFight = () => BARRENS_FIGHTS.find((fight) => fight.id === 'matriarch')!

function bossSetup(classId: HeroClass, boss: RaceBoss): CombatSetup {
  if (boss === 'warden') return wardenSetup(classId, preparedWarden())
  if (boss === 'matriarch') return barrensSetup(classId, preparedBarrens(), matriarchFight(), 'rules')
  return capstoneSetup(classId, preparedCapstone(), 'rules')
}

/** The boss setup for a class with the race overlaid. */
export function raceSetup(race: HeroRace, classId: HeroClass, boss: RaceBoss, variant: RaceVariant): CombatSetup {
  return overlayRace(bossSetup(classId, boss), race, classId, variant)
}

/** A boss setup with a race laid over it (its four-node branch and carry-ins for `branch`). */
export function overlayRace(base: CombatSetup, race: HeroRace, classId: HeroClass, variant: RaceVariant): CombatSetup {
  if (variant === 'core') return { ...base, hero: { ...base.hero, race } }
  const nodes = [...(base.hero.allocatedNodeIds ?? []), ...racialWebs[race].nodes.map((node) => node.id)]
  return {
    ...base,
    hero: {
      ...base.hero,
      race,
      allocatedNodeIds: nodes,
      ...(race === 'human' ? { renaissance: renaissanceActive(nodes, classWebs[classId]) } : {}),
      ...(race === 'elf' ? { startingFocus: BRANCH_ELF_FOCUS } : {}),
      ...(race === 'beastfolk' ? { ferocityProgress: BRANCH_BEASTFOLK_FEROCITY } : {}),
      ...(race === 'undead' ? { curse: CURSE_HOLLOW_HUNGER, startingSouls: BRANCH_UNDEAD_SOULS } : {}),
    },
  }
}

export type RaceRow = {
  race: HeroRace
  classId: HeroClass
  boss: RaceBoss
  variant: RaceVariant
  runs: number
  wins: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
}

export type RaceFilter = {
  races?: readonly HeroRace[]
  classes?: readonly HeroClass[]
  bosses?: readonly RaceBoss[]
  variants?: readonly RaceVariant[]
}

/** Seeds are `deriveSeed(seed, index)` as in `--matrix capstone`, so Human core reproduces its prepared rules rows. */
export function runRaceMatrix(seed: number, runs: number, filter: RaceFilter = {}): RaceRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: RaceRow[] = []
  for (const boss of RACE_BOSSES) {
    if (filter.bosses !== undefined && !filter.bosses.includes(boss)) continue
    for (const race of HERO_RACES) {
      if (filter.races !== undefined && !filter.races.includes(race)) continue
      for (const variant of RACE_VARIANTS) {
        if (filter.variants !== undefined && !filter.variants.includes(variant)) continue
        for (const classId of HERO_CLASSES) {
          if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
          rows.push(matrixCell(() => {
            const setup = raceSetup(race, classId, boss, variant)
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
            return { race, classId, boss, variant, runs, wins, hpLost: lost / runs, medianMs: times[Math.floor(times.length / 2)] ?? 0 }
          }))
        }
      }
    }
  }
  return rows
}

/** Dwarf minus Human win rate in percentage points for one class, boss and variant. Null when either row is missing. */
export function dwarfLift(rows: readonly RaceRow[], classId: HeroClass, boss: RaceBoss, variant: RaceVariant): number | null {
  const pick = (race: HeroRace) => rows.find((row) => row.race === race && row.classId === classId && row.boss === boss && row.variant === variant)
  const dwarf = pick('dwarf')
  const human = pick('human')
  if (dwarf === undefined || human === undefined) return null
  return (dwarf.wins / dwarf.runs - human.wins / human.runs) * 100
}

/** One line per race, boss, variant and class: wins out of runs, mean HP lost, median fight time. Then the Dwarf lift lines. */
export function formatRaceTable(rows: readonly RaceRow[]): string {
  const lines = rows.map(
    (row) =>
      `${row.race} ${row.boss} ${row.variant} ${row.classId}: ${row.wins}/${row.runs} (${Math.round((row.wins / row.runs) * 100)}%, lost ${Math.round(row.hpLost * 100)}%, ${(row.medianMs / 1000).toFixed(0)}s)`,
  )
  for (const boss of RACE_BOSSES) {
    for (const variant of RACE_VARIANTS) {
      for (const classId of HERO_CLASSES) {
        const lift = dwarfLift(rows, classId, boss, variant)
        if (lift === null) continue
        lines.push(`lift dwarf ${boss} ${variant} ${classId}: ${lift >= 0 ? '+' : ''}${lift.toFixed(1)}`)
      }
    }
  }
  return `${lines.join('\n')}\n`
}
