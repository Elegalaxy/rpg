import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { gameDefs, setupForScenario, WARRIOR_VS_STANDARD_ID } from '../../content/scenarios.ts'
import { createCombat } from '../../sim/combat.ts'
import { NODE_TWIN_EDGE, STATE_IMBUE, STATE_IMBUE_ELEMENT } from '../../sim/classes/spellbladeAdjust.ts'
import type { CombatHero } from '../../sim/types.ts'

import { ActorCard } from './ActorCard.tsx'
import { imbueFor } from './imbueMeter.ts'

function spellblade(charges: number, element: string | null, nodes: string[] = []): CombatHero {
  const state = createCombat(setupForScenario('ref-spellblade-wolf'), gameDefs(), 1)
  const hero = state.hero
  hero.allocatedNodeIds = nodes
  hero.classState = { ...hero.classState, [STATE_IMBUE]: charges, ...(element === null ? {} : { [STATE_IMBUE_ELEMENT]: element }) }
  return hero
}

describe('imbueFor', () => {
  it('shows the charges, the element and what they do', () => {
    expect(imbueFor(spellblade(2, null))).toMatchObject({ charges: 2, max: 3, element: '' })
    expect(imbueFor(spellblade(1, 'frost'))?.effect).toBe('Next weapon hit adds a magic strike with Chill')
    expect(imbueFor(spellblade(0, null))?.effect).toBe('Cast a spell to Imbue the next weapon hits')
    expect(imbueFor(spellblade(3, 'fire', [NODE_TWIN_EDGE]))).toMatchObject({ max: 4, element: 'Burn' })
  })

  it('is empty for every other class', () => {
    const state = createCombat(setupForScenario(WARRIOR_VS_STANDARD_ID), gameDefs(), 1)
    expect(imbueFor(state.hero)).toBeNull()
  })

  it('renders pips on the hero card with a text value, and nothing without the view', () => {
    const hero = spellblade(1, null)
    const view = imbueFor(hero)
    const html = renderToStaticMarkup(<ActorCard actor={hero} spriteId="warrior" timeMs={0} log={[]} imbue={view ?? undefined} />)
    expect(html).toContain('data-testid="imbue-meter"')
    expect(html).toContain('1 / 3')
    expect(html.match(/imbue-pip--on/g)).toHaveLength(1)
    const none = renderToStaticMarkup(<ActorCard actor={hero} spriteId="warrior" timeMs={0} log={[]} />)
    expect(none).not.toContain('imbue-meter')
  })
})
