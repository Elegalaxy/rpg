import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, GameDefs } from '../sim/types.ts'
import { gameDefs } from '../content/scenarios.ts'
import { applyTwist, type Twist } from '../content/twists.ts'

import { ASCENT_BOSS_IDS, type AscentBoss } from './ascent.ts'
import { holdRuleStack } from './assize.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { crownedBuilds, crownedSetup } from './crowned.ts'
import { matrixCell } from './shard.ts'

/**
 * Named Echoes (Step 18.4, GAME_DESIGN "Step 18.4 decision and measurement method"). The Assize prepared hero against a late boss at
 * an Echo rank with its real growth, with no twist or with one or two twists applied in memory. Measurements only.
 */
export const NAMED_LEVELS: readonly number[] = [73, 76]
export const NAMED_RANKS: readonly number[] = [2, 3]

/** Each class's build per boss: the 18.3 per-boss key-cell builds, fixed. */
export function namedBuild(classId: HeroClass, boss: AscentBoss): string {
  const builds: { [id in HeroClass]: string } = {
    warrior: 'weapon-master&unbroken+human',
    assassin: 'ghost~adapted&death-sentence+human',
    ranger: boss === 'lightless-queen' ? 'deadeye&trailblazer+human' : 'trailblazer+human',
    mage: 'elemental-convergence+human',
    cleric: 'living-sanctuary+human',
    spellblade:
      boss === 'lightless-queen' ? 'twin-edge&spellsurge~adapted+human' : boss === 'last-arbiter' ? 'twin-edge&spellsurge+human' : 'arcane-bulwark+human',
  }
  return builds[classId]
}

/**
 * A twist on the command line: `none`, `sundering`, `hastened:2000` (interval ms), `vengeful:0.3:1.5` (per 1% HP, cap),
 * `withering:0.5` (healing cut), and `a+b` for a pair.
 */
export function parseTwists(token: string): Twist[] {
  if (token === 'none') return []
  return token.split('+').map((part) => {
    const [id, ...values] = part.split(':')
    if (id === 'sundering' && (values[0] === 'signature' || values[0] === 'final') && values.length === 1) return { id, only: values[0] }
    const numbers = values.map(Number)
    if (numbers.some((value) => !Number.isFinite(value) || value <= 0)) throw new Error(`bad twist '${part}'`)
    const [first, second] = numbers
    if (id === 'sundering' && numbers.length === 0) return { id }
    if (id === 'hastened' && numbers.length === 1) return { id, intervalMs: first! }
    if (id === 'vengeful' && numbers.length === 2) return { id, perMaxHpPercent: first!, maxCoefficient: second! }
    if (id === 'withering' && numbers.length === 1) return { id, magnitude: first! }
    throw new Error(`bad twist '${part}'`)
  })
}

export type NamedRow = {
  classId: HeroClass
  boss: AscentBoss
  level: number
  rank: number
  twists: string
  held: boolean
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
}

export type NamedFilter = { classes?: readonly HeroClass[]; bosses?: readonly AscentBoss[]; levels?: readonly number[]; ranks?: readonly number[]; twists?: readonly string[] }

/** The boss with the twists applied, under its own id, so the reference setup fights it unchanged. */
function twistedDefs(boss: AscentBoss, twists: readonly Twist[]): GameDefs {
  const defs = gameDefs()
  return { ...defs, enemies: { ...defs.enemies, [boss]: twists.reduce(applyTwist, defs.enemies[boss]!) } }
}

/**
 * The hero carries the hold stack wherever the fight has a Reprisal. `held: false` is the record-only reading without it, on the
 * twisted cells that have a Reprisal.
 */
function namedSetup(classId: HeroClass, boss: AscentBoss, defs: GameDefs, rank: number, level: number, held: boolean): CombatSetup {
  const build = crownedBuilds(classId).find((entry) => entry.id === namedBuild(classId, boss))
  if (build === undefined) throw new Error(`no build ${namedBuild(classId, boss)}`)
  const setup = crownedSetup(classId, build, boss, rank, level)
  const { ruleStacks: _stacks, ...unheld } = setup.hero
  const hero = held ? { ...unheld, ruleStacks: [holdRuleStack(unheld.priorityRows ?? [], defs)] } : unheld
  return { ...setup, hero }
}

const hasReprisal = (defs: GameDefs, boss: AscentBoss): boolean => (defs.enemies[boss]!.skills ?? []).some((skill) => skill.reprisal !== undefined)

export function runNamedMatrix(seed: number, runs: number, filter: NamedFilter = {}): NamedRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const rows: NamedRow[] = []
  for (const boss of filter.bosses ?? ASCENT_BOSS_IDS) {
    for (const token of filter.twists ?? ['none']) {
      const defs = twistedDefs(boss, parseTwists(token))
      const reprisal = hasReprisal(defs, boss)
      const holds = reprisal ? (token === 'none' ? [true] : [true, false]) : [false]
      for (const classId of HERO_CLASSES) {
        if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
        for (const level of filter.levels ?? NAMED_LEVELS) {
          for (const rank of filter.ranks ?? NAMED_RANKS) {
            for (const held of holds) {
              rows.push(matrixCell(() => {
                const setup = namedSetup(classId, boss, defs, rank, level, held)
                let wins = 0
                let lost = 0
                for (let index = 0; index < runs; index += 1) {
                  const state = runCombat(createCombat(setup, defs, deriveSeed(seed, index)), defs, HARNESS_LIMIT_MS)
                  if (state.outcome === 'victory') wins += 1
                  lost += 1 - Math.max(0, state.hero.hp) / state.hero.maxHp
                }
                return { classId, boss, level, rank, twists: token, held, winRate: wins / runs, hpLost: lost / runs }
              }))
            }
          }
        }
      }
    }
  }
  return rows
}

export function formatNamedTable(rows: readonly NamedRow[]): string {
  return `${rows.map((row) => `named ${row.classId} ${row.boss} L${row.level} r${row.rank} ${row.twists} ${row.held ? 'held' : 'free'}: ${Math.round(row.winRate * 1000) / 10}% (lost ${Math.round(row.hpLost * 1000) / 10}%)`).join('\n')}\n`
}
