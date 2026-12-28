/**
 * Saved guard baselines: record the harness outputs of a tree once, then compare later trees against them.
 *
 *   npm run guard -- record  [--runs 5] [--jobs 1] [--filter a,b] [--dir path]
 *   npm run guard -- compare [--runs 5] [--jobs 1] [--filter a,b] [--dir path] [--base commit]
 *
 * See "Guard policy" in doc/GAME_DESIGN.md.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism, constants, setPriority } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

import { compareOutput } from './guard-compare.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLI = join(ROOT, 'src', 'harness', 'cli.ts')
const WATCH = pathToFileURL(join(ROOT, 'tools', 'guard-watch.mjs')).href
const EXPEDITION_SEEDS = [1, 2, 3, 4, 5]
/** Lines shown per differing output. */
const SHOWN = 10

type Task = { name: string; args: string[] }
type Manifest = { commit: string; runs: number; recordedAt: string; outputs: string[] }
type Ran = { code: number | null; stdout: string; stderr: string }

const children = new Set<ChildProcess>()

function killChildren(): void {
  for (const child of children) child.kill()
}

process.on('exit', killChildren)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) {
  process.on(signal, () => {
    console.error(`[guard] stopped by ${signal}`)
    process.exit(130)
  })
}

function lowPriority(pid: number): void {
  try {
    setPriority(pid, constants.priority.PRIORITY_BELOW_NORMAL)
  } catch {
    // The process already ended.
  }
}

function harness(args: readonly string[]): Promise<Ran> {
  return new Promise((done, fail) => {
    const env: NodeJS.ProcessEnv = { ...process.env, GUARD_PARENT_PID: String(process.pid) }
    delete env.FREE_LEVELS
    delete env.FREE_HARD
    const child = spawn(process.execPath, ['--import', WATCH, '--import', 'tsx', CLI, ...args], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    children.add(child)
    if (child.pid !== undefined) lowPriority(child.pid)
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk))
    child.on('error', fail)
    child.on('close', (code) => {
      children.delete(child)
      done({ code, stdout, stderr })
    })
  })
}

/** The ids the CLI itself lists, so that new matrices, scenarios and expeditions are picked up without an edit here. */
async function listIds(args: string[], label: string): Promise<string[]> {
  const { stderr } = await harness(args)
  const line = stderr.split('\n').find((entry) => entry.startsWith(`valid ${label}: `))
  if (line === undefined) throw new Error(`cannot read the ${label} from the harness CLI:\n${stderr}`)
  return line.slice(`valid ${label}: `.length).trim().split(', ')
}

async function allTasks(runs: number): Promise<Task[]> {
  const listed = await harness(['--list'])
  if (listed.code !== 0) throw new Error(`harness --list failed:\n${listed.stderr}`)
  const scenarios = listed.stdout.split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('[sim]'))
  const expeditions = await listIds(['--expedition', '?', '--seed', '1'], 'expeditions')
  const matrices = await listIds(['--matrix', '?'], 'matrices')
  return [
    ...scenarios.map((id) => ({ name: `scenario-${id}`, args: ['--scenario', id, '--seed', '1'] })),
    ...expeditions.flatMap((id) =>
      EXPEDITION_SEEDS.map((seed) => ({ name: `expedition-${id}-s${seed}`, args: ['--expedition', id, '--seed', String(seed)] })),
    ),
    ...matrices.map((id) => ({ name: `matrix-${id}`, args: ['--matrix', id, '--seed', '1', '--runs', String(runs)] })),
  ]
}

