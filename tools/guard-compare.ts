/**
 * Compare logic of the guard tool (guard.ts). Pure text functions.
 *
 * Matrix outputs are compared cell by cell, so that a cell appended inside an old matrix (a new row, or a new
 * `| fight` column on an old row) is reported as added and does not make the old cells read as changed.
 * Scenario and expedition outputs are compared line by line: any change there is a difference.
 */

const TIMING_LINE = /^\[sim\] \S+ runs\/sec$/

/** Output lines without timing lines, carriage returns or the trailing blank line. */
export function normalise(text: string): string[] {
  const lines = text.split('\n').map((line) => line.replace(/\r$/, '')).filter((line) => !TIMING_LINE.test(line))
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

export type Difference = {
  /** Old cells or lines whose value changed, were removed or moved. Empty means the old output still holds. */
  changed: string[]
  /** Cells that exist only in the new output. */
  added: string[]
}

/** How many leading CSV columns name a row, for the matrices that print CSV. */
const CSV_KEY_COLUMNS: Record<string, number> = { 'matrix-reference': 2, 'matrix-free': 4 }

const COMBOS_LINE = /^\[sim\] matrix combos pairs (\d+) runs (\d+) errors (\d+)$/

/** One entry per cell, keyed by the row label and the cell's own id, in print order. */
export function cells(name: string, lines: readonly string[]): Map<string, string> {
  const result = new Map<string, string>()
  const add = (key: string, value: string): void => {
    let unique = key
    for (let n = 2; result.has(unique); n += 1) unique = `${key} #${n}`
    result.set(unique, value)
  }
  const columns = CSV_KEY_COLUMNS[name]
  let label = ''
  for (const line of lines) {
    if (columns !== undefined && !line.startsWith('[sim]')) {
      const parts = line.split(',')
      add(parts.slice(0, columns).join(','), line)
      continue
    }
    const indented = /^\s/.test(line)
    const row = indented ? null : /^(.*?):(?: |$)(.*)$/.exec(line)
    if (!indented && row === null) {
      add(line, '')
      continue
    }
    if (row !== null) label = row[1] ?? ''
    const body = row === null ? line.trim() : (row[2] ?? '')
    for (const cell of body.split(' | ')) {
      // A cell that starts with a word is named by it (a fight id, a class, "wins"); a bare value is not.
      const id = /^([A-Za-z][\w-]*)(?= |$)/.exec(cell)?.[1] ?? ''
      add(`${label} / ${id}`, cell)
    }
  }
  return result
}

function compareLines(before: readonly string[], after: readonly string[]): Difference {
  const changed: string[] = []
  const length = Math.max(before.length, after.length)
  for (let index = 0; index < length; index += 1) {
    if (before[index] === after[index]) continue
    changed.push(`line ${index + 1}: ${before[index] ?? '(none)'}  ->  ${after[index] ?? '(none)'}`)
  }
  return { changed, added: [] }
}

/** The combos matrix prints totals only: more pairs is new content, fewer pairs or a changed error count is not. */
function compareCombos(before: readonly string[], after: readonly string[]): Difference | null {
  const find = (lines: readonly string[]) => lines.map((line) => COMBOS_LINE.exec(line)).find((match) => match !== null)
  const old = find(before)
  const now = find(after)
  if (old === undefined || now === undefined) return null
  const [, oldPairs, oldRuns, oldErrors] = old
  const [, pairs, runs, errors] = now
  if (runs !== oldRuns || errors !== oldErrors || Number(pairs) < Number(oldPairs)) return null
  const rest = (lines: readonly string[]) => lines.filter((line) => !COMBOS_LINE.test(line))
  const difference = compareLines(rest(before), rest(after))
  if (pairs !== oldPairs) difference.added.push(`combos pairs ${oldPairs} -> ${pairs}`)
  return difference
}

/** Compare a saved output with a new one. `name` is the output name, for example `matrix-warden`. */
export function compareOutput(name: string, saved: string, fresh: string): Difference {
  const before = normalise(saved)
  const after = normalise(fresh)
  if (before.join('\n') === after.join('\n')) return { changed: [], added: [] }
  if (!name.startsWith('matrix-')) return compareLines(before, after)
  if (name === 'matrix-combos') return compareCombos(before, after) ?? compareLines(before, after)

  const old = cells(name, before)
  const now = cells(name, after)
  const changed: string[] = []
  for (const [key, value] of old) {
    const next = now.get(key)
    if (next === undefined) changed.push(`removed: ${key}: ${value}`)
    else if (next !== value) changed.push(`changed: ${key}: ${value}  ->  ${next}`)
  }
  const added = [...now.keys()].filter((key) => !old.has(key))
  if (changed.length === 0) {
    const oldOrder = [...old.keys()]
    const newOrder = [...now.keys()].filter((key) => old.has(key))
    const moved = oldOrder.findIndex((key, index) => newOrder[index] !== key)
    if (moved !== -1) changed.push(`order changed from: ${oldOrder[moved]}`)
  }
  return { changed, added }
}
