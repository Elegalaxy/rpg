import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

import { gameDefs } from '../content/scenarios.ts'
import { HERO_CLASSES, STEP_MS } from '../sim/constants.ts'
import { createExpedition, EXPEDITION_IDS, isExpeditionId, runExpedition } from '../sim/expedition.ts'
import type { ExpeditionEncounterRecord } from '../sim/expedition.ts'
import { formatEvent } from '../sim/log.ts'
import type { CombatState } from '../sim/types.ts'

import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS, runBatch, runScenario, scenarioIds, type BatchSummary } from './batch.ts'
import { routeBlueprint, routeFightCount } from './expedition.ts'
import { formatBuiltTable, runBuiltMatrix } from './builds.ts'
import { runComboMatrix } from './combos.ts'
import { formatTelegraphTable, runTelegraphMatrix } from './telegraph.ts'
import { formatCausewayTable, runCausewayMatrix } from './causeway.ts'
import { formatFreeCsv, runFreeMatrix } from './freeUpgrade.ts'
import { formatModdedCsv, formatModdedTable, runModdedMatrix, writeModdedCsv } from './modded.ts'
import { formatHollowsTable, runHollowsMatrix } from './hollows.ts'
import { formatCinderTable, runCinderMatrix } from './cinder.ts'
import { BARRENS_FIGHT_IDS, BARRENS_MODES, BARRENS_TIER_IDS, formatBarrensTable, runBarrensMatrix } from './barrens.ts'
import { REACH_FIGHT_IDS, REACH_MODES, REACH_TIER_IDS, formatReachTable, runReachMatrix } from './reach.ts'
import { DEEP_FIGHT_IDS, DEEP_MODES, DEEP_TIER_IDS, formatDeepTable, runDeepMatrix } from './deep.ts'
import { ASSIZE_FIGHT_IDS, ASSIZE_MODES, ASSIZE_TIER_IDS, formatAssizeTable, runAssizeMatrix } from './assize.ts'
import { ASCENT_BOSS_IDS, ASCENT_BUILD_IDS, ASCENT_PARTS, formatAscentTable, runAscentMatrix } from './ascent.ts'
import { ROOTS_PARTS, formatRootsTable, runRootsMatrix } from './roots.ts'
import { CROWNED_PARTS, formatCrownedTable, runCrownedMatrix, type CrownedGrowth } from './crowned.ts'
import { formatNamedTable, runNamedMatrix } from './named.ts'
import { EVERTEND_FIGHT_IDS, EVERTEND_RULES, formatEvertendTable, runEvertendMatrix } from './evertend.ts'
import { CAPSTONE_MODES, CAPSTONE_TIER_IDS, formatCapstoneTable, runCapstoneMatrix } from './capstone.ts'
import { LATE_IDS, formatLateTable, runLateMatrix } from './late.ts'
import { UNIQUE_MATRIX_IDS, formatUniquesTable, runUniquesMatrix } from './uniques.ts'
import { ELITE_CELLS, ELITE_IDS, ELITE_MODES, formatElitesTable, runElitesMatrix, type EliteFilter } from './elites.ts'
import { formatPackTable, runPackMatrix } from './pack.ts'
import { formatSlotsTable, runSlotsMatrix } from './slots.ts'
import { formatToxicTable, runToxicMatrix } from './toxic.ts'
import { formatWardenTable, runWardenMatrix } from './warden.ts'
import { RACE_BOSSES, RACE_VARIANTS, formatRaceTable, runRaceMatrix } from './races.ts'
import { formatMatrixCsv, runReferenceMatrix } from './report.ts'
import { runWithJobs, ShardDone } from './jobs.ts'
import { HERO_RACES } from '../sim/progression.ts'

const RPG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const REFERENCE_CSV_PATH = resolve(RPG_ROOT, 'reports', '2026-10-23-reference.csv')
/** How many fights this command runs. The road itself does not end at four. */
const HARNESS_EXPEDITION_ENCOUNTERS = 4

const SEED_MIN = -2147483648
const SEED_MAX = 2147483647

class CliError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CliError'
  }
}

