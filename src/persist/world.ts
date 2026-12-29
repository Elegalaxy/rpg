import { encounters } from '../content/encounters.ts'
import { enemies } from '../content/enemies.ts'
import { baseEnemyId, defIdAtRank, enemyDef } from '../content/twists.ts'
import type { EnemyDef } from '../sim/types.ts'
import {
  GREYHAVEN_ID,
  LEG_TRAVEL_MS,
  bossRevealed,
  gateBlock,
  legs,
  nodes,
  regionOf,
  regions,
  routes,
  type Region,
  type Route,
  type WorldNode,
} from '../content/world.ts'
import { TRAVEL_GAP_MS, bagIsFull, rescueFee, type ExpeditionState } from '../sim/expedition.ts'

import { WARDEN_ID, bossName, echoBossOfRoute, echoRanksOf, isEchoClimbRoute, withEchoRanks } from './echoRanks.ts'
import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { packFromStash } from './preparation.ts'
import { itemBase } from '../content/items.ts'
import { repairCost } from '../content/shop.ts'
import { EQUIPMENT_SLOT_IDS, applyDurability, gearGaps } from '../sim/economy.ts'
import type { UniqueItemDef } from '../sim/uniques.ts'
import { addContractProgress, refreshBoard } from './contracts.ts'
import { defeatRecordId } from './crafting.ts'
import { firstClearsDue, payFirstClears } from './firstClear.ts'
import { payUniques } from './uniques.ts'
import type { FirstClearReward } from '../content/firstClear.ts'
import { recallXp, scaleHeirlooms } from './reincarnation.ts'
import { openByMemory, zoneGateRecord } from './remembered.ts'
import { withXp } from './training.ts'
import { purseOf, reachMilestone, updatePurse, type SaveData, type SavedHero } from './save.ts'

export type NodeState = 'locked' | 'discovered' | 'cleared'

export type NodeStatus = {
  state: NodeState
  /** Why a node is locked, or null. A personal gate shows what the hero still has to defeat. */
  reason: string | null
  /** True when a zone is open only because of an elite beaten in an earlier life (Step 13.18). */
  remembered?: boolean
}

/**
 * One node as the selected hero sees it. Discovery is shared across the account. Clearing and the
 * Fracture Gate's gate are personal to the hero.
 */
export function nodeStatus(node: WorldNode, save: SaveData, hero: SavedHero | null): NodeStatus {
  if (hero !== null && hero.clearedNodeIds.includes(node.id)) return { state: 'cleared', reason: null }
  if (!save.account.discoveries.includes(node.discoveryId)) return { state: 'locked', reason: 'Not discovered yet.' }
  if (node.gate !== undefined) {
    const record = node.kind === 'zone' ? zoneGateRecord(hero) : { defeatedEnemyIds: hero?.defeatedEnemyIds ?? [] }
    const block = gateBlock(node, record)
    if (block !== null) return { state: 'locked', reason: block }
    if (openByMemory(node, hero)) return { state: 'discovered', reason: null, remembered: true }
  }
  if (node.kind === 'town') return { state: 'cleared', reason: null }
  return { state: 'discovered', reason: null }
}

/**
 * The map regions this account can see (Step 15.3): the first region always, any other once one of its nodes has been
 * discovered. The Pale Reach tab and its routes stay hidden until the Frostfall Pass is found.
 */
export function visibleRegions(save: SaveData): Region[] {
  return regions.filter((region, index) => index === 0 || region.nodeIds.some((id) => nodes[id] !== undefined && save.account.discoveries.includes(nodes[id].discoveryId)))
}

/** The region a route belongs to: the region of its last node (a Reach route starts on the Frontier's Road). */
export function routeRegion(route: Route): Region | undefined {
  return regionOf(route.nodeIds[route.nodeIds.length - 1] ?? '')
}

export type RouteInfo = {
  route: Route
  nodeNames: string[]
  fights: number
  levels: { min: number; max: number } | null
  /** Enemy names on the route. The boss shows as hidden until the hero has arrived at its node. */
  enemyNames: string[]
  /** A plain line for each listed enemy that winds up a damaging skill, for example "Bramble Slam · 1.8 s wind-up · can be interrupted". */
  enemyFacts: { name: string; line: string }[]
  bossHidden: boolean
  resources: { name: string; materialId: string; quantity: number }[]
  /** One way, in seconds. A return walk takes the same. */
  travelSeconds: number
}

function routeNodes(route: Route): WorldNode[] {
  return route.nodeIds.flatMap((id) => {
    const node = nodes[id]
    return node === undefined ? [] : [node]
  })
}

