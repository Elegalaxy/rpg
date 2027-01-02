// Plain-language hint for what a player can do next. Pure: reads the save, changes nothing.

import { gearGaps } from '../sim/economy.ts'
import { itemBase } from '../content/items.ts'
import { routes } from '../content/world.ts'

import { selectedHero } from './character.ts'
import { bossFaced } from './reincarnation.ts'
import { canStartRoute } from './world.ts'
import type { SaveData } from './save.ts'

export type Tab = 'roster' | 'heroes' | 'town' | 'map' | 'combat'

export type Hint = { tab: Tab; text: string }

/** The route a hero should try next: the first unlocked route they have not finished, in world order. */
function nextRouteId(save: SaveData): string | null {
  const hero = selectedHero(save)
  if (hero === null) return null
  const order = ['splintered-road', 'withered-grove', 'fallen-bastion', 'fracture-via-grove', 'fracture-via-bastion', 'sunken-causeway', 'rift-hollows', 'cinder-scar', 'bloodthorn-barrens', 'frontier-breach', 'pale-pass', 'shiverglass-mere', 'hailstone-barrow', 'throne-via-mere', 'throne-via-barrow', 'sunless-stair', 'mirelight-grotto', 'marrow-warrens', 'wound-via-grotto', 'wound-via-warrens', 'tollgate-steps', 'whispering-gallery', 'oathless-foundry', 'bench-via-gallery', 'bench-via-foundry', 'linden-wards', 'stillwater-cisterns', 'suture-orchard', 'bedside-via-cisterns', 'bedside-via-orchard']
  for (const id of order) {
    if (routes[id] === undefined) continue
    if (!canStartRoute(save, id).ok) continue
    return id
  }
  return null
}

export function nextHint(save: SaveData): Hint {
  const hero = selectedHero(save)
  if (hero === null) {
    return save.heroes.length === 0
      ? { tab: 'roster', text: 'Create your first hero.' }
      : { tab: 'roster', text: 'Select a hero from the roster.' }
  }
  if (save.expedition !== null) return { tab: 'map', text: `${hero.name} is out on an expedition. Watch it on the Map.` }
  if (hero.progress.unspentAttributePoints > 0 || hero.progress.unspentSkillPoints > 0) {
    return { tab: 'heroes', text: 'You have unspent points. Spend them on Attributes or the Skill web.' }
  }
  if (gearGaps(hero.equipment, itemBase).length > 0) return { tab: 'town', text: 'Buy or equip gear for every slot.' }
  const faced = bossFaced(hero)
  if (faced === 'won') return { tab: 'heroes', text: 'You defeated a boss. You can reincarnate on the Heroes tab, or keep going.' }
  if (faced !== null) return { tab: 'heroes', text: 'A boss beat you. You can reincarnate on the Heroes tab, or rebuild and try again.' }
  const next = nextRouteId(save)
  if (next === null) return { tab: 'town', text: 'Visit the Town to repair, take a contract, or craft.' }
  return { tab: 'map', text: 'Choose a route on the Map and start an expedition.' }
}
