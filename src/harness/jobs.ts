/** `--jobs`: run a matrix command in several worker threads, one table cell at a time (see shard.ts). */
import { availableParallelism } from 'node:os'
import { parentPort, Worker, workerData } from 'node:worker_threads'

import { claimCells, replayCells, type CellResult } from './shard.ts'

/** Key of the shared cell counter in `workerData`; only our own workers carry it. */
const COUNTER_KEY = 'matrixCellCounter'

/** Thrown in a worker once its cells are posted, so the command stops before printing or writing anything. */
export class ShardDone extends Error {}

function ownCounter(): Int32Array | null {
  const data = workerData as { [COUNTER_KEY]?: unknown } | null | undefined
  const buffer = data?.[COUNTER_KEY]
  return buffer instanceof SharedArrayBuffer ? new Int32Array(buffer) : null
}

function runWorker(entry: URL, argv: string[], counter: SharedArrayBuffer, workers: Worker[]): Promise<CellResult[]> {
  return new Promise((resolve, reject) => {
    // stdout and stderr are captured and dropped: only the main thread prints.
    const worker = new Worker(entry, { argv, workerData: { [COUNTER_KEY]: counter }, stdout: true, stderr: true })
    workers.push(worker)
    worker.stdout.resume()
    worker.stderr.resume()
    let results: CellResult[] | null = null
    worker.on('message', (message: CellResult[]) => {
      results = message
    })
    worker.on('error', reject)
    worker.on('exit', (code) => {
      if (results !== null) resolve(results)
      else reject(new Error(`matrix worker stopped with code ${code} before returning its cells`))
    })
  })
}

/** The machine is shared, so a run never takes more than half of its threads (but may always use 2). */
export const MAX_JOBS = Math.max(2, Math.floor(availableParallelism() / 2))

/**
 * Run `matrix` with `jobs` workers (at most `MAX_JOBS`). `entry` and `argv` start this same
 * command again in each worker, where this function computes cells and throws `ShardDone`.
 * With 1 job the matrix just runs here.
 */
export async function runWithJobs<T>(jobs: number, entry: URL, argv: string[], matrix: () => T): Promise<T> {
  const shared = ownCounter()
  if (shared !== null) {
    parentPort?.postMessage(claimCells(shared, matrix))
    throw new ShardDone()
  }
  const count = Math.min(jobs, MAX_JOBS)
  if (count <= 1) return matrix()
  const counter = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)
  const workers: Worker[] = []
  try {
    const parts = await Promise.all(Array.from({ length: count }, () => runWorker(entry, argv, counter, workers)))
    return replayCells(parts.flat(), matrix)
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()))
  }
}