type ParsedArgs = {
  list: boolean
  scenario?: string
  seed?: string
  runs?: string
  matrix?: string
  expedition?: string
  classes?: string
  elites?: string
  tiers?: string
  modes?: string
  fights?: string
  races?: string
  bosses?: string
  ranks?: string
  growth?: string
  variants?: string
  levels?: string
  jobs?: string
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const parsed: ParsedArgs = { list: false }
  const seen = new Set<string>()
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (token === undefined || token.length === 0) {
      throw new CliError('missing argument')
    }
    if (!token.startsWith('--')) {
      throw new CliError(`unknown argument ${JSON.stringify(token)}`)
    }
    let name = token
    let inline: string | undefined
    const eq = token.indexOf('=')
    if (eq !== -1) {
      name = token.slice(0, eq)
      inline = token.slice(eq + 1)
    }
    if (seen.has(name)) throw new CliError(`duplicate flag ${name}`)
    seen.add(name)
    if (name === '--list') {
      if (inline !== undefined) throw new CliError('--list does not take a value')
      parsed.list = true
      continue
    }
    if (
      name !== '--scenario' &&
      name !== '--seed' &&
      name !== '--runs' &&
      name !== '--matrix' &&
      name !== '--expedition' &&
      name !== '--classes' &&
      name !== '--elites' &&
      name !== '--tiers' &&
      name !== '--modes' &&
      name !== '--fights' &&
      name !== '--races' &&
      name !== '--bosses' &&
      name !== '--ranks' &&
      name !== '--growth' &&
      name !== '--levels' &&
      name !== '--variants' &&
      name !== '--jobs'
    ) {
      throw new CliError(`unknown argument ${JSON.stringify(token)}`)
    }
    let value = inline
    if (value === undefined) {
      const next = argv[index + 1]
      if (next === undefined || next.startsWith('--')) {
        throw new CliError(`${name} requires a value`)
      }
      value = next
      index += 1
    }
    if (value.length === 0) throw new CliError(`${name} requires a value`)
    if (name === '--scenario') parsed.scenario = value
    else if (name === '--seed') parsed.seed = value
    else if (name === '--runs') parsed.runs = value
    else if (name === '--expedition') parsed.expedition = value
    else if (name === '--classes') parsed.classes = value
    else if (name === '--elites') parsed.elites = value
    else if (name === '--tiers') parsed.tiers = value
    else if (name === '--modes') parsed.modes = value
    else if (name === '--fights') parsed.fights = value
    else if (name === '--races') parsed.races = value
    else if (name === '--bosses') parsed.bosses = value
    else if (name === '--ranks') parsed.ranks = value
    else if (name === '--growth') parsed.growth = value
    else if (name === '--levels') parsed.levels = value
    else if (name === '--variants') parsed.variants = value
    else if (name === '--jobs') parsed.jobs = value
    else parsed.matrix = value
  }
  return parsed
}

/** `boss=growth,...` for `--matrix crowned`. */
function parseGrowth(token: string): CrownedGrowth {
  const growth: CrownedGrowth = {}
  for (const part of token.split(',')) {
    const [id, value, ...rest] = part.split('=')
    const boss = ASCENT_BOSS_IDS.find((entry) => entry === id)
    const factor = Number(value)
    if (boss === undefined || rest.length > 0 || !(factor >= 1)) {
      throw new CliError(`--growth takes boss=number (at least 1) pairs, received ${JSON.stringify(part)}`)
    }
    growth[boss] = factor
  }
  return growth
}

function parseSeed(token: string): number {
  if (!/^[+-]?\d+$/.test(token)) {
    throw new CliError(`seed must be an integer, received ${JSON.stringify(token)}`)
  }
  const seed = Number(token)
  if (!Number.isSafeInteger(seed) || seed < SEED_MIN || seed > SEED_MAX) {
    throw new CliError(
      `seed must be an integer from ${SEED_MIN} through ${SEED_MAX}, received ${JSON.stringify(token)}`,
    )
  }
  return seed
}

