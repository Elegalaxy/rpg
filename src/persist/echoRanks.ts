import { encounters } from '../content/encounters.ts'
import { enemies } from '../content/enemies.ts'
import { defIdAtRank } from '../content/twists.ts'
import { nodes, routes } from '../content/world.ts'
import { ECHO_RANK_GROWTH } from '../sim/constants.ts'

import type { SavedHero } from './save.ts'

/**
 * Echo ranks per boss (Step 18.3, GAME_DESIGN "Stage 18"). The Fractured Warden keeps the hero's `echoRank` and `fightRank`;
 * the four late bosses live in the optional `bossEchoRanks` map.
 */
export const WARDEN_ID = 'fractured-warden'
export const CROWNED_BOSS_IDS: readonly string[] = ['sundered-sovereign', 'pale-regent', 'lightless-queen', 'last-arbiter']
export const ECHO_BOSS_IDS: readonly string[] = [WARDEN_ID, ...CROWNED_BOSS_IDS]

/** A crowned boss pays Legacy for its ranks up to this one. */
export const CROWNED_LEGACY_RANK_CAP = 10

/** Fracture Gate through the Fallen Bastion: the Warden route Echo climb runs. */
export const BASTION_GATE_ROUTE = 'fracture-via-bastion'

export type EchoRanks = {
  /** The highest rank the hero can fight. */
  rank: number
  /** The rank to fight on the next run. At most `rank`. */
  fight: number
}

export function bossName(bossId: string): string {
  return enemies[bossId]?.name ?? bossId
}

/** What one Echo rank multiplies this boss's HP, Power, Armor and Resistance by. */
export function echoGrowthOf(bossId: string): number {
  return enemies[bossId]?.echoGrowth ?? ECHO_RANK_GROWTH
}

export function echoRanksOf(hero: Pick<SavedHero, 'echoRank' | 'fightRank' | 'bossEchoRanks'>, bossId: string): EchoRanks {
  if (bossId === WARDEN_ID) return { rank: hero.echoRank, fight: hero.fightRank }
  return hero.bossEchoRanks?.[bossId] ?? { rank: 0, fight: 0 }
}

export function withEchoRanks(hero: SavedHero, bossId: string, ranks: EchoRanks): SavedHero {
  if (bossId === WARDEN_ID) return { ...hero, echoRank: ranks.rank, fightRank: ranks.fight }
  return { ...hero, bossEchoRanks: { ...hero.bossEchoRanks, [bossId]: { rank: ranks.rank, fight: ranks.fight } } }
}

/** An Echo boss's fight entry at a rank: its twisted variant from the first twist rank on. */
export function atEchoRank<T extends { defId: string; rank?: number }>(enemy: T, rank: number): T {
  return { ...enemy, defId: defIdAtRank(enemy.defId, rank), rank }
}

/** The boss with Echo ranks that waits at the end of a route, or null. */
export function echoBossOfRoute(routeId: string): string | null {
  const route = routes[routeId]
  const last = route === undefined ? undefined : nodes[route.nodeIds[route.nodeIds.length - 1] ?? '']
  for (const encounterId of last?.encounterIds ?? []) {
    const boss = encounters[encounterId]?.members.find((member) => enemies[member.enemyId]?.echoRank === true)
    if (boss !== undefined) return boss.enemyId
  }
  return null
}

/** Echo climb runs the Warden through the Bastion, and every crowned boss on its own route. */
export function isEchoClimbRoute(routeId: string): boolean {
  if (routeId === BASTION_GATE_ROUTE) return true
  const boss = echoBossOfRoute(routeId)
  return boss !== null && boss !== WARDEN_ID
}

/** The route an Echo climb takes when `routeId` is picked: that route, or the Bastion gate when it has no climb. */
export function echoClimbRoute(routeId: string): string {
  return isEchoClimbRoute(routeId) ? routeId : BASTION_GATE_ROUTE
}