function git(args: string[]): string {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function head(): string {
  return git(['rev-parse', '--short=12', 'HEAD'])
}

/** Uncommitted changes that can move harness output (line-ending-only changes do not count). */
function sourceDirty(): boolean {
  const paths = ['--', 'src', 'package-lock.json']
  return git(['diff', '--ignore-space-at-eol', '--stat', 'HEAD', ...paths]) !== '' || git(['ls-files', '--others', '--exclude-standard', ...paths]) !== ''
}

/** In the main checkout, so that removing a worktree does not remove the baselines. */
function defaultDir(): string {
  return join(dirname(resolve(ROOT, git(['rev-parse', '--git-common-dir']))), 'guard-baselines')
}

function outputPath(folder: string, name: string): string {
  return join(folder, `${name}.txt`)
}

/** Written under a temporary name first, so a stopped run never leaves a half file that resume would keep. */
function save(path: string, text: string): void {
  writeFileSync(`${path}.tmp`, text, 'utf8')
  renameSync(`${path}.tmp`, path)
}

function readManifest(folder: string): Manifest | null {
  const path = join(folder, 'manifest.json')
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Manifest) : null
}

/** Scenarios and expeditions run `jobs` at a time; matrices run one at a time with `--jobs` worker threads. */
async function runTasks(tasks: readonly Task[], jobs: number, handle: (task: Task, ran: Ran) => void): Promise<void> {
  let done = 0
  const run = async (task: Task, extra: string[]): Promise<void> => {
    const started = Date.now()
    const ran = await harness([...task.args, ...extra])
    handle(task, ran)
    done += 1
    console.log(`[guard] ${done}/${tasks.length} ${task.name} ${((Date.now() - started) / 1000).toFixed(1)}s`)
  }
  const queue = tasks.filter((task) => !task.name.startsWith('matrix-'))
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let task = queue.shift(); task !== undefined; task = queue.shift()) await run(task, [])
    }),
  )
  for (const task of tasks.filter((entry) => entry.name.startsWith('matrix-'))) {
    await run(task, jobs > 1 ? ['--jobs', String(jobs)] : [])
  }
}

