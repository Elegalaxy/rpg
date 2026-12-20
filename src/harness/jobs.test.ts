import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { claimCells, matrixCell, replayCells } from './shard.ts'

const RPG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const TSX_CLI = resolve(RPG_ROOT, 'node_modules/tsx/dist/cli.mjs')
const TIMEOUT_MS = 120_000

function runCli(args: readonly string[]) {
  const result = spawnSync(process.execPath, [TSX_CLI, 'src/harness/cli.ts', ...args], { cwd: RPG_ROOT, encoding: 'utf8' })
  const stdout = (result.stdout ?? '')
    .split('\n')
    .filter((line) => !line.includes('runs/sec'))
    .join('\n')
  return { status: result.status, stdout, stderr: result.stderr ?? '' }
}

describe('matrix cells', () => {
  const matrix = () => [1, 2, 3].map((n) => matrixCell(() => n * 10))

  it('replays the claimed cells in loop order', () => {
    const cells = claimCells(new Int32Array(1), matrix)
    expect(cells).toEqual([[0, 10], [1, 20], [2, 30]])
    expect(replayCells([...cells].reverse(), matrix)).toEqual([10, 20, 30])
  })

  it('fails when a cell is missing instead of computing it again', () => {
    expect(() => replayCells([[0, 10]], matrix)).toThrow('no worker computed matrix cell 1')
    expect(matrixCell(() => 'direct')).toBe('direct')
  })
})

describe('harness --jobs', () => {
  it.each([
    ['telegraph', ['--matrix', 'telegraph', '--seed', '3', '--runs', '2']],
    ['reach with filters', ['--matrix', 'reach', '--seed', '3', '--runs', '2', '--classes', 'warrior,mage', '--tiers', 'prepared']],
    ['combos', ['--matrix', 'combos', '--seed', '3', '--runs', '1']],
  ])(
    'prints the same %s output with 1 and 2 jobs',
    (_name, args) => {
      const serial = runCli([...args, '--jobs', '1'])
      const parallel = runCli([...args, '--jobs', '2'])
      expect(serial.status).toBe(0)
      expect(serial.stdout.split('\n').length).toBeGreaterThan(2)
      expect(parallel).toEqual(serial)
    },
    TIMEOUT_MS,
  )

  it(
    'reports a bad filter value and a bad job count as usual',
    () => {
      const filter = runCli(['--matrix', 'reach', '--seed', '1', '--runs', '1', '--classes', 'bard', '--jobs', '2'])
      expect(filter.status).toBe(1)
      expect(filter.stderr).toContain('unknown --classes value "bard"')
      const count = runCli(['--matrix', 'telegraph', '--seed', '1', '--runs', '1', '--jobs', '0'])
      expect(count.status).toBe(1)
      expect(count.stderr).toContain('jobs must be an integer of at least 1')
      const noMatrix = runCli(['--scenario', 'duel-basic', '--seed', '1', '--jobs', '2'])
      expect(noMatrix.status).toBe(1)
      expect(noMatrix.stderr).toContain('--jobs needs --matrix')
    },
    TIMEOUT_MS,
  )
})
