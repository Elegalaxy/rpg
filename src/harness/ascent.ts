import { gameDefs } from '../content/scenarios.ts'
import { classWebs } from '../content/webs/index.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { HERO_RACES, type HeroRace } from '../sim/progression.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, GameDefs, PriorityRow } from '../sim/types.ts'

import { ASSIZE_FIGHTS, ASSIZE_TIERS, BENCH_LEVELS, assizeSetup, holdRuleStack } from './assize.ts'
import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { CAPSTONE_ENEMIES } from './capstone.ts'
import { DEEP_FIGHTS } from './deep.ts'
import { overlayRace } from './races.ts'
import { REACH_FIGHTS, type ReachFight } from './reach.ts'
import { matrixCell } from './shard.ts'

/**
 * The Long Echo baseline (Step 18.1, GAME_DESIGN "Stage 18"). The Assize prepared hero at level 70 (12 nodes, no keystone) with
 * each keystone and each racial branch added, against the Last Arbiter; and that hero against the four late bosses at Echo ranks
 * 0-6. The rank flag is set on the four bosses in memory only. Measurements only.
 */
type Adapt = (hero: CombatSetup['hero']) => CombatSetup['hero']

const rowsOf = (hero: CombatSetup['hero']): PriorityRow[] => [...(hero.priorityRows ?? [])]
const equippedOf = (hero: CombatSetup['hero']): string[] => [...(hero.equippedSkillIds ?? [])]
const swapSkill = (hero: CombatSetup['hero'], out: string, into: string): string[] => equippedOf(hero).map((id) => (id === out ? into : id))

/** Inserts rows ahead of the first row for `skillId` (at the end when there is none). */
function before(rows: readonly PriorityRow[], skillId: string, added: readonly PriorityRow[]): PriorityRow[] {
  const found = rows.findIndex((row) => row.skillId === skillId)
  const at = found < 0 ? rows.length : found
  return [...rows.slice(0, at), ...added, ...rows.slice(at)]
}

/** Drops the rows for supplies the hero does not carry: they never fire, and the row limit needs the room. */
function carriedRows(hero: CombatSetup['hero']): PriorityRow[] {
  const skills = gameDefs().skills
  return rowsOf(hero).filter((row) => skills[row.skillId]?.supply !== true || (hero.supplies ?? []).includes(row.skillId))
}

const CONVERGENCE_ROWS: readonly PriorityRow[] = ['thermal-rupture', 'stormglass-aegis', 'steam-burst', 'plasma-lance', 'flash-freeze', 'supercell'].map(
  (skillId) => ({ skillId }),
)

/** The adapted rule set of each keystone that needs a rule to act, as recorded before measuring. */
export const ASCENT_ADAPTED: { readonly [keystoneId: string]: Adapt } = {
  'warrior-weapon-master': (hero) => ({
    ...hero,
    equippedSkillIds: swapSkill(hero, 'shield-brace', 'cleave'),
    priorityRows: before(carriedRows(hero).filter((row) => row.skillId !== 'shield-brace'), 'driving-blow', [{ skillId: 'cleave' }]),
  }),
  'assassin-ghost': (hero) => ({
    ...hero,
    priorityRows: before(carriedRows(hero).filter((row) => row.skillId !== 'smoke-step'), 'shadow-cut', [{ skillId: 'smoke-step' }]),
  }),
  'ranger-deadeye': (hero) => ({
    ...hero,
    priorityRows: carriedRows(hero)
      .filter((row) => row.skillId !== 'piercing-arrow')
      .map((row) => (row.skillId === 'aimed-shot' ? { ...row, conditions: [{ kind: 'classResource', operator: 'atLeast', value: 100 }] } : row)),
  }),
  'mage-elemental-convergence': (hero) => ({
    ...hero,
    equippedSkillIds: swapSkill(hero, 'mana-ward', 'chain-lightning'),
    priorityRows: [
      ...before(carriedRows(hero).filter((row) => row.skillId !== 'mana-ward'), 'fireball', CONVERGENCE_ROWS).map((row) =>
        row.skillId === 'fireball' ? { skillId: 'fireball' } : row,
      ),
      { skillId: 'chain-lightning' },
    ],
  }),
  // Arcane Recovery restores a spent charge under Grand Grimoire, so it is cast whenever it is ready; Fireball spends its charges on one enemy too.
  'mage-grand-grimoire': (hero) => ({
    ...hero,
    preparedSpells: ['fireball', 'frost-lance', 'mana-ward'],
    priorityRows: before(
      carriedRows(hero)
        .filter((row) => row.skillId !== 'arcane-recovery')
        .map((row) => (row.skillId === 'fireball' ? { skillId: 'fireball' } : row)),
      'mana-ward',
      [{ skillId: 'arcane-recovery' }],
    ),
  }),
  'cleric-living-sanctuary': (hero) => ({
    ...hero,
    equippedSkillIds: swapSkill(hero, 'ward', 'consecration'),
    priorityRows: before(carriedRows(hero).filter((row) => row.skillId !== 'ward'), 'mend', [
      { skillId: 'sanctuary-release-heal', conditions: [{ kind: 'hpPercent', who: 'hero', operator: 'atMost', value: 50 }] },
      { skillId: 'sanctuary-release-strike' },
    ]).flatMap((row) => (row.skillId === 'mend' ? [row, { skillId: 'consecration' }] : [row])),
  }),
  'cleric-sacred-balance': (hero) => ({
    ...hero,
    priorityRows: carriedRows(hero).map((row) =>
      row.skillId === 'judgment' ? { ...row, conditions: [{ kind: 'balance', meter: 'grace', operator: 'atLeast', value: 50 }] } : row,
    ),
  }),
  'spellblade-spellsurge': (hero) => ({
    ...hero,
    priorityRows: carriedRows(hero).map((row) =>
      row.skillId === 'arcane-edge' || row.skillId === 'frost-brand'
        ? {
            ...row,
            conditions: [
              { kind: 'classResource', operator: 'atLeast', value: 100 },
              { kind: 'imbue', operator: 'equal', value: 0 },
            ],
          }
        : row,
    ),
  }),
}

