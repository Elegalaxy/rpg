/**
 * Splits a matrix across worker threads by cell (`--jobs`).
 *
 * A matrix wraps the work of one table cell in `matrixCell()`. Without a shard context that just runs it.
 * With `--jobs`, every worker walks the same loops and takes the next free cell from a shared counter,
 * then the main thread walks them once more and `matrixCell()` hands back the workers' results in loop order.
 * A cell must depend only on the matrix arguments, never on another cell, and return plain data.
 */

export type CellResult = [index: number, value: unknown]

type ShardContext =
  | { kind: 'claim'; counter: Int32Array; ticket: number; index: number; done: CellResult[] }
  | { kind: 'replay'; results: ReadonlyMap<number, unknown>; index: number }

let context: ShardContext | null = null

function takeTicket(counter: Int32Array): number {
  return Atomics.add(counter, 0, 1)
}

/** In a worker the result of a cell another worker took is `undefined`; the worker discards the matrix it builds. */
export function matrixCell<T>(compute: () => T): T {
  if (context === null) return compute()
  const index = context.index
  context.index += 1
  if (context.kind === 'replay') {
    if (!context.results.has(index)) throw new Error(`no worker computed matrix cell ${index}`)
    return context.results.get(index) as T
  }
  if (index !== context.ticket) return undefined as T
  const value = compute()
  context.done.push([index, value])
  context.ticket = takeTicket(context.counter)
  return value
}

/** Run `matrix` in a worker: compute only the cells this worker takes from `counter`. */
export function claimCells(counter: Int32Array, matrix: () => unknown): CellResult[] {
  const done: CellResult[] = []
  context = { kind: 'claim', counter, ticket: takeTicket(counter), index: 0, done }
  try {
    matrix()
  } finally {
    context = null
  }
  return done
}

/** Run `matrix` with every cell already computed, so it builds the same report as a serial run. */
export function replayCells<T>(results: readonly CellResult[], matrix: () => T): T {
  const replay: ShardContext = { kind: 'replay', results: new Map(results), index: 0 }
  context = replay
  try {
    const report = matrix()
    if (replay.index !== results.length) {
      throw new Error(`matrix has ${replay.index} cells but the workers computed ${results.length}`)
    }
    return report
  } finally {
    context = null
  }
}
