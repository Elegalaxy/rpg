import type { CombatHero } from '../../sim/types.ts'
import {
  chargesPerImbue,
  imbueCharges,
  imbueElement,
  isSpellblade,
} from '../../sim/classes/spellbladeAdjust.ts'

export type ImbueView = {
  charges: number
  /** Most charges one spell gives this hero (2, or 3 with Twin Edge). Sets how many pips show. */
  max: number
  /** Plain words for the element the riders carry, or an empty string. */
  element: string
  /** What the charges do right now, in plain words. */
  effect: string
}

const ELEMENT_WORDS = { frost: 'Chill', fire: 'Burn', '': '' } as const

/** Display only. Reads the sim's own accessors and never writes hero state. Null for every class but the Spellblade. */
export function imbueFor(hero: CombatHero): ImbueView | null {
  if (!isSpellblade(hero)) return null
  const charges = imbueCharges(hero)
  const max = chargesPerImbue(hero)
  const element = ELEMENT_WORDS[imbueElement(hero)]
  const effect =
    charges <= 0
      ? 'Cast a spell to Imbue the next weapon hits'
      : `Next ${charges === 1 ? 'weapon hit adds' : `${charges} weapon hits add`} a magic strike${element === '' ? '' : ` with ${element}`}`
  return { charges, max, element, effect }
}
