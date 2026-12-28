import { describe, expect, it } from 'vitest'

import { compareOutput } from './guard-compare.ts'

const SAVED = '[sim] matrix reach seed 1 runs 5\nwarrior prepared rules: wight 100% (lost 3%, 20s)\n[sim] 12.00 runs/sec\n'

describe('guard compare', () => {
  it('ignores timing lines and line endings', () => {
    const fresh = SAVED.replace('12.00', 'Infinity').replaceAll('\n', '\r\n')
    expect(compareOutput('matrix-reach', SAVED, fresh)).toEqual({ changed: [], added: [] })
  })

  it('reports an appended fight column and an appended row as added only', () => {
    const fresh = SAVED.replace('20s)', '20s) | cairn 50% (lost 9%, 30s)\nmage prepared rules: wight 90% (lost 8%, 22s)')
    const difference = compareOutput('matrix-reach', SAVED, fresh)
    expect(difference.changed).toEqual([])
    expect(difference.added).toEqual(['warrior prepared rules / cairn', 'mage prepared rules / wight'])
  })

  it('reports a changed and a removed cell', () => {
    expect(compareOutput('matrix-reach', SAVED, SAVED.replace('100%', '80%')).changed).toHaveLength(1)
    expect(compareOutput('matrix-reach', SAVED, '[sim] matrix reach seed 1 runs 5\n').changed).toHaveLength(1)
  })

  it('reports a changed value on a row without a cell id', () => {
    const saved = 'warrior prepared rules: 100% (lost 3%)\n'
    const difference = compareOutput('matrix-capstone', saved, saved.replace('100%', '99%'))
    expect(difference.changed[0]).toContain('changed:')
    expect(difference.added).toEqual([])
  })

  it('keys CSV rows by their leading columns', () => {
    const saved = 'class,encounter,winPercent\nwarrior,a,100\n'
    expect(compareOutput('matrix-reference', saved, `${saved}mage,a,50\n`)).toEqual({ changed: [], added: ['mage,a'] })
    expect(compareOutput('matrix-reference', saved, saved.replace('100', '99')).changed).toHaveLength(1)
  })

  it('accepts more combos pairs but not fewer or new errors', () => {
    const saved = '[sim] matrix combos pairs 30 runs 5 errors 0\n'
    expect(compareOutput('matrix-combos', saved, saved.replace('30', '35')).changed).toEqual([])
    expect(compareOutput('matrix-combos', saved, saved.replace('30', '25')).changed).toHaveLength(1)
    expect(compareOutput('matrix-combos', saved, saved.replace('errors 0', 'errors 1')).changed).toHaveLength(1)
  })

  it('treats any extra line in a scenario as a difference', () => {
    expect(compareOutput('scenario-x', 'a\nb\n', 'a\nb\nc\n').changed).toHaveLength(1)
  })
})
