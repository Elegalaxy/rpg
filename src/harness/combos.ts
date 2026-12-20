import { gameDefs, referenceLoadoutFor } from '../content/scenarios.ts'
import { referenceHeroAtLevel } from '../content/heroes.ts'
import { classWebs } from '../content/webs/index.ts'
import { racialWebs } from '../content/webs/racial.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { HERO_RACES, renaissanceActive, type HeroRace } from '../sim/progression.ts'
import { CURSE_HOLLOW_HUNGER } from '../sim/races/racialNodes.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, CombatState, GameDefs } from '../sim/types.ts'

import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { matrixCell } from './shard.ts'

const DUMMY_ID = 'dummy-standard-20'
const HERO_LEVEL = 10

export type ComboPair = {
  race: HeroRace
  classId: HeroClass
  pairIndex: number
}

export type ComboMatrixReport = {
  pairs: number
  runs: number
  errors: number
}

function describeValue(value: unknown): string {
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN'
  if (typeof value === 'string') return JSON.stringify(value)
  if (value === undefined) return 'undefined'
  return String(value)
}

function assertRuns(runs: unknown): asserts runs is number {
  if (typeof runs !== 'number' || !Number.isInteger(runs) || runs < 1) {
    throw new Error(`runs must be an integer of at least 1, received ${describeValue(runs)}`)
  }
  if (runs > MAX_BATCH_RUNS) {
    throw new Error(`runs must be an integer of at most ${MAX_BATCH_RUNS}, received ${runs}`)
  }
}

/** The five classes the matrix started with. Their pair indices stay `raceIndex * 5 + classIndex`, so adding a class does not re-seed them. */
const LEGACY_CLASS_COUNT = 5

/** Race-major over the first five classes (pair 0 is human warrior, 24 is dwarf cleric), then the later classes race-major from index 25. */
export function comboPairs(): ComboPair[] {
  const pairs: ComboPair[] = []
  for (let raceIndex = 0; raceIndex < HERO_RACES.length; raceIndex += 1) {
    for (let classIndex = 0; classIndex < LEGACY_CLASS_COUNT; classIndex += 1) {
      const race = HERO_RACES[raceIndex]
      const classId = HERO_CLASSES[classIndex]
      if (race === undefined || classId === undefined) continue
      pairs.push({ race, classId, pairIndex: raceIndex * LEGACY_CLASS_COUNT + classIndex })
    }
  }
  let next = HERO_RACES.length * LEGACY_CLASS_COUNT
  for (let classIndex = LEGACY_CLASS_COUNT; classIndex < HERO_CLASSES.length; classIndex += 1) {
    for (const race of HERO_RACES) {
      const classId = HERO_CLASSES[classIndex]
      if (classId === undefined) continue
      pairs.push({ race, classId, pairIndex: next })
      next += 1
    }
  }
  return pairs
}

/** The published dummy is level 20 only. This copy spawns it at level 10 for the matrix. */
export function comboDefs(): GameDefs {
  const defs = gameDefs()
  const dummy = defs.enemies[DUMMY_ID]
  if (dummy === undefined) throw new Error(`enemy '${DUMMY_ID}' is not defined`)
  defs.enemies[DUMMY_ID] = { ...dummy, level: HERO_LEVEL, levelMin: HERO_LEVEL, levelMax: HERO_LEVEL }
  return defs
}

/**
 * A representative build: the whole racial branch, one full class cluster through its keystone,
 * and the first three nodes of each other cluster. It buys one keystone only.
 */
export function comboNodeIds(pair: ComboPair): string[] {
  const web = classWebs[pair.classId]
  const clusters: string[] = []
  for (const node of web.nodes) {
    if (!clusters.includes(node.cluster)) clusters.push(node.cluster)
  }
  const ids: string[] = []
  for (const node of web.nodes) {
    const first = node.cluster === clusters[0]
    if (first || node.index <= 3) ids.push(node.id)
  }
  for (const node of racialWebs[pair.race].nodes) ids.push(node.id)
  return ids
}

export function comboSetup(pair: ComboPair, allocated = false): CombatSetup {
  const hero = referenceHeroAtLevel(pair.classId, HERO_LEVEL)
  const loadout = referenceLoadoutFor(pair.classId)
  return {
    hero: {
      id: hero.id,
      name: loadout.heroName,
      level: hero.level,
      classId: pair.classId,
      race: pair.race,
      attributes: hero.attributes,
      gear: hero.gear,
      equippedSkillIds: [...loadout.equippedSkillIds],
      priorityRows: loadout.priorityRows,
      ...(loadout.startingResource !== undefined ? { startingResource: loadout.startingResource } : {}),
      ...(loadout.specialAmmo !== undefined ? { specialAmmo: loadout.specialAmmo } : {}),
      ...(loadout.vow !== undefined ? { vow: loadout.vow } : {}),
      ...(allocated ? allocatedFields(pair) : {}),
    },
    enemies: [{ defId: DUMMY_ID, slot: 0, level: HERO_LEVEL }],
  }
}

function allocatedFields(pair: ComboPair): Partial<CombatSetup['hero']> {
  const ids = comboNodeIds(pair)
  return {
    allocatedNodeIds: ids,
    renaissance: renaissanceActive(ids, classWebs[pair.classId]),
    ...(pair.race === 'undead' ? { curse: CURSE_HOLLOW_HUNGER } : {}),
  }
}

export function runComboFight(
  pair: ComboPair,
  seed: number,
  defs: GameDefs = comboDefs(),
  allocated = false,
): CombatState {
  return runCombat(createCombat(comboSetup(pair, allocated), defs, seed), defs, HARNESS_LIMIT_MS)
}

export function comboSeed(baseSeed: number, pairIndex: number, runs: number, runIndex: number): number {
  return deriveSeed(baseSeed, pairIndex * runs + runIndex)
}

/** Two fights per pair per run: the core build and the representative allocated build. A thrown fight or a log with no race event counts as an error. */
export function runComboMatrix(baseSeed: number, runs: number): ComboMatrixReport {
  assertRuns(runs)
  const pairs = comboPairs()
  const defs = comboDefs()
  let errors = 0
  for (const pair of pairs) {
    // One line per failed fight, printed in pair order (also when the pairs run in workers).
    const failures = matrixCell(() => {
      const lines: string[] = []
      for (let runIndex = 0; runIndex < runs; runIndex += 1) {
        const seed = comboSeed(baseSeed, pair.pairIndex, runs, runIndex)
        for (const allocated of [false, true]) {
          const label = allocated ? 'allocated' : 'core'
          try {
            const state = runComboFight(pair, seed, defs, allocated)
            if (!state.log.some((event) => event.type === 'race')) {
              lines.push(
                `[sim] matrix combos missing race event ${label} ${pair.race} ${pair.classId} run ${runIndex} seed ${seed}`,
              )
            }
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            lines.push(
              `[sim] matrix combos error ${label} ${pair.race} ${pair.classId} run ${runIndex} seed ${seed}: ${message}`,
            )
          }
        }
      }
      return lines
    })
    // A worker gets nothing back for the pairs another worker took.
    for (const line of failures ?? []) {
      errors += 1
      console.error(line)
    }
  }
  return { pairs: pairs.length, runs, errors }
}