/** One line per telegraphed damage skill an enemy uses in the action slot (a death burst or a no-damage skill is left out). */
export function enemyFactLine(def: EnemyDef): string | null {
  const parts: string[] = []
  for (const skill of def.skills ?? []) {
    if (skill.telegraphMs === undefined || skill.telegraphMs <= 0) continue
    if (skill.trigger !== undefined && skill.trigger !== 'action') continue
    if (!skill.effects.some((effect) => effect.kind === 'damage' && effect.coefficient > 0)) continue
    const seconds = Number((skill.telegraphMs / 1000).toFixed(1))
    parts.push(`${skill.name} · ${seconds} s wind-up${skill.interruptMaxHpFraction !== undefined ? ' · can be interrupted' : ''}`)
  }
  return parts.length === 0 ? null : parts.join('; ')
}

export function routeInfo(routeId: string, save: SaveData): RouteInfo {
  const route = routes[routeId]
  if (route === undefined) throw new Error(`unknown route '${routeId}'`)
  const along = routeNodes(route)
  let min: number | null = null
  let max: number | null = null
  const names: string[] = []
  const facts: RouteInfo['enemyFacts'] = []
  let bossHidden = false
  let fights = 0
  const resources: RouteInfo['resources'] = []
  for (const node of along) {
    if (node.levels !== undefined) {
      min = min === null || node.levels.min < min ? node.levels.min : min
      max = max === null || node.levels.max > max ? node.levels.max : max
    }
    if (node.resource !== undefined) {
      resources.push({ name: node.resource.name, materialId: node.resource.materialId, quantity: node.resource.quantity })
    }
    fights += node.encounterIds.length
    for (const id of node.encounterIds) {
      const encounter = encounters[id]
      for (const member of encounter?.members ?? []) {
        const def = enemies[member.enemyId]
        if (def === undefined) continue
        if (def.boss === true) {
          if (bossRevealed(node, save.account.discoveries.includes(node.discoveryId))) {
            names.push(def.name)
            const line = enemyFactLine(def)
            if (line !== null) facts.push({ name: def.name, line })
          }
          else bossHidden = true
          continue
        }
        if (!names.includes(def.name)) {
          names.push(def.name)
          const line = enemyFactLine(def)
          if (line !== null) facts.push({ name: def.name, line })
        }
      }
    }
  }
  return {
    route,
    nodeNames: along.map((node) => node.name),
    fights,
    levels: min === null || max === null ? null : { min, max },
    enemyNames: names,
    enemyFacts: facts,
    bossHidden,
    resources,
    travelSeconds: ((route.nodeIds.length - 1) * LEG_TRAVEL_MS) / 1000,
  }
}

/** The names of equipped items worn down to 0 durability. They stay disabled until repaired (GAME_DESIGN §8). */
export function disabledPieces(hero: SavedHero): string[] {
  const names: string[] = []
  for (const slot of EQUIPMENT_SLOT_IDS) {
    const item = hero.equipment[slot]
    if (item !== null && item.durability <= 0) names.push(itemBase(item.baseId)?.name ?? item.baseId)
  }
  return names
}

/** Milliseconds of rest left after a defeat, or 0. Without a clock the wait is not enforced. */
export function recoveryMsLeft(hero: SavedHero, now: number | null): number {
  if (now === null || hero.recoveryUntil === undefined) return 0
  return Math.max(0, hero.recoveryUntil - now)
}

