import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { gameDefs, setupForScenario, WARRIOR_VS_STANDARD_ID } from '../../content/scenarios.ts'
import { createCombat } from '../../sim/combat.ts'
import type { CombatHero } from '../../sim/types.ts'

import { ActorCard } from './ActorCard.tsx'
import { raceMeterFor } from './raceMeter.ts'

function heroWith(race: CombatHero['race'], raceState: CombatHero['raceState']): CombatHero {
  const state = createCombat(setupForScenario(WARRIOR_VS_STANDARD_ID), gameDefs(), 1)
  const hero = state.hero
  hero.race = race
  hero.raceState = raceState
  return hero
}

describe('raceMeterFor', () => {
  it('shows Dwarf Grit with its direct-hit reduction', () => {
    const view = raceMeterFor(heroWith('dwarf', { grit: 35 }))
    expect(view).toMatchObject({ id: 'grit', current: 35, max: 100 })
    expect(view?.effect).toBe('1.05% less direct-hit damage')
    expect(raceMeterFor(heroWith('dwarf', { grit: 100 }))?.effect).toBe('3% less direct-hit damage')
  })

  it('shows Elf Focus with its minimum roll bonus', () => {
    const view = raceMeterFor(heroWith('elf', { focus: 50 }))
    expect(view).toMatchObject({ id: 'focus', current: 50, max: 100 })
    expect(view?.effect).toBe('+5 points minimum damage roll')
    expect(raceMeterFor(heroWith('elf', {}))?.current).toBe(0)
  })

  it('shows nothing for other races and no race', () => {
    expect(raceMeterFor(heroWith('human', {}))).toBeNull()
    expect(raceMeterFor(heroWith(null, {}))).toBeNull()
  })

  it('renders on the hero card with a number and a bar, and not for enemies', () => {
    const hero = heroWith('dwarf', { grit: 35 })
    const meter = raceMeterFor(hero)
    const html = renderToStaticMarkup(
      <ActorCard actor={hero} spriteId="warrior" timeMs={0} log={[]} raceMeter={meter ?? undefined} />,
    )
    expect(html).toContain('Grit')
    expect(html).toContain('35 / 100')
    expect(html).toContain('role="meter"')
    expect(html).toContain('1.05% less direct-hit damage')
    const none = renderToStaticMarkup(<ActorCard actor={hero} spriteId="warrior" timeMs={0} log={[]} />)
    expect(none).not.toContain('race-meter')
  })
})
