import type { CombatHero } from '../../sim/types.ts'
import { GRIT_MAX, gritIncomingFactor, gritOf } from '../../sim/races/dwarf.ts'
import { FOCUS_MAX, focusOf, focusRollFloorBonus } from '../../sim/races/elf.ts'

export type RaceMeterView = {
  /** `grit` or `focus`. */
  id: 'grit' | 'focus'
  label: string
  current: number
  max: number
  /** What the current value gives right now, in plain words. */
  effect: string
}

function trimmed(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

/** Display only. Reads the sim's own accessors and formulas and never writes hero state. */
export function raceMeterFor(hero: CombatHero): RaceMeterView | null {
  if (hero.race === 'dwarf') {
    const grit = gritOf(hero)
    const reduction = (1 - gritIncomingFactor(grit)) * 100
    return {
      id: 'grit',
      label: 'Grit',
      current: grit,
      max: GRIT_MAX,
      effect: `${trimmed(reduction)}% less direct-hit damage`,
    }
  }
  if (hero.race === 'elf') {
    const focus = focusOf(hero)
    const points = focusRollFloorBonus(focus) * 100
    return {
      id: 'focus',
      label: 'Focus',
      current: focus,
      max: FOCUS_MAX,
      effect: `+${trimmed(points)} points minimum damage roll`,
    }
  }
  return null
}