function recoveryText(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`
}

export type StartCheck = { ok: true } | { ok: false; reason: string }

/** A route can start when a hero is selected, none is running, and every node on it is open to this hero. */
export function canStartRoute(save: SaveData, routeId: string, now: number | null = null): StartCheck {
  const route = routes[routeId]
  if (route === undefined) return { ok: false, reason: 'Unknown route.' }
  const hero = selectedHero(save)
  if (hero === null) return { ok: false, reason: 'Select a hero first.' }
  if (save.expedition !== null) return { ok: false, reason: 'An expedition is already running.' }
  const gaps = gearGaps(hero.equipment, itemBase)
  if (gaps.length > 0) return { ok: false, reason: `Equip every slot first. Missing: ${gaps.join(', ')}.` }
  const broken = disabledPieces(hero)
  if (broken.length > 0) return { ok: false, reason: `Repair first: ${broken.join(', ')} ${broken.length === 1 ? 'is' : 'are'} disabled at 0 durability.` }
  const wait = recoveryMsLeft(hero, now)
  if (wait > 0) return { ok: false, reason: `${hero.name} is recovering from the last defeat. Ready in ${recoveryText(wait)}.` }
  for (const node of routeNodes(route)) {
    if (node.kind === 'town') continue
    const status = nodeStatus(node, save, hero)
    if (status.state === 'locked') return { ok: false, reason: `${node.name}: ${status.reason ?? 'locked'}` }
  }
  return { ok: true }
}

/** Which node each fight on a route happens at, in order. */
export function fightNodeIds(route: Route): string[] {
  const ids: string[] = []
  for (const node of routeNodes(route)) {
    for (let index = 0; index < node.encounterIds.length; index += 1) ids.push(node.id)
  }
  return ids
}

function nodeForFight(route: Route, index: number): string {
  const ids = fightNodeIds(route)
  return ids[index] ?? ids[ids.length - 1] ?? GREYHAVEN_ID
}

export type MarkerPosition =
  | { kind: 'at'; nodeId: string }
  | { kind: 'between'; fromId: string; toId: string; fraction: number }

/**
 * Where the hero is, computed only from the expedition state. Between two fights in different nodes
 * the marker moves along their leg for the length of the walk. A return walk goes back to Greyhaven.
 */
export function markerPosition(expedition: ExpeditionState): MarkerPosition {
  const route = routes[expedition.id]
  if (route === undefined) return { kind: 'at', nodeId: GREYHAVEN_ID }
  if (expedition.outcome !== 'ongoing') return { kind: 'at', nodeId: GREYHAVEN_ID }
  if (expedition.phase === 'combat') {
    const index = expedition.current?.index ?? expedition.encounterIndex
    return { kind: 'at', nodeId: nodeForFight(route, index) }
  }
  const previous = expedition.encounterIndex === 0 ? GREYHAVEN_ID : nodeForFight(route, expedition.encounterIndex - 1)
  if (expedition.returning) {
    if (previous === GREYHAVEN_ID) return { kind: 'at', nodeId: GREYHAVEN_ID }
    return { kind: 'between', fromId: previous, toId: GREYHAVEN_ID, fraction: clamp(expedition.travelMs / TRAVEL_GAP_MS) }
  }
  const next = nodeForFight(route, expedition.encounterIndex)
  if (previous === next) return { kind: 'at', nodeId: next }
  return { kind: 'between', fromId: previous, toId: next, fraction: clamp(expedition.travelMs / expedition.travelGapMs) }
}

function clamp(value: number): number {
  if (!(value > 0)) return 0
  return value > 1 ? 1 : value
}

function add(list: readonly string[], ...ids: string[]): string[] {
  const missing = ids.filter((id, index) => !list.includes(id) && ids.indexOf(id) === index)
  return missing.length === 0 ? (list as string[]) : [...list, ...missing]
}

/**
 * Fold what the running expedition has done into the save: arriving discovers a node for the whole
 * account, defeating an elite is recorded for the hero, and winning every fixed fight at a node clears
 * it and discovers the nodes beyond. Safe to call again, it only adds.
 */
export function recordProgress(save: SaveData): SaveData {
  const expedition = save.expedition
  const hero = selectedHero(save)
  if (expedition === null || hero === null) return save
  const route = routes[expedition.id]
  if (route === undefined) return save
  const fightNodes = fightNodeIds(route)
  let discoveries = save.account.discoveries
  let defeated = hero.defeatedEnemyIds
  let cleared = hero.clearedNodeIds
  let account = save.account

  const arrive = (index: number): void => {
    const node = nodes[nodeForFight(route, index)]
    if (node !== undefined) discoveries = add(discoveries, node.discoveryId)
  }
  for (const entry of expedition.history) arrive(entry.index)
  if (expedition.current !== null) arrive(expedition.current.index)

  const won = new Set(expedition.history.filter((entry) => entry.outcome === 'victory').map((entry) => entry.index))
  for (const node of routeNodes(route)) {
    const indices = fightNodes.flatMap((id, index) => (id === node.id ? [index] : []))
    if (indices.length === 0) continue
    for (const index of indices) {
      const entry = expedition.history.find((item) => item.index === index && item.outcome === 'victory')
      if (entry === undefined) continue
      const def = enemies[entry.encounterId]
      if (def !== undefined && (def.elite === true || def.boss === true)) {
        defeated = add(defeated, def.id)
        discoveries = add(discoveries, defeatRecordId(def.id))
      }
      if (def?.id === WARDEN_ID) account = reachMilestone(account, 'first-warden-defeat')
    }
    if (indices.every((index) => won.has(index))) {
      cleared = add(cleared, node.id)
      for (const leg of legs) {
        if (leg.from !== node.id || leg.travelOnly === true) continue
        const next = nodes[leg.to]
        if (next !== undefined) discoveries = add(discoveries, next.discoveryId)
      }
    }
  }
  const changed =
    discoveries !== save.account.discoveries || defeated !== hero.defeatedEnemyIds || cleared !== hero.clearedNodeIds || account !== save.account
  if (!changed) return save
  return {
    ...save,
    account: { ...account, discoveries },
    heroes: save.heroes.map((item) => (item.id === hero.id ? { ...item, defeatedEnemyIds: defeated, clearedNodeIds: cleared } : item)),
  }
}

/**
 * Discover every place beyond a node that any hero has cleared. A save from before a new region opened
 * (the Sunless Stair beyond the Rime Throne) finds it without clearing the old node again. Only adds.
 */
export function discoverBeyondCleared(save: SaveData): SaveData {
  const cleared = new Set(save.heroes.flatMap((hero) => hero.clearedNodeIds))
  let discoveries = save.account.discoveries
  for (const leg of legs) {
    if (leg.travelOnly === true || !cleared.has(leg.from)) continue
    const next = nodes[leg.to]
    if (next !== undefined) discoveries = add(discoveries, next.discoveryId)
  }
  return discoveries === save.account.discoveries ? save : { ...save, account: { ...save.account, discoveries } }
}

/** Names of the places whose discovery ids are in `after` but not in `before`. */
export function newlyDiscovered(before: readonly string[], after: readonly string[]): string[] {
  return after.filter((id) => !before.includes(id)).flatMap((id) => {
    const node = Object.values(nodes).find((entry) => entry.discoveryId === id)
    return node === undefined ? [] : [node.name]
  })
}

/** The fight a history entry recorded, including a draw after the opening list. */
function fightOfHistory(expedition: ExpeditionState, entry: { index: number; encounterId: string }) {
  const opened = expedition.opening[entry.index]
  return opened !== undefined && opened.id === entry.encounterId
    ? opened
    : (expedition.draw.find((item) => item.id === entry.encounterId) ?? expedition.opening.find((item) => item.id === entry.encounterId))
}

/** The Echo boss of the fight this history entry recorded: the Warden or a late boss. */
function bossOfHistory(expedition: ExpeditionState, entry: { index: number; encounterId: string }) {
  return fightOfHistory(expedition, entry)?.enemies.find((enemy) => enemyDef(enemy.defId)?.echoRank === true)
}

/** Whether the run won a fight against any boss, with or without Echo ranks. */
export function bossWon(expedition: ExpeditionState): boolean {
  return expedition.history.some(
    (entry) => entry.outcome === 'victory' && fightOfHistory(expedition, entry)?.enemies.some((enemy) => enemyDef(enemy.defId)?.boss === true) === true,
  )
}

/** The Echo boss and rank of each boss fight the expedition won, in order. Empty when no boss fell. */
export function bossVictories(expedition: ExpeditionState): { bossId: string; rank: number }[] {
  const wins: { bossId: string; rank: number }[] = []
  for (const entry of expedition.history) {
    if (entry.outcome !== 'victory') continue
    const boss = bossOfHistory(expedition, entry)
    if (boss === undefined) continue
    wins.push({ bossId: baseEnemyId(boss.defId), rank: entry.rank ?? boss.rank ?? 0 })
  }
  return wins
}

/** The words for one Echo boss victory. */
export function bossFellText(win: { bossId: string; rank: number }): string {
  return `The ${bossName(win.bossId)} fell at Echo rank ${win.rank}. Echo rank ${win.rank + 1} is unlocked.`
}

/**
 * Keep the rank a won boss was actually fought at. Later fights in the same run raise the draw,
 * and reading that draw afterwards would count the win at the new rank.
 */
function rememberBossRanks(expedition: ExpeditionState): void {
  for (const entry of expedition.history) {
    if (entry.outcome !== 'victory' || entry.rank !== undefined) continue
    const boss = bossOfHistory(expedition, entry)
    if (boss !== undefined) entry.rank = boss.rank ?? 0
  }
}

/** Raise bosses that have not been fought yet. A fight already in the history keeps the rank it had. */
function stampFutureBossRank(expedition: ExpeditionState, hero: SavedHero): void {
  const stamp = (enemiesInFight: readonly { defId: string; rank?: number }[]): void => {
    for (const enemy of enemiesInFight) {
      if (enemyDef(enemy.defId)?.echoRank !== true) continue
      const { fight } = echoRanksOf(hero, baseEnemyId(enemy.defId))
      if ((enemy.rank ?? 0) < fight) {
        enemy.rank = fight
        enemy.defId = defIdAtRank(enemy.defId, fight)
      }
    }
  }
  for (const fight of expedition.draw) stamp(fight.enemies)
  for (let index = expedition.encounterIndex; index < expedition.opening.length; index += 1) {
    const fight = expedition.opening[index]
    if (fight !== undefined) stamp(fight.enemies)
  }
}

/**
 * After a boss victory, unlock the next Echo rank and point the next unfought boss at the next fight rank.
 * Safe to call again: a win is remembered at the rank it was fought, so a later call does not climb twice.
 */
export function climbEchoDuringRun(save: SaveData): SaveData {
  const expedition = save.expedition
  const hero = selectedHero(save)
  if (expedition === null || hero === null) return save
  rememberBossRanks(expedition)
  const next = echoRanksAfter(hero, expedition)
  if (next === hero) return save
  stampFutureBossRank(expedition, next)
  return {
    ...save,
    heroes: save.heroes.map((entry) => (entry.id === hero.id ? next : entry)),
  }
}

/**
 * Begin a run for the selected hero. The gold the hero carries comes out of its purse, up to the
 * chosen amount, and the rest travels as safe deposited gold. Settling puts it back.
 */
export function beginExpedition(save: SaveData, routeId: string, seed: number, now: number | null = null): { ok: true; save: SaveData } | { ok: false; reason: string } {
  const check = canStartRoute(save, routeId, now)
  if (!check.ok) return check
  const hero = selectedHero(save)
  if (hero === null) return { ok: false, reason: 'Select a hero first.' }
  const gold = hero.purse.gold
  const carried = Math.min(hero.carryGold, gold)
  const pack = packFromStash(hero)
  let expedition
  try {
    expedition = startExpedition(hero, routeId, seed, { carried, deposited: gold - carried }, pack.taken)
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  }
  const supplies = { ...hero.purse.supplies }
  for (const id of pack.taken) {
    supplies[id] = (supplies[id] ?? 0) - 1
    if (supplies[id] === 0) delete supplies[id]
  }
  return { ok: true, save: { ...updatePurse(save, { gold: 0, supplies }), expedition } }
}

/**
 * Close a finished expedition. A safe return opens the first-return slot. Secured loot, deposited
 * gold, and the carried gold of a safe return go to the hero's purse, and a defeat's debt is added, and a defeat keeps only what was already secured. The expedition is removed.
 */
/** A victory at Echo rank R unlocks rank R + 1 of that boss and sets its next fight to it. Nothing else changes a rank. */
function unlockedRanks(hero: SavedHero, expedition: ExpeditionState): SavedHero {
  let next = hero
  for (const win of bossVictories(expedition)) {
    if (win.rank + 1 > echoRanksOf(next, win.bossId).rank) next = withEchoRanks(next, win.bossId, { rank: win.rank + 1, fight: win.rank + 1 })
  }
  return next
}

/**
 * The hero with the ranks a finished run gives (the same object when nothing changes). A victory at Echo rank R still unlocks R + 1.
 * Echo climb, while Auto run is on, also sets the next fight on this route to one above the rank just beaten.
 */
function echoRanksAfter(hero: SavedHero, expedition: ExpeditionState): SavedHero {
  const unlocked = unlockedRanks(hero, expedition)
  if (hero.autoRun !== true || hero.autoRunMode !== 'echo' || !isEchoClimbRoute(expedition.id)) return unlocked
  const bossId = echoBossOfRoute(expedition.id)
  if (bossId === null) return unlocked
  const beaten = bossVictories(expedition).filter((win) => win.bossId === bossId).map((win) => win.rank)
  if (beaten.length === 0) return unlocked
  const ranks = echoRanksOf(unlocked, bossId)
  const fight = Math.min(ranks.rank, Math.max(...beaten) + 1)
  return fight === ranks.fight ? unlocked : withEchoRanks(unlocked, bossId, { rank: ranks.rank, fight })
}

/** Words for an Auto run defeat by the climbed boss in Echo climb, or null for an ordinary defeat. */
export function autoRunDefeatNote(hero: Pick<SavedHero, 'autoRunMode'>, expedition: ExpeditionState): string | null {
  if (hero.autoRunMode !== 'echo' || !isEchoClimbRoute(expedition.id) || !expedition.bossLossThisLife) return null
  const bossId = echoBossOfRoute(expedition.id)
  return bossId === null ? null : `the ${bossName(bossId)} won.`
}

/** Safe returns on one route that make it mastered for a hero (GAME_DESIGN §11). */
export const MASTERY_RETURNS = 10

/** Safe returns on a route, and whether the route is mastered. */
export function routeMastery(hero: SavedHero | null, routeId: string | null): { returns: number; mastered: boolean } {
  const returns = hero === null || routeId === null ? 0 : (hero.routeReturns[routeId] ?? 0)
  return { returns, mastered: returns >= MASTERY_RETURNS }
}

/** Fights won per point of gear wear, and how many fights a won elite or boss fight counts as (GAME_DESIGN §8). */
export const WEAR_FIGHTS_PER_POINT = 3
export const WEAR_ELITE_WEIGHT = 2

/** True when the fight the run recorded had an elite or boss enemy. A summon does not count. */
function isHardFight(expedition: ExpeditionState, encounterId: string): boolean {
  const fight = expedition.opening.find((def) => def.id === encounterId) ?? expedition.draw.find((def) => def.id === encounterId)
  if (fight === undefined) return false
  return fight.enemies.some((enemy) => {
    const def = enemyDef(enemy.defId)
    return def !== undefined && (def.elite === true || def.boss === true)
  })
}

/** Durability each equipped piece loses to the fights this run won: floor of the whole run's wear points over 3. */
export function gearWearOf(expedition: ExpeditionState): number {
  let points = 0
  for (const entry of expedition.history) {
    if (entry.outcome !== 'victory') continue
    points += isHardFight(expedition, entry.encounterId) ? WEAR_ELITE_WEIGHT : 1
  }
  return Math.floor(points / WEAR_FIGHTS_PER_POINT)
}

/** The run's equipment with the wear taken off. Stops at 0, and a piece at 0 is disabled. */
export function wornEquipment(expedition: ExpeditionState): ExpeditionState['equipment'] {
  const wear = gearWearOf(expedition)
  return expedition.equipment.map((entry) => {
    const durability = Math.max(0, entry.durability - wear)
    return { ...entry, durability, disabled: entry.disabled || durability === 0 }
  })
}

export function settleExpedition(save: SaveData, now: number | null = null): SaveData {
  const expedition = save.expedition
  if (expedition === null || expedition.outcome === 'ongoing') return save
  const heroId = save.selectedHeroId
  const counted = addContractProgress(recordProgress(save), expedition)
  const progressed = heroId === null ? counted : refreshBoard(counted, heroId)
  const before = purseOf(progressed)
  const materials = { ...before.materials }
  for (const stack of expedition.secured) materials[stack.materialId] = (materials[stack.materialId] ?? 0) + stack.quantity
  const supplies = { ...before.supplies }
  for (const slot of expedition.supplySlots) if (slot !== null) supplies[slot.id] = (supplies[slot.id] ?? 0) + 1
  const purse = {
    ...before,
    materials,
    supplies,
    gold: expedition.depositedGold + (expedition.outcome === 'returned' ? expedition.carriedGold : 0),
    debt: before.debt + expedition.debt,
  }
  const account = expedition.outcome === 'returned' ? reachMilestone(progressed.account, 'first-return') : progressed.account
  const heroes = progressed.heroes.map((hero) => {
    if (hero.id !== selectedHero(progressed)?.id) return hero
    const settledHero: SavedHero = {
      ...echoRanksAfter(hero, expedition),
      equipment: applyDurability(hero.equipment, wornEquipment(expedition)),
      ...withXp(hero, recallXp(hero, expedition.xpEarned ?? 0)),
      bossLossThisLife: hero.bossLossThisLife || expedition.bossLossThisLife,
      ...(expedition.outcome === 'defeat' && now !== null && expedition.recoveryMs > 0 ? { recoveryUntil: now + expedition.recoveryMs } : {}),
      routeReturns:
        expedition.outcome === 'returned' ? { ...hero.routeReturns, [expedition.id]: (hero.routeReturns[expedition.id] ?? 0) + 1 } : hero.routeReturns,
      purse,
    }
    // A node cleared on a defeated run stays due until a later safe return (Step 13.24). So does an elite's unique (Step 14.6).
    return expedition.outcome === 'returned' ? payUniques(payFirstClears(settledHero).hero).hero : settledHero
  })
  const settled: SaveData = { ...progressed, account, heroes, expedition: null }
  const owner = selectedHero(progressed)
  return owner === null ? settled : scaleHeirlooms(settled, owner.id)
}

/**
 * The first-clear rewards a finished safe return will pay when it is settled (Step 13.24): the same list
 * `settleExpedition` pays, for the outcome card. Empty while the run is ongoing, defeated or closed.
 */
export function firstClearPreview(save: SaveData): FirstClearReward[] {
  if (save.expedition?.outcome !== 'returned') return []
  const hero = selectedHero(recordProgress(save))
  return hero === null ? [] : firstClearsDue(hero)
}

/**
 * The uniques a finished safe return will pay when it is settled (Step 14.6), for the outcome card: the ones `settleExpedition`
 * will create. Empty while the run is ongoing, defeated or closed.
 */
export function uniquePreview(save: SaveData): UniqueItemDef[] {
  if (save.expedition?.outcome !== 'returned') return []
  const hero = selectedHero(recordProgress(save))
  return hero === null ? [] : payUniques(hero).paid
}

/**
 * After a fight the run waits for the player: push on to the next walk, or return to town. The wait
 * is derived from the state, so a reload during the wait lands in the same place. `pushedAt` is the
 * fight count the player already chose to push on from.
 */
export function shouldHold(expedition: ExpeditionState, pushedAt: number | null): boolean {
  return (
    expedition.outcome === 'ongoing' &&
    expedition.phase === 'travel' &&
    !expedition.returning &&
    expedition.encounterIndex > 0 &&
    expedition.travelMs === 0 &&
    pushedAt !== expedition.encounterIndex
  )
}

/**
 * The "Stop after N fights" order: this run has fought its N fights, so the hero walks home instead of pushing on.
 * Counts every fight in the run's history. A repeat is a new run and starts again from 0. A null limit never stops.
 */
export function fightLimitReached(expedition: ExpeditionState, limit: number | null): boolean {
  return limit !== null && expedition.history.length >= limit
}

/** True when Auto run is on in the endless mode: the run only ends by a retreat, a defeat or the total fight limit. */
export function isEndlessAutoRun(hero: Pick<SavedHero, 'autoRun' | 'autoRunMode'>): boolean {
  return hero.autoRun === true && hero.autoRunMode === 'endless'
}

/** What the standing orders say at a hold: walk home (`fights`, `hp`, `bag`), wait for the player (`ask`, bag full with the hold order), or `push` on. */
export type HoldVerdict = 'fights' | 'hp' | 'bag' | 'ask' | 'push'

/**
 * The one decision both the away replay and a live Auto run use at a hold, so they cannot drift.
 * Order: the fight limit, then the push-on HP floor, then a nearly full bag (skipped with the `keep` order).
 */
export function decideHold(expedition: ExpeditionState, hero: Pick<SavedHero, 'stopAfterFights' | 'pushOnHpPercent' | 'bagFullOrder' | 'autoRun' | 'autoRunMode'>): HoldVerdict {
  // Endless Auto run (Step 13.26): no standing order walks the hero home. A retreat, a defeat or the total fight limit (decided by the caller) end the run.
  if (isEndlessAutoRun(hero)) return 'push'
  if (fightLimitReached(expedition, hero.stopAfterFights)) return 'fights'
  const hpPercent = (expedition.hero.hp / expedition.hero.maxHp) * 100
  if (hpPercent < hero.pushOnHpPercent) return 'hp'
  if (hero.bagFullOrder !== 'keep' && bagIsFull(expedition)) return hero.bagFullOrder === 'ask' ? 'ask' : 'bag'
  return 'push'
}

/**
 * Why Auto run cannot rerun a route right now, or null when it can. `save` has no run (the finished one is settled).
 * The one decision the live loop and the away replay share: the packed supplies must be in the stash, then the
 * normal start checks (gear, durability, defeat rest, locked nodes). A refusal switches Auto run off.
 */
export function autoRerunRefusal(save: SaveData, routeId: string, now: number | null = null): { kind: 'supplies' | 'blocked'; reason: string } | null {
  const hero = selectedHero(save)
  if (hero === null) return { kind: 'blocked', reason: 'Select a hero first.' }
  if (packFromStash(hero).missing.length > 0) return { kind: 'supplies', reason: 'The packed supplies are not in the stash.' }
  const broken = disabledPieces(hero)
  if (broken.length > 0) {
    const reason = `${broken.join(', ')} ${broken.length === 1 ? 'is' : 'are'} at 0 durability. Repair ${broken.length === 1 ? 'it' : 'them'}.`
    if (hero.autoRepair !== true) return { kind: 'blocked', reason }
    // Repair at home is on, so the gold ran short: say what is missing.
    const need = Object.values(hero.equipment).reduce((sum, item) => sum + (item !== null && item.durability <= 0 ? repairCost(item) : 0), 0)
    const gold = purseOf(save).gold
    return { kind: 'blocked', reason: `${reason} Repair at home could not pay: it costs ${need.toLocaleString('en-US')} g and you have ${gold.toLocaleString('en-US')} g.` }
  }
  const check = canStartRoute(save, routeId, now)
  return check.ok ? null : { kind: 'blocked', reason: check.reason }
}

/** Every node of the route is in the hero's cleared list: the rule for repeating a route on its own. */
export function routeCleared(hero: SavedHero, routeId: string): boolean {
  const route = routes[routeId]
  if (route === undefined) return false
  return route.nodeIds.every((id) => id === 'greyhaven' || hero.clearedNodeIds.includes(id))
}

export type OutcomeSummary = {
  title: string
  lines: string[]
}

function lootText(stacks: readonly { materialId: string; quantity: number }[]): string {
  return stacks.length === 0 ? 'none' : stacks.map((stack) => `${stack.quantity} ${stack.materialId}`).join(', ')
}

/** One equipped piece's wear, as the outcome card shows it. */
export type GearWear = { slot: string; durability: number; maxDurability: number; disabled: boolean }

/** The numbers of a finished expedition, for the outcome card. The same facts as `outcomeSummary`, kept as data. */
export type OutcomeStats = {
  title: string
  fightsWon: number
  /** XP the hero gets, Recall included. */
  xp: number
  /** The part of `xp` that Recall added (0 when none). */
  recall: number
  /** The fight a retreat happened in, counted from 1, or null. */
  retreatedIn: number | null
  /** The fight that was lost, counted from 1, or null. */
  defeatedIn: number | null
  /** Gold the hero is carrying at the end: it comes home after a safe return, and is what is left after the rescue fee after a defeat. */
  carriedGold: number
  rescueFee: number
  debt: number
  recoveryMinutes: number
  secured: { materialId: string; quantity: number }[]
  /** What the safe pouch saved from a defeat. Already included in `secured`. */
  pouchSaved: { materialId: string; quantity: number }[]
  overflow: number
  /** Durability each piece lost to the fights won (applied when the run is settled). */
  gearWear: number
  /** Every equipped piece, as it will be after the wear. */
  gear: GearWear[]
  /** The Echo bosses that fell, with the rank each was fought at. */
  echoWins: { bossId: string; rank: number }[]
  /** A boss fell in this run: the Warden at any rank, or the Sundered Sovereign. */
  bossWon: boolean
  bossLoss: boolean
}

export function outcomeStats(expedition: ExpeditionState, hero: SavedHero | null = null): OutcomeStats {
  const earned = expedition.xpEarned ?? 0
  const xp = hero === null ? earned : recallXp(hero, earned)
  const retreated = expedition.history.find((entry) => entry.outcome === 'retreat')
  const lost = expedition.history.find((entry) => entry.outcome === 'defeat')
  return {
    title: outcomeSummary(expedition).title,
    fightsWon: expedition.history.filter((entry) => entry.outcome === 'victory').length,
    xp,
    recall: xp - earned,
    retreatedIn: retreated === undefined ? null : retreated.index + 1,
    defeatedIn: lost === undefined ? null : lost.index + 1,
    carriedGold: expedition.carriedGold,
    rescueFee: rescueFee(expedition),
    debt: expedition.debt,
    recoveryMinutes: Math.round(expedition.recoveryMs / 60_000),
    secured: expedition.secured.map((stack) => ({ ...stack })),
    pouchSaved: (expedition.savedByPouch ?? []).map((stack) => ({ ...stack })),
    overflow: expedition.overflow,
    gearWear: gearWearOf(expedition),
    gear: wornEquipment(expedition).map((entry) => ({ slot: entry.slot, durability: entry.durability, maxDurability: entry.maxDurability, disabled: entry.disabled })),
    echoWins: bossVictories(expedition),
    bossWon: bossWon(expedition),
    bossLoss: expedition.bossLossThisLife,
  }
}

/** What a finished expedition cost and gained, taken only from its state. */
export function outcomeSummary(expedition: ExpeditionState, hero: SavedHero | null = null): OutcomeSummary {
  const victories = expedition.history.filter((entry) => entry.outcome === 'victory').length
  const retreated = expedition.history.find((entry) => entry.outcome === 'retreat')
  const lines = [`Fights won: ${victories}.`]
  for (const win of bossVictories(expedition)) lines.push(bossFellText(win))
  if (bossWon(expedition)) lines.push('You defeated a boss this life. You can now reincarnate.')
  const earned = expedition.xpEarned ?? 0
  if (earned > 0) {
    const gained = hero === null ? earned : recallXp(hero, earned)
    lines.push(`Experience earned: ${gained}${gained > earned ? ` (Recall +${gained - earned})` : ''}.`)
  }
  const wear = gearWearOf(expedition)
  if (wear > 0) lines.push(`Gear wear: -${wear} durability on each worn piece.`)
  if (expedition.outcome === 'returned') {
    if (retreated !== undefined) lines.push(`You retreated during fight ${retreated.index + 1}. That fight gave no loot or momentum.`)
    lines.push(`Loot secured: ${lootText(expedition.secured)}.`)
    if (expedition.overflow > 0) lines.push(`${expedition.overflow} did not fit in the bag and was lost.`)
    lines.push('Momentum was cleared on arrival.')
    return { title: retreated === undefined ? 'Returned safely' : 'Retreated to Greyhaven', lines }
  }
  if (expedition.outcome === 'defeat') {
    const lost = expedition.history.find((entry) => entry.outcome === 'defeat')
    lines.push(lost === undefined ? 'You were defeated.' : `You were defeated in fight ${lost.index + 1}.`)
    lines.push('Loot outside the safe pouch was destroyed, and momentum was cleared.')
    if ((expedition.savedByPouch ?? []).length > 0) lines.push(`Saved by the safe pouch: ${lootText(expedition.savedByPouch ?? [])}.`)
    lines.push(`Loot kept (secured): ${lootText(expedition.secured)}.`)
    const worn = wornEquipment(expedition).filter((entry) => entry.durability < entry.maxDurability)
    if (worn.length > 0) {
      lines.push(`Gear damaged: ${worn.map((entry) => `${entry.slot} ${entry.durability}/${entry.maxDurability}${entry.disabled ? ' (disabled)' : ''}`).join(', ')}.`)
    }
    lines.push(`Rescue fee: ${rescueFee(expedition)} gold. Gold you carry now: ${expedition.carriedGold}. Debt: ${expedition.debt}.`)
    lines.push(`Recovery wait: ${recoveryText(expedition.recoveryMs)}.`)
    if (expedition.bossLossThisLife) lines.push('A boss defeated you this life. You can now reincarnate.')
    return { title: 'Defeated', lines }
  }
  return { title: 'Expedition running', lines }
}