function parseRuns(token: string): number {
  if (!/^[+-]?\d+$/.test(token)) {
    throw new CliError(`runs must be an integer of at least 1, received ${JSON.stringify(token)}`)
  }
  const runs = Number(token)
  if (!Number.isSafeInteger(runs) || runs < 1) {
    throw new CliError(`runs must be an integer of at least 1, received ${JSON.stringify(token)}`)
  }
  if (runs > MAX_BATCH_RUNS) {
    throw new CliError(`runs must be an integer of at most ${MAX_BATCH_RUNS}, received ${runs}`)
  }
  return runs
}

function parseJobs(token: string | undefined): number {
  if (token === undefined) return 1
  const jobs = Number(token)
  if (!/^\d+$/.test(token) || !Number.isSafeInteger(jobs) || jobs < 1) {
    throw new CliError(`jobs must be an integer of at least 1, received ${JSON.stringify(token)}`)
  }
  return jobs
}

function parseList<T extends string>(flag: string, token: string | undefined, valid: readonly T[]): T[] | undefined {
  if (token === undefined) return undefined
  const items = token.split(',')
  for (const item of items) {
    if (!(valid as readonly string[]).includes(item)) {
      throw new CliError(`unknown ${flag} value ${JSON.stringify(item)}
valid values: ${valid.join(', ')}`)
    }
  }
  return items as T[]
}

/** The optional row filter of `--matrix elites`: `--classes`, `--elites`, `--tiers`, `--modes` (comma lists). Any filter drops the diagnostic rows. */
function parseElitesFilter(args: ParsedArgs): EliteFilter {
  const filter: EliteFilter = {}
  const classes = parseList('--classes', args.classes, HERO_CLASSES)
  const elites = parseList('--elites', args.elites, ELITE_IDS)
  const tiers = parseList('--tiers', args.tiers, [...new Set(ELITE_CELLS.map((cell) => cell.tier))])
  const modes = parseList('--modes', args.modes, ELITE_MODES)
  if (classes !== undefined) filter.classes = classes
  if (elites !== undefined) filter.elites = elites
  if (tiers !== undefined) filter.tiers = tiers
  if (modes !== undefined) filter.modes = modes
  if (Object.keys(filter).length > 0) filter.noDiagnostic = true
  return filter
}

function formatOutcome(state: CombatState): string {
  let durationMs: number | undefined
  for (let index = state.log.length - 1; index >= 0; index -= 1) {
    const event = state.log[index]
    if (event !== undefined && event.type === 'encounterEnd') {
      durationMs = event.timeMs
      break
    }
  }
  if (durationMs === undefined) {
    throw new Error(`combat ended without an encounter log, outcome ${state.outcome}`)
  }
  if (state.outcome === 'ongoing') throw new Error('combat is still ongoing')
  return `[sim] outcome ${state.outcome} durationMs ${durationMs}`
}

function printSingle(scenarioId: string, seed: number): void {
  console.log(`[sim] scenario ${scenarioId} seed ${seed} STEP_MS ${STEP_MS}`)
  const state = runScenario(scenarioId, seed)
  for (const event of state.log) console.log(formatEvent(event))
  console.log(formatOutcome(state))
}

function printSummary(summary: BatchSummary): void {
  console.log(
    `[sim] scenario ${summary.scenarioId} seed ${summary.baseSeed} runs ${summary.runs} STEP_MS ${STEP_MS}`,
  )
  console.log(`[sim] winRate ${summary.winRate}`)
  console.log(`[sim] durationMeanMs ${summary.durationMeanMs}`)
  console.log(`[sim] durationP10Ms ${summary.durationP10Ms}`)
  console.log(`[sim] durationP50Ms ${summary.durationP50Ms}`)
  console.log(`[sim] durationP90Ms ${summary.durationP90Ms}`)
  console.log(`[sim] meanHeroHpLostPercent ${summary.meanHeroHpLostPercent}`)
  console.log(`[sim] timeouts ${summary.timeouts}`)
}

function printTiming(runs: number, elapsedMs: number): void {
  const seconds = elapsedMs / 1000
  const rate = seconds === 0 ? Number.POSITIVE_INFINITY : runs / seconds
  console.log(`[sim] ${rate.toFixed(2)} runs/sec`)
}

