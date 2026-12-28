import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { Attributes } from '../sim/stats.ts'
import type { CombatSetup } from '../sim/types.ts'

import { ASCENT_ADAPTED, ASCENT_ARBITER, ascentBuildSetup, echoDefs, keystoneIds } from './ascent.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { matrixCell } from './shard.ts'

/**
 * Deep Roots and the Second Keystone (Step 18.2, GAME_DESIGN "Step 18.2 decision and measurement method"). The Assize prepared hero
 * at level 70 against the Last Arbiter at Echo rank 1. The rank flag is set in memory only. Measurements only.
 */
export const ROOTS_RANK = 1

const ATTRIBUTE_KEYS = ['strength', 'vitality', 'agility', 'intellect', 'spirit'] as const
type AttributeKey = (typeof ATTRIBUTE_KEYS)[number]

/** Deep Roots at its cap: 10 purchases of 2 attribute points. */
export const ROOTS_POINTS = 20
/** The cap with 1 point per purchase, the low end of the design range. */
export const ROOTS_LOW_POINTS = 10

export type Spend = { [key in AttributeKey]?: number }

const short = (key: AttributeKey): string => key.slice(0, 3)

/** All points into one attribute, or half into each of two: 15 candidate spends, by id. */
export function rootSpends(points = ROOTS_POINTS): { id: string; spend: Spend }[] {
  const spends: { id: string; spend: Spend }[] = ATTRIBUTE_KEYS.map((key) => ({ id: short(key), spend: { [key]: points } }))
  ATTRIBUTE_KEYS.forEach((first, at) => {
    for (const second of ATTRIBUTE_KEYS.slice(at + 1)) spends.push({ id: `${short(first)}-${short(second)}`, spend: { [first]: points / 2, [second]: points / 2 } })
  })
  return spends
}

export type KeystoneChoice = { id: string; adapted: boolean }

/** One build of this matrix: one or two keystones, with or without the Human branch, and an optional Deep Roots spend. */
export type RootsBuild = { id: string; keystones: KeystoneChoice[]; human: boolean; spend: string | null }

const nameOf = (classId: HeroClass, choice: KeystoneChoice): string => `${choice.id.slice(classId.length + 1)}${choice.adapted ? '~adapted' : ''}`

function ruleSets(id: string): KeystoneChoice[] {
  return ASCENT_ADAPTED[id] === undefined ? [{ id, adapted: false }] : [{ id, adapted: false }, { id, adapted: true }]
}

function build(classId: HeroClass, keystones: KeystoneChoice[], human: boolean, spend: string | null): RootsBuild {
  const names = keystones.map((choice) => nameOf(classId, choice)).join('&')
  return { id: `${names}${human ? '+human' : ''}${spend === null ? '' : `+roots-${spend}`}`, keystones, human, spend }
}

/** Every single keystone under each rule set, then every pair under every combination, with and without the Human branch. */
export function pairBuilds(classId: HeroClass): RootsBuild[] {
  const ids = keystoneIds(classId)
  const choices: KeystoneChoice[][] = ids.flatMap((id) => ruleSets(id).map((choice) => [choice]))
  ids.forEach((first, at) => {
    for (const second of ids.slice(at + 1)) {
      for (const left of ruleSets(first)) for (const right of ruleSets(second)) choices.push([left, right])
    }
  })
  return [true, false].flatMap((human) => choices.map((keystones) => build(classId, keystones, human, null)))
}

/**
 * Seeds 1-3 choices at rank 1, recorded from the `pair` part: the best single keystone of each class (with its rules) and the best
 * pair overall. Used by the `deep` part.
 */