function positive(flag: string, value: string): number {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${flag} must be an integer of at least 1`)
  return number
}

function selected(tasks: readonly Task[], filter: string | undefined): Task[] {
  if (filter === undefined) return [...tasks]
  const parts = filter.split(',').filter((part) => part !== '')
  return tasks.filter((task) => parts.some((part) => task.name.includes(part)))
}

async function record(dir: string, runs: number, jobs: number, filter: string | undefined): Promise<number> {
  if (sourceDirty()) throw new Error('src or package-lock.json has uncommitted changes: a baseline is keyed by commit, so commit or stash first')
  const commit = head()
  const folder = join(dir, `${commit}-x${runs}`)
  const tasks = await allTasks(runs)
  mkdirSync(folder, { recursive: true })
  const manifest: Manifest = { commit, runs, recordedAt: new Date().toISOString(), outputs: tasks.map((task) => task.name) }
  save(join(folder, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const wanted = selected(tasks, filter)
  const todo = wanted.filter((task) => !existsSync(outputPath(folder, task.name)))
  console.log(`[guard] record ${commit} x${runs}: ${todo.length} to run, ${wanted.length - todo.length} already saved, in ${folder}`)
  if (wanted.length === 0) throw new Error('the filter matches no output')
  const failed: string[] = []
  await runTasks(todo, jobs, (task, ran) => {
    if (head() !== commit || sourceDirty()) throw new Error('the tree changed while recording; nothing more is saved')
    if (ran.code !== 0) {
      failed.push(task.name)
      console.error(`[guard] ${task.name} failed (exit ${ran.code}):\n${ran.stderr}`)
      return
    }
    save(outputPath(folder, task.name), ran.stdout)
  })
  const saved = readdirSync(folder).filter((file) => file.endsWith('.txt')).length
  console.log(`[guard] ${saved} of ${tasks.length} outputs saved, ${failed.length} failed`)
  return failed.length === 0 ? 0 : 1
}

function findBaseline(dir: string, runs: number, base: string | undefined): { folder: string; manifest: Manifest } {
  const found = (existsSync(dir) ? readdirSync(dir) : [])
    .map((entry) => ({ folder: join(dir, entry), manifest: readManifest(join(dir, entry)) }))
    .flatMap(({ folder, manifest }) => (manifest === null ? [] : [{ folder, manifest }]))
    .filter(({ manifest }) => manifest.runs === runs)
  const wanted = base === undefined ? undefined : git(['rev-parse', '--short=12', base])
  const matches = found
    .filter(({ manifest }) => wanted === undefined || manifest.commit === wanted)
    .sort((a, b) => b.manifest.recordedAt.localeCompare(a.manifest.recordedAt))
  const [newest] = matches
  if (newest === undefined) throw new Error(`no x${runs} baseline${base === undefined ? '' : ` for ${base}`} in ${dir}`)
  return newest
}

function printList(title: string, lines: readonly string[]): void {
  if (lines.length === 0) return
  console.log(`[guard] ${title}:`)
  for (const line of lines) console.log(`  ${line}`)
}

async function compare(dir: string, runs: number, jobs: number, filter: string | undefined, base: string | undefined): Promise<number> {
  const { folder, manifest } = findBaseline(dir, runs, base)
  console.log(`[guard] compare ${head()}${sourceDirty() ? ' (with uncommitted changes)' : ''} against ${manifest.commit} x${runs} in ${folder}`)
  const tasks = await allTasks(runs)
  const known = new Set(manifest.outputs)
  const current = new Map(tasks.map((task) => [task.name, task]))
  const wanted = selected(manifest.outputs.map((name) => ({ name, args: [] })), filter).map((task) => task.name)
  const fresh = selected(tasks, filter).filter((task) => !known.has(task.name)).map((task) => task.name)
  const gone = wanted.filter((name) => !current.has(name))
  const unsaved = wanted.filter((name) => current.has(name) && !existsSync(outputPath(folder, name)))
  const todo = wanted.flatMap((name) => {
    const task = current.get(name)
    return task !== undefined && existsSync(outputPath(folder, name)) ? [task] : []
  })
  const differing: string[] = []
  const appended: string[] = []
  await runTasks(todo, jobs, (task, ran) => {
    if (ran.code !== 0) {
      differing.push(task.name)
      console.error(`[guard] ${task.name} failed (exit ${ran.code}):\n${ran.stderr}`)
      return
    }
    const { changed, added } = compareOutput(task.name, readFileSync(outputPath(folder, task.name), 'utf8'), ran.stdout)
    if (added.length > 0) appended.push(`${task.name}: ${added.length} new, first ${added[0]}`)
    if (changed.length === 0) return
    differing.push(task.name)
    printList(`DIFFERENT ${task.name} (${changed.length})`, changed.slice(0, SHOWN))
  })
  printList('outputs not in the baseline (not run, not a failure)', fresh)
  printList('new cells in old matrices (not a failure)', appended)
  printList('MISSING from this tree', gone)
  printList('MISSING from the baseline (not recorded)', unsaved)
  printList('DIFFERENT outputs', differing)
  console.log(`[guard] compared ${todo.length}, different ${differing.length}, missing ${gone.length + unsaved.length}, not in baseline ${fresh.length}`)
  if (todo.length === 0) console.error('[guard] nothing was compared')
  return todo.length > 0 && differing.length + gone.length + unsaved.length === 0 ? 0 : 1
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      runs: { type: 'string', default: '5' },
      jobs: { type: 'string', default: '1' },
      filter: { type: 'string' },
      dir: { type: 'string' },
      base: { type: 'string' },
    },
  })
  const [command, ...rest] = positionals
  if ((command !== 'record' && command !== 'compare') || rest.length > 0) {
    throw new Error('usage: guard record|compare [--runs n] [--jobs n] [--filter a,b] [--dir path] [--base commit]')
  }
  lowPriority(0)
  const runs = positive('--runs', values.runs)
  // Same cap as the harness's own --jobs: the machine is shared.
  const jobs = Math.min(positive('--jobs', values.jobs), Math.max(2, Math.floor(availableParallelism() / 2)))
  const dir = values.dir === undefined ? defaultDir() : resolve(values.dir)
  return command === 'record' ? record(dir, runs, jobs, values.filter) : compare(dir, runs, jobs, values.filter, values.base)
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(`[guard] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