function validScenarios(): string {
  return scenarioIds().join(', ')
}

function writeReferenceCsv(csv: string): void {
  mkdirSync(dirname(REFERENCE_CSV_PATH), { recursive: true })
  writeFileSync(REFERENCE_CSV_PATH, csv, 'utf8')
}

function formatLoot(stacks: readonly { materialId: string; quantity: number }[]): string {
  if (stacks.length === 0) return 'none'
  return stacks.map((stack) => `${stack.materialId} ${stack.quantity}`).join(' ')
}

function countOutcomes(history: readonly ExpeditionEncounterRecord[], outcome: ExpeditionEncounterRecord['outcome']): number {
  let count = 0
  for (const entry of history) {
    if (entry.outcome === outcome) count += 1
  }
  return count
}

function printExpedition(args: ParsedArgs): void {
  if (args.expedition === undefined) throw new CliError('missing --expedition')
  if (!isExpeditionId(args.expedition)) {
    throw new CliError(`unknown expedition '${args.expedition}'\nvalid expeditions: ${EXPEDITION_IDS.join(', ')}`)
  }
  if (args.seed === undefined) throw new CliError('missing --seed')
  const seed = parseSeed(args.seed)
  console.log(`[sim] expedition ${args.expedition} seed ${seed} STEP_MS ${STEP_MS}`)
  const started = performance.now()
  const state = runExpedition(
    createExpedition(routeBlueprint(args.expedition), seed),
    gameDefs(),
    routeFightCount(args.expedition, HARNESS_EXPEDITION_ENCOUNTERS),
    HARNESS_LIMIT_MS,
  )
  const elapsedMs = performance.now() - started
  for (const entry of state.history) {
    console.log(
      `[sim] encounter ${entry.index} id ${entry.encounterId} combatSeed ${entry.seed} outcome ${entry.outcome} durationMs ${entry.durationMs}`,
    )
  }
  for (const event of state.escapeLog) console.log(formatEvent(event))
  const encounters = state.history.length
  const victories = countOutcomes(state.history, 'victory')
  const defeats = countOutcomes(state.history, 'defeat')
  const timeouts = countOutcomes(state.history, 'timeout')
  const retreats = countOutcomes(state.history, 'retreat')
  console.log(
    `[sim] summary encounters ${encounters} victories ${victories} defeats ${defeats} timeouts ${timeouts} retreats ${retreats} momentum ${state.momentum} unsecured ${formatLoot(state.unsecured)} secured ${formatLoot(state.secured)} overflow ${state.overflow}`,
  )
  if (state.outcome === 'defeat') {
    const durability = state.equipment
      .map((entry) => `${entry.slot}:${entry.durability}/${entry.maxDurability}`)
      .join(' ')
    console.log(
      `[sim] defeat carriedGold ${state.carriedGold} depositedGold ${state.depositedGold} debt ${state.debt} recoveryMs ${state.recoveryMs} bossLoss ${state.bossLossThisLife} durability ${durability}`,
    )
  }
  printTiming(encounters, elapsedMs)
}