/** A hero reaches the High Bench at the end of a route with more than five fights, so momentum is at its cap. */
const TRAILBLAZER_MOMENTUM = 5

export function keystoneIds(classId: HeroClass): string[] {
  return classWebs[classId].nodes.filter((node) => node.keystone).map((node) => node.id)
}

const shortName = (classId: HeroClass, keystoneId: string): string => keystoneId.slice(classId.length + 1)

/** One build: the base hero plus an optional keystone (with or without its adapted rules) and an optional racial branch. */
export type AscentBuild = { id: string; keystone: string | null; adapted: boolean; race: HeroRace | null }

/** `base`, `<keystone>`, `<keystone>~adapted`, `base+<race>`, `<keystone>+<race>` and `<keystone>~adapted+<race>`. */
export function ascentBuilds(classId: HeroClass): AscentBuild[] {
  const choices: { keystone: string | null; adapted: boolean }[] = [{ keystone: null, adapted: false }]
  for (const keystone of keystoneIds(classId)) {
    choices.push({ keystone, adapted: false })
    if (ASCENT_ADAPTED[keystone] !== undefined) choices.push({ keystone, adapted: true })
  }
  return [null, ...HERO_RACES].flatMap((race) =>
    choices.map(({ keystone, adapted }) => {
      const name = keystone === null ? 'base' : `${shortName(classId, keystone)}${adapted ? '~adapted' : ''}`
      return { id: race === null ? name : `${name}+${race}`, keystone, adapted, race }
    }),
  )
}

/**
 * Each class's full build at the Arbiter as seeds 1-3 chose it (Step 18.1 record): the best keystone, its better rules and the
 * Human branch. Used for the full-build rows of the Echo ladder.
 */
export const ASCENT_FULL: { readonly [classId in HeroClass]: string } = {
  warrior: 'unbroken+human',
  assassin: 'ghost~adapted+human',
  ranger: 'trailblazer+human',
  mage: 'elemental-convergence+human',
  cleric: 'living-sanctuary+human',
  spellblade: 'spellsurge+human',
}

export const ASCENT_BOSS_IDS = ['sundered-sovereign', 'pale-regent', 'lightless-queen', 'last-arbiter'] as const
export type AscentBoss = (typeof ASCENT_BOSS_IDS)[number]
export const ASCENT_RANKS: readonly number[] = [0, 1, 2, 3, 4, 5, 6]
export const ASCENT_ARBITER: AscentBoss = 'last-arbiter'

function bossEnemies(boss: AscentBoss): CombatSetup['enemies'] {
  if (boss === 'sundered-sovereign') return CAPSTONE_ENEMIES
  const fights = boss === 'pale-regent' ? REACH_FIGHTS : boss === 'lightless-queen' ? DEEP_FIGHTS : ASSIZE_FIGHTS
  return fights.find((fight) => fight.id === boss)!.enemies
}

/** The defs with the Echo rank flag set on the four late bosses at the shared 1.12 growth, as Steps 18.1-18.3 measured them. The shared content is not touched. */
export function echoDefs(defs: GameDefs = gameDefs()): GameDefs {
  const enemies = { ...defs.enemies }
  for (const id of ASCENT_BOSS_IDS) {
    const { echoGrowth: _growth, ...def } = enemies[id]!
    enemies[id] = { ...def, echoRank: true }
  }
  return { ...defs, enemies }
}

/** A class's build against a boss at an Echo rank, at level 70. The hold stack is carried only at the Arbiter. */
export function ascentSetup(classId: HeroClass, build: AscentBuild, boss: AscentBoss = ASCENT_ARBITER, rank = 0): CombatSetup {
  const keystones = build.keystone === null ? [] : [{ id: build.keystone, adapted: build.adapted }]
  return ascentBuildSetup(classId, keystones, build.race, boss, rank)
}

