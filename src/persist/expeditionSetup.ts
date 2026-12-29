import { toExpeditionEncounter, encounters } from '../content/encounters.ts'
import { itemBase } from '../content/items.ts'
import { nodes, routeOpeningPlan, routes } from '../content/world.ts'
import { classWebs } from '../content/webs/index.ts'
import { baseEnemyId, enemyDef } from '../content/twists.ts'
import {
  SUPPLY_SLOT_COUNT,
  TRAVEL_GAP_MS,
  createExpedition,
  type ExpeditionBlueprint,
  type ExpeditionEncounterDef,
  type ExpeditionState,
} from '../sim/expedition.ts'
import { EQUIPMENT_SLOT_IDS, gearBonusesFor, gearFromEquipment } from '../sim/economy.ts'
import { renaissanceActive } from '../sim/progression.ts'

import { bagCapacity } from './bag.ts'
import { packSlots } from './pack.ts'
import { atEchoRank, echoRanksOf } from './echoRanks.ts'
import { combatRules } from './pastSetup.ts'
import { masteryRank } from './reincarnation.ts'
import type { SavedHero } from './save.ts'

/** What each equipped item has left, so a run starts with the wear the gear already carries. */
function durabilityBySlot(hero: SavedHero): { [slot: string]: number } {
  const out: { [slot: string]: number } = {}
  for (const slot of EQUIPMENT_SLOT_IDS) {
    const item = hero.equipment[slot]
    if (item !== null) out[slot] = item.durability
  }
  return out
}

/** Each Echo boss in the fight gets the hero's chosen rank for it, as the variant that rank calls for. Other enemies keep rank 0. */
function withBossRank(encounter: ExpeditionEncounterDef, hero: SavedHero): ExpeditionEncounterDef {
  return {
    ...encounter,
    enemies: encounter.enemies.map((enemy) => (enemyDef(enemy.defId)?.echoRank === true ? atEchoRank(enemy, echoRanksOf(hero, baseEnemyId(enemy.defId)).fight) : enemy)),
  }
}

/**
 * Build the road run for a saved hero. Gear is what the hero has equipped. Retreat threshold, vow, curse, and arrows come from the hero's preparation.
 */
export function blueprintForHero(
  hero: SavedHero,
  routeId: string,
  gold: { carried: number; deposited: number } = { carried: 0, deposited: 0 },
  supplies: readonly string[] = [],
): ExpeditionBlueprint {
  const route = routes[routeId]
  if (route === undefined) throw new Error(`unknown route '${routeId}'`)
  const find = (id: string, drops = true) => {
    const encounter = encounters[id]
    if (encounter === undefined) throw new Error(`route '${routeId}' names unknown encounter '${id}'`)
    return toExpeditionEncounter(encounter, { drops })
  }
  const last = nodes[route.nodeIds[route.nodeIds.length - 1] ?? '']
  const drawIds = last?.drawEncounterIds ?? last?.encounterIds ?? []
  const nodeIds = hero.progress.allocatedNodeIds
  const rules = combatRules(hero)
  return {
    id: routeId as ExpeditionBlueprint['id'],
    opening: routeOpeningPlan(route).map((step) => withBossRank(find(step.encounterId, step.drops), hero)),
    draw: drawIds.map((id) => withBossRank(find(id), hero)),
    travelGapMs: TRAVEL_GAP_MS,
    carriedGold: gold.carried,
    depositedGold: gold.deposited,
    supplies: [...supplies],
    ...(packSlots(hero) > SUPPLY_SLOT_COUNT ? { supplySlotCount: packSlots(hero) } : {}),
    lootCapacity: bagCapacity(hero),
    durability: durabilityBySlot(hero),
    retreatThresholds: hero.retreatAtMost === null ? [] : [{ kind: 'hpFraction', atMost: hero.retreatAtMost }],
    hero: {
      id: hero.id,
      name: hero.name,
      level: hero.progress.level,
      classId: hero.classId,
      race: hero.progress.race,
      attributes: hero.progress.attributes,
      gear: gearFromEquipment(hero.equipment, itemBase),
      equippedSkillIds: [...hero.progress.loadout],
      priorityRows: rules.priorityRows.map((row) => ({ ...row })),
      ...(rules.ruleStacks.length > 0 ? { ruleStacks: structuredClone(rules.ruleStacks) } : {}),
      allocatedNodeIds: [...nodeIds],
      renaissance: renaissanceActive(nodeIds, classWebs[hero.classId]),
      statBonuses: gearBonusesFor(hero.equipment, itemBase),
      masteryRank: masteryRank(hero),
      ...(hero.classId === 'ranger' ? { specialAmmo: hero.specialAmmo } : {}),
      ...(hero.vow !== null ? { vow: hero.vow } : {}),
      ...(hero.curse !== null ? { curse: hero.curse } : {}),
      ...(hero.preparedSpells.length > 0 ? { preparedSpells: [...hero.preparedSpells] } : {}),
    },
  }
}

/** Start a run for the hero on a route. The seed comes from the caller so a saved run can be replayed. */
export function startExpedition(
  hero: SavedHero,
  routeId: string,
  seed: number,
  gold?: { carried: number; deposited: number },
  supplies?: readonly string[],
): ExpeditionState {
  return createExpedition(blueprintForHero(hero, routeId, gold, supplies), seed)
}