async function printMatrix(args: ParsedArgs): Promise<void> {
  if (args.matrix !== 'reference' && args.matrix !== 'combos' && args.matrix !== 'built' && args.matrix !== 'telegraph' && args.matrix !== 'warden' && args.matrix !== 'causeway' && args.matrix !== 'hollows' && args.matrix !== 'cinder' && args.matrix !== 'barrens' && args.matrix !== 'elites' && args.matrix !== 'pack' && args.matrix !== 'slots' && args.matrix !== 'modded' && args.matrix !== 'free' && args.matrix !== 'toxic' && args.matrix !== 'late' && args.matrix !== 'uniques' && args.matrix !== 'capstone' && args.matrix !== 'races' && args.matrix !== 'reach' && args.matrix !== 'deep' && args.matrix !== 'assize' && args.matrix !== 'ascent' && args.matrix !== 'roots' && args.matrix !== 'crowned' && args.matrix !== 'named' && args.matrix !== 'evertend') {
    throw new CliError(`unknown matrix '${args.matrix ?? ''}'\nvalid matrices: reference, combos, built, telegraph, warden, causeway, hollows, cinder, barrens, elites, pack, slots, modded, free, toxic, late, uniques, capstone, races, reach, deep, assize, ascent, roots, crowned, named, evertend`)
  }
  if (args.seed === undefined) throw new CliError('missing --seed')
  if (args.runs === undefined) throw new CliError('matrix requires --runs')
  const seed = parseSeed(args.seed)
  const runs = parseRuns(args.runs)
  const jobs = parseJobs(args.jobs)
  const compute = <T>(matrix: () => T): Promise<T> => runWithJobs(jobs, new URL(import.meta.url), process.argv.slice(2), matrix)
  if (args.matrix === 'built') {
    console.log(`[sim] matrix built seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runBuiltMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatBuiltTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'telegraph') {
    console.log(`[sim] matrix telegraph seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runTelegraphMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatTelegraphTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'elites') {
    console.log(`[sim] matrix elites seed ${seed} runs ${runs}`)
    const filter = parseElitesFilter(args)
    const started = performance.now()
    const rows = await compute(() => runElitesMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatElitesTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'toxic') {
    console.log(`[sim] matrix toxic seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runToxicMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatToxicTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'slots') {
    console.log(`[sim] matrix slots seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runSlotsMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatSlotsTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'pack') {
    console.log(`[sim] matrix pack seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runPackMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatPackTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'late') {
    console.log(`[sim] matrix late seed ${seed} runs ${runs}`)
    const classes = parseList('--classes', args.classes, HERO_CLASSES)
    const only = parseList('--tiers', args.tiers, LATE_IDS)
    const started = performance.now()
    const rows = await compute(() => runLateMatrix(seed, runs, classes, only))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatLateTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'uniques') {
    console.log(`[sim] matrix uniques seed ${seed} runs ${runs}`)
    const classes = parseList('--classes', args.classes, HERO_CLASSES)
    const only = parseList('--tiers', args.tiers, UNIQUE_MATRIX_IDS)
    const started = performance.now()
    const rows = await compute(() => runUniquesMatrix(seed, runs, classes, only))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatUniquesTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'capstone') {
    console.log(`[sim] matrix capstone seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.tiers === undefined ? {} : { tiers: parseList('--tiers', args.tiers, CAPSTONE_TIER_IDS) }),
      ...(args.modes === undefined ? {} : { modes: parseList('--modes', args.modes, CAPSTONE_MODES) }),
    }
    const started = performance.now()
    const rows = await compute(() => runCapstoneMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatCapstoneTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'races') {
    console.log(`[sim] matrix races seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.races === undefined ? {} : { races: parseList('--races', args.races, HERO_RACES) }),
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.bosses === undefined ? {} : { bosses: parseList('--bosses', args.bosses, RACE_BOSSES) }),
      ...(args.variants === undefined ? {} : { variants: parseList('--variants', args.variants, RACE_VARIANTS) }),
    }
    const started = performance.now()
    const rows = await compute(() => runRaceMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatRaceTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'reach') {
    console.log(`[sim] matrix reach seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.tiers === undefined ? {} : { tiers: parseList('--tiers', args.tiers, REACH_TIER_IDS) }),
      ...(args.fights === undefined ? {} : { fights: parseList('--fights', args.fights, REACH_FIGHT_IDS) }),
      ...(args.modes === undefined ? {} : { modes: parseList('--modes', args.modes, REACH_MODES) }),
    }
    const started = performance.now()
    const rows = await compute(() => runReachMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatReachTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'deep') {
    console.log(`[sim] matrix deep seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.tiers === undefined ? {} : { tiers: parseList('--tiers', args.tiers, DEEP_TIER_IDS) }),
      ...(args.fights === undefined ? {} : { fights: parseList('--fights', args.fights, DEEP_FIGHT_IDS) }),
      ...(args.modes === undefined ? {} : { modes: parseList('--modes', args.modes, DEEP_MODES) }),
    }
    const started = performance.now()
    const rows = await compute(() => runDeepMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatDeepTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'evertend') {
    console.log(`[sim] matrix evertend seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.fights === undefined ? {} : { fights: parseList('--fights', args.fights, EVERTEND_FIGHT_IDS) }),
      ...(args.modes === undefined ? {} : { rules: parseList('--modes', args.modes, EVERTEND_RULES) }),
      ...(args.levels === undefined ? {} : { levels: args.levels.split(',').map(Number) }),
    }
    const started = performance.now()
    const rows = await compute(() => runEvertendMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatEvertendTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }

  if (args.matrix === 'assize') {
    console.log(`[sim] matrix assize seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.tiers === undefined ? {} : { tiers: parseList('--tiers', args.tiers, ASSIZE_TIER_IDS) }),
      ...(args.fights === undefined ? {} : { fights: parseList('--fights', args.fights, ASSIZE_FIGHT_IDS) }),
      ...(args.modes === undefined ? {} : { modes: parseList('--modes', args.modes, ASSIZE_MODES) }),
    }
    const started = performance.now()
    const rows = await compute(() => runAssizeMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatAssizeTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'ascent') {
    console.log(`[sim] matrix ascent seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.modes === undefined ? {} : { parts: parseList('--modes', args.modes, ASCENT_PARTS) }),
      ...(args.variants === undefined ? {} : { builds: parseList('--variants', args.variants, ASCENT_BUILD_IDS) }),
      ...(args.bosses === undefined ? {} : { bosses: parseList('--bosses', args.bosses, ASCENT_BOSS_IDS) }),
    }
    const started = performance.now()
    const rows = await compute(() => runAscentMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatAscentTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'roots') {
    console.log(`[sim] matrix roots seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.modes === undefined ? {} : { parts: parseList('--modes', args.modes, ROOTS_PARTS) }),
      ...(args.variants === undefined ? {} : { builds: args.variants.split(',') }),
    }
    const started = performance.now()
    const rows = await compute(() => runRootsMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatRootsTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'crowned') {
    console.log(`[sim] matrix crowned seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.modes === undefined ? {} : { parts: parseList('--modes', args.modes, CROWNED_PARTS) }),
      ...(args.variants === undefined ? {} : { builds: args.variants.split(',') }),
      ...(args.bosses === undefined ? {} : { bosses: parseList('--bosses', args.bosses, ASCENT_BOSS_IDS) }),
      ...(args.tiers === undefined ? {} : { levels: args.tiers.split(',').map(Number) }),
      ...(args.ranks === undefined ? {} : { ranks: args.ranks.split(',').map(Number) }),
      ...(args.growth === undefined ? {} : { growth: parseGrowth(args.growth) }),
    }
    const started = performance.now()
    const rows = await compute(() => runCrownedMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatCrownedTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'named') {
    console.log(`[sim] matrix named seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.bosses === undefined ? {} : { bosses: parseList('--bosses', args.bosses, ASCENT_BOSS_IDS) }),
      ...(args.ranks === undefined ? {} : { ranks: args.ranks.split(',').map(Number) }),
      ...(args.tiers === undefined ? {} : { levels: args.tiers.split(',').map(Number) }),
      ...(args.variants === undefined ? {} : { twists: args.variants.split(',') }),
    }
    const started = performance.now()
    const rows = await compute(() => runNamedMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatNamedTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'barrens') {
    console.log(`[sim] matrix barrens seed ${seed} runs ${runs}`)
    const filter = {
      ...(args.classes === undefined ? {} : { classes: parseList('--classes', args.classes, HERO_CLASSES) }),
      ...(args.tiers === undefined ? {} : { tiers: parseList('--tiers', args.tiers, BARRENS_TIER_IDS) }),
      ...(args.fights === undefined ? {} : { fights: parseList('--fights', args.fights, BARRENS_FIGHT_IDS) }),
      ...(args.modes === undefined ? {} : { modes: parseList('--modes', args.modes, BARRENS_MODES) }),
    }
    const started = performance.now()
    const rows = await compute(() => runBarrensMatrix(seed, runs, filter))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatBarrensTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'cinder') {
    console.log(`[sim] matrix cinder seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runCinderMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatCinderTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'hollows') {
    console.log(`[sim] matrix hollows seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runHollowsMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatHollowsTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'free') {
    console.log(`[sim] matrix free seed ${seed} runs ${runs}`)
    const started = performance.now()
    const only = process.env.FREE_LEVELS?.split(',').map(Number).filter((n) => Number.isInteger(n))
    const rows = await compute(() => runFreeMatrix(seed, runs, only === undefined || only.length === 0 ? undefined : only, process.env.FREE_HARD === '1'))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatFreeCsv(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'modded') {
    console.log(`[sim] matrix modded seed ${seed} runs ${runs} report reports/modded-seed${seed}.csv`)
    const started = performance.now()
    const report = await compute(() => runModdedMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    writeModdedCsv(resolve(RPG_ROOT, 'reports', `modded-seed${seed}.csv`), formatModdedCsv(report))
    process.stdout.write(formatModdedTable(report))
    printTiming(report.rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'causeway') {
    console.log(`[sim] matrix causeway seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runCausewayMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatCausewayTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'warden') {
    console.log(`[sim] matrix warden seed ${seed} runs ${runs}`)
    const started = performance.now()
    const rows = await compute(() => runWardenMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    process.stdout.write(formatWardenTable(rows))
    printTiming(rows.length * runs, elapsedMs)
    return
  }
  if (args.matrix === 'combos') {
    console.log(`[sim] matrix combos seed ${seed} runs ${runs}`)
    const started = performance.now()
    const report = await compute(() => runComboMatrix(seed, runs))
    const elapsedMs = performance.now() - started
    console.log(`[sim] matrix combos pairs ${report.pairs} runs ${report.runs} errors ${report.errors}`)
    printTiming(report.pairs * runs, elapsedMs)
    if (report.errors > 0) throw new CliError(`matrix combos finished with ${report.errors} errors`)
    return
  }
  console.log(
    `[sim] matrix ${args.matrix} seed ${seed} runs ${runs} report reports/2026-10-23-reference.csv`,
  )
  const started = performance.now()
  const report = await compute(() => runReferenceMatrix(seed, runs))
  const elapsedMs = performance.now() - started
  const csv = formatMatrixCsv(report)
  writeReferenceCsv(csv)
  process.stdout.write(csv)
  printTiming(report.rows.length * runs, elapsedMs)
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.list) {
    console.log('[sim] scenarios')
    for (const id of scenarioIds()) console.log(id)
    return
  }
  if (args.expedition !== undefined) {
    if (args.matrix !== undefined || args.scenario !== undefined) {
      throw new CliError('choose one of --expedition, --matrix, or --scenario')
    }
    if (args.runs !== undefined) throw new CliError('--expedition does not take --runs')
    if (args.jobs !== undefined) throw new CliError('--jobs needs --matrix')
    printExpedition(args)
    return
  }
  if (args.matrix !== undefined && args.scenario !== undefined) {
    throw new CliError('choose either --matrix or --scenario')
  }
  if (args.jobs !== undefined && args.matrix === undefined) throw new CliError('--jobs needs --matrix')
  if (args.matrix !== undefined) {
    await printMatrix(args)
    return
  }
  if (args.scenario === undefined) {
    throw new CliError(`missing --scenario\nvalid scenarios: ${validScenarios()}`)
  }
  if (!scenarioIds().includes(args.scenario)) {
    throw new CliError(`unknown scenario '${args.scenario}'\nvalid scenarios: ${validScenarios()}`)
  }
  if (args.seed === undefined) {
    throw new CliError('missing --seed')
  }
  const seed = parseSeed(args.seed)
  if (args.runs === undefined) {
    printSingle(args.scenario, seed)
    return
  }
  const runs = parseRuns(args.runs)
  const started = performance.now()
  const summary = runBatch(args.scenario, seed, runs)
  const elapsedMs = performance.now() - started
  printSummary(summary)
  printTiming(runs, elapsedMs)
}

try {
  await main()
} catch (error) {
  if (error instanceof ShardDone) {
    // A --jobs worker: its cells are posted, the main thread does the rest.
  } else if (error instanceof CliError) {
    console.error(error.message)
    process.exitCode = 1
  } else {
    throw error
  }
}