/** The same setup with any number of keystones (the Second Keystone, Step 18.2). Adapted rule sets apply in the order given. */
export function ascentBuildSetup(
  classId: HeroClass,
  keystones: readonly { id: string; adapted: boolean }[],
  race: HeroRace | null,
  boss: AscentBoss = ASCENT_ARBITER,
  rank = 0,
  level = BENCH_LEVELS.prepared!,
): CombatSetup {
  const tier = ASSIZE_TIERS.find((entry) => entry.id === 'prepared')!
  const fight: ReachFight = { id: boss, enemies: bossEnemies(boss), blind: false, levels: { ...BENCH_LEVELS, prepared: level } }
  const base = assizeSetup(classId, tier, fight)
  const { ruleStacks: _stacks, ...unheld } = base.hero
  let hero: CombatSetup['hero'] = unheld
  for (const keystone of keystones) {
    hero = { ...hero, allocatedNodeIds: [...(hero.allocatedNodeIds ?? []), keystone.id] }
    if (keystone.adapted) hero = ASCENT_ADAPTED[keystone.id]!(hero)
    if (keystone.id === 'ranger-trailblazer') hero = { ...hero, expeditionMomentum: TRAILBLAZER_MOMENTUM }
  }
  if (race !== null) hero = overlayRace({ ...base, hero }, race, classId, 'branch').hero
  if (boss === ASCENT_ARBITER) hero = { ...hero, ruleStacks: [holdRuleStack(hero.priorityRows ?? [], gameDefs())] }
  const enemies = base.enemies.map((enemy) => ({ ...enemy, rank }))
  return { ...base, hero, enemies }
}

export const ASCENT_PARTS = ['build', 'echo'] as const
export type AscentPart = (typeof ASCENT_PARTS)[number]

export const ASCENT_BUILD_IDS: readonly string[] = [...new Set(HERO_CLASSES.flatMap((classId) => ascentBuilds(classId).map((build) => build.id)))]

export type AscentRow = {
  part: AscentPart
  classId: HeroClass
  build: string
  boss: AscentBoss
  rank: number
  winRate: number
  /** Mean share of the hero's maximum HP lost by the end of the fight, over every run. */
  hpLost: number
  /** Median fight time over every run in ms, wins and losses alike. */
  medianMs: number
}

export type AscentFilter = {
  classes?: readonly HeroClass[]
  /** `build`, `echo` or both. */
  parts?: readonly AscentPart[]
  builds?: readonly string[]
  bosses?: readonly AscentBoss[]
}

/**
 * Part `build`: every class and build against the Arbiter at rank 0. Part `echo`: the base and the full build of every class
 * against the four bosses at ranks 0-6.
 */
export function runAscentMatrix(seed: number, runs: number, filter: AscentFilter = {}): AscentRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = echoDefs()
  const rows: AscentRow[] = []
  const wanted = (part: AscentPart, boss: AscentBoss, build: string): boolean =>
    (filter.parts === undefined || filter.parts.includes(part)) &&
    (filter.bosses === undefined || filter.bosses.includes(boss)) &&
    (filter.builds === undefined || filter.builds.includes(build))
  const measure = (part: AscentPart, classId: HeroClass, build: AscentBuild, boss: AscentBoss, rank: number): void => {
    if (!wanted(part, boss, build.id)) return
    rows.push(matrixCell(() => {
      const setup = ascentSetup(classId, build, boss, rank)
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
      return { part, classId, build: build.id, boss, rank, winRate: wins / runs, hpLost: lost / runs, medianMs: times[Math.floor(times.length / 2)] ?? 0 }
    }))
  }
  for (const classId of HERO_CLASSES) {
    if (filter.classes !== undefined && !filter.classes.includes(classId)) continue
    const builds = ascentBuilds(classId)
    for (const build of builds) measure('build', classId, build, ASCENT_ARBITER, 0)
    for (const id of ['base', ASCENT_FULL[classId]]) {
      const build = builds.find((entry) => entry.id === id)!
      for (const boss of ASCENT_BOSS_IDS) for (const rank of ASCENT_RANKS) measure('echo', classId, build, boss, rank)
    }
  }
  return rows
}

/** One line per part, class, build and boss. A build row shows one fight; an Echo row shows the win rate at each rank. */
export function formatAscentTable(rows: readonly AscentRow[]): string {
  const lines: string[] = []
  const echo = new Map<string, string[]>()
  for (const row of rows) {
    const cell = `${Math.round(row.winRate * 1000) / 10}% (lost ${Math.round(row.hpLost * 100)}%, ${(row.medianMs / 1000).toFixed(0)}s)`
    if (row.part === 'build') {
      lines.push(`build ${row.classId} ${row.build}: ${cell}`)
      continue
    }
    const key = `echo ${row.classId} ${row.build} ${row.boss}`
    const cells = echo.get(key) ?? []
    cells.push(`r${row.rank} ${cell}`)
    echo.set(key, cells)
  }
  for (const [key, cells] of echo) lines.push(`${key}: ${cells.join(' | ')}`)
  return `${lines.join('\n')}\n`
}