export const ROOTS_SINGLE: { [classId in HeroClass]: KeystoneChoice[] } = {
  warrior: [{ id: 'warrior-unbroken', adapted: false }],
  assassin: [{ id: 'assassin-ghost', adapted: true }],
  ranger: [{ id: 'ranger-trailblazer', adapted: false }],
  mage: [{ id: 'mage-elemental-convergence', adapted: false }],
  cleric: [{ id: 'cleric-living-sanctuary', adapted: false }],
  spellblade: [{ id: 'spellblade-arcane-bulwark', adapted: false }],
}
export const ROOTS_PAIR: { [classId in HeroClass]: KeystoneChoice[] } = {
  warrior: [{ id: 'warrior-weapon-master', adapted: false }, { id: 'warrior-unbroken', adapted: false }],
  assassin: [{ id: 'assassin-ghost', adapted: true }, { id: 'assassin-death-sentence', adapted: false }],
  ranger: [{ id: 'ranger-deadeye', adapted: false }, { id: 'ranger-trailblazer', adapted: false }],
  mage: [{ id: 'mage-elemental-convergence', adapted: false }, { id: 'mage-overcast', adapted: false }],
  cleric: [{ id: 'cleric-living-sanctuary', adapted: false }, { id: 'cleric-sacred-balance', adapted: true }],
  spellblade: [{ id: 'spellblade-twin-edge', adapted: false }, { id: 'spellblade-arcane-bulwark', adapted: false }],
}

/** Spend ids of the matrix: the spend's own id at 2 points per purchase, with `@10` appended at 1 point. */
export function spendIds(): string[] {
  return [...rootSpends().map((entry) => entry.id), ...rootSpends(ROOTS_LOW_POINTS).map((entry) => `${entry.id}@${ROOTS_LOW_POINTS}`)]
}

function spendOf(id: string): Spend {
  const [name, points] = id.split('@')
  return rootSpends(points === undefined ? ROOTS_POINTS : Number(points)).find((entry) => entry.id === name)!.spend
}

/** The chosen single and pair full builds, without and with every Deep Roots spend. */
export function deepBuilds(classId: HeroClass): RootsBuild[] {
  return [ROOTS_SINGLE[classId], ROOTS_PAIR[classId]].flatMap((keystones) => [null, ...spendIds()].map((spend) => build(classId, keystones, true, spend)))
}

export function rootsSetup(classId: HeroClass, entry: RootsBuild): CombatSetup {
  const setup = ascentBuildSetup(classId, entry.keystones, entry.human ? 'human' : null, ASCENT_ARBITER, ROOTS_RANK)
  if (entry.spend === null) return setup
  const spend = spendOf(entry.spend)
  const attributes: Attributes = { ...setup.hero.attributes! }
  for (const key of ATTRIBUTE_KEYS) attributes[key] += spend[key] ?? 0
  return { ...setup, hero: { ...setup.hero, attributes } }
}

export const ROOTS_PARTS = ['pair', 'deep'] as const
export type RootsPart = (typeof ROOTS_PARTS)[number]

export type RootsRow = {
  part: RootsPart
  classId: HeroClass
  build: string
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
}

export type RootsFilter = { classes?: readonly HeroClass[]; parts?: readonly RootsPart[]; builds?: readonly string[] }

export function runRootsMatrix(seed: number, runs: number, filter: RootsFilter = {}): RootsRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = echoDefs()
  const rows: RootsRow[] = []
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    for (const part of ROOTS_PARTS) {
      if (filter.parts !== undefined && !filter.parts.includes(part)) continue
      for (const entry of part === 'pair' ? pairBuilds(classId) : deepBuilds(classId)) {
        if (filter.builds !== undefined && !filter.builds.includes(entry.id)) continue
        rows.push(matrixCell(() => {
          const setup = rootsSetup(classId, entry)
          let wins = 0
          let lost = 0
          for (let index = 0; index < runs; index += 1) {
            const state = runCombat(createCombat(setup, defs, deriveSeed(seed, index)), defs, HARNESS_LIMIT_MS)
            if (state.outcome === 'victory') wins += 1
            lost += 1 - Math.max(0, state.hero.hp) / state.hero.maxHp
          }
          return { part, classId, build: entry.id, winRate: wins / runs, hpLost: lost / runs }
        }))
      }
    }
  }
  return rows
}

export function formatRootsTable(rows: readonly RootsRow[]): string {
  return `${rows.map((row) => `${row.part} ${row.classId} ${row.build}: ${Math.round(row.winRate * 1000) / 10}% (lost ${Math.round(row.hpLost * 1000) / 10}%)`).join('\n')}\n`
}
