import { useSyncExternalStore } from 'react'

import { dealsIn, type PlaceDef } from '../content/places.ts'
import { DUEL_BASIC_ID, gameDefs, scenarios, setupForScenario } from '../content/scenarios.ts'
import { grantPoints, selectedHero, spendAttributes, takeNode, type AttributePlan } from '../persist/character.ts'
import { addDevelopmentItems, equipFromArchive, unequipToArchive } from '../persist/equipment.ts'
import { withSavedPlan } from '../persist/nextLifePlan.ts'
import { buyPurchase, claimHeirloom, reincarnate, type PlannedPurchase, type PurchaseKind } from '../persist/reincarnation.ts'
import type { HeroPurchases } from '../persist/save.ts'
import { abandonContract, acceptContract, collectContract } from '../persist/contracts.ts'
import { advanceTraining, anyTraining, trainHero } from '../persist/training.ts'
import { advanceCrafting, anyCrafting, buyRecipe, grantCraftingKit, planUpgradeAll, queueCraft, queueInfuse, queuePack, queueRankUp, queueSocket, queueUpgrade, spendFreeUpgrade, type CraftRequest, type FreeUpgradeChoice } from '../persist/crafting.ts'
import type { PackId } from '../persist/pack.ts'
import { brewSupply, buyItem, buyMaterial, buySupply, grantGold, payDebt, repairAll, repairOne, sellItem, sellMaterial, wearGear } from '../persist/town.ts'
import type { RosterResult } from '../persist/roster.ts'
import type { EquipmentSlotId, ItemInstance } from '../sim/economy.ts'
import { STEP_MS } from '../sim/constants.ts'
import { savePreparation, type PreparationDraft } from '../persist/preparation.ts'
import { autoContractsStep } from '../persist/autoContracts.ts'
import { autoRepairStep, repairLine } from '../persist/autoRepair.ts'
import { ECHO_BOSS_IDS, WARDEN_ID, bossName, echoBossOfRoute, echoClimbRoute, echoRanksOf, withEchoRanks } from '../persist/echoRanks.ts'
import { autoRerunRefusal, autoRunDefeatNote, beginExpedition, canStartRoute, climbEchoDuringRun, discoverBeyondCleared, newlyDiscovered, outcomeStats, recordProgress, routeMastery, settleExpedition, shouldHold, decideHold } from '../persist/world.ts'
import { requestEscapeNow, returnToTown, stepExpedition, type ExpeditionState } from '../sim/expedition.ts'
import { restoreNotice, combatRules } from '../persist/pastSetup.ts'
import { saveLoadout, saveRuleStacks, saveRules, type RowDraft, type StackDraft } from '../persist/loadout.ts'
import { OFFLINE_MIN_MS, OFFLINE_SUMMARY_MIN_MS, advanceBackground, advanceOffline, createOffline, finishOffline, offlineDone, OFFLINE_CAP_MS, type AwayReport, type Lane, type OfflineState } from '../persist/offline.ts'
import { setPriorityRules } from '../sim/automation.ts'
import { setManualStack, setRuleStacks } from '../sim/stacks.ts'
import { createHero, deleteHero, selectHero, unlockAllSlots, type NewHero } from '../persist/roster.ts'
import {
  clearSave,
  loadSave,
  newSave,
  parseSave,
  serializeSave,
  writeSave,
  type SaveData,
  type StorageLike,
  type TutorialStep,
} from '../persist/save.ts'
import { syncTutorial, tutorialStep } from '../persist/tutorial.ts'
import { createCombat, stepCombat } from '../sim/combat.ts'
import type { CombatState } from '../sim/types.ts'

import { debugLog } from './debug.ts'
import { pushToast, reportMoments, type NoticeMode } from './notices.ts'
import { playDefeat, playVictory } from './sound.ts'
import { momentsBetween, type MomentKind } from '../persist/moments.ts'
import { routes } from '../content/world.ts'
import { createGameLoop } from './loop.ts'

export const PLAYBACK_SPEEDS = [1, 2, 4, 8] as const
/** The playback speed only a mastered route allows. */
export const MASTERED_SPEED = 8
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

const SEED_MIN = -2147483648
const SEED_MAX = 2147483647
const SEED_ERROR = `Seed must be an integer from ${SEED_MIN} through ${SEED_MAX}.`

export type CombatSnapshot = {
  combat: CombatState
  scenarioId: string
  seed: number
  seedText: string
  seedError: string | null
  queueError: string | null
  paused: boolean
  speed: PlaybackSpeed
}

function describeValue(value: unknown): string {
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN'
  if (typeof value === 'string') return JSON.stringify(value)
  if (value === undefined) return 'undefined'
  return String(value)
}

function parseSeed(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed.length === 0 || trimmed.length > 11 || !/^-?\d+$/.test(trimmed)) return null
  const value = BigInt(trimmed)
  if (value < BigInt(SEED_MIN) || value > BigInt(SEED_MAX)) return null
  return Number(value)
}

function assertSpeed(speed: number): asserts speed is PlaybackSpeed {
  if (speed !== 1 && speed !== 2 && speed !== 4 && speed !== 8) {
    throw new Error(`speed must be 1, 2, 4, or 8, received ${describeValue(speed)}`)
  }
}

function assertScenarioId(scenarioId: string): void {
  if (typeof scenarioId !== 'string' || scenarios[scenarioId] === undefined) {
    throw new Error(`unknown scenario ${describeValue(scenarioId)}`)
  }
}

export type SaveStatus = {
  save: SaveData
  /** Set when the stored save was corrupt or from an unknown version. The player can start a new game. */
  loadError: string | null
  /** Where the unreadable save was copied, when the copy worked. */
  backupKey: string | null
  /** Set when the last write failed. The previous save is still stored. */
  writeError: string | null
  bytes: number | null
  /** False when this browser gives no storage. Nothing is saved then. */
  storageAvailable: boolean
}

function browserStorage(): StorageLike | null {
  try {
    const storage = globalThis.localStorage
    return storage ?? null
  } catch {
    return null
  }
}

function saveLogger(message: string, details?: unknown): void {
  debugLog('[save]', message, details)
}

function initialSaveStatus(): SaveStatus {
  const storage = browserStorage()
  if (storage === null) {
    return { save: newSave(), loadError: null, backupKey: null, writeError: null, bytes: null, storageAvailable: false }
  }
  let result
  try {
    result = loadSave(storage, Date.now(), saveLogger)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { save: newSave(), loadError: message, backupKey: null, writeError: null, bytes: null, storageAvailable: true }
  }
  if (result.kind === 'loaded') {
    return { save: discoverBeyondCleared(result.data), loadError: null, backupKey: null, writeError: null, bytes: result.bytes, storageAvailable: true }
  }
  if (result.kind === 'corrupt') {
    return { save: newSave(), loadError: result.reason, backupKey: result.backupKey, writeError: null, bytes: null, storageAvailable: true }
  }
  return { save: newSave(), loadError: null, backupKey: null, writeError: null, bytes: null, storageAvailable: true }
}

let saveStatus: SaveStatus = initialSaveStatus()

export function getSaveStatus(): SaveStatus {
  return saveStatus
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(subscribe, getSaveStatus, getSaveStatus)
}

/**
 * Replace the account's save and write it. Hero creation, allocations, and town actions call this.
 * The combat loop passes `notify` false because it notifies once per frame itself.
 */
export function commitSave(saved: SaveData, reason: string, notify = true): void {
  const synced = syncTutorial(saved)
  if (synced.account.tutorial !== saved.account.tutorial) {
    debugLog('[ui]', 'tutorial step', { from: saved.account.tutorial ?? 'done', to: synced.account.tutorial })
  }
  const next: SaveData = { ...synced, lastSeenAt: Date.now() }
  const storage = browserStorage()
  if (storage === null) {
    saveStatus = { ...saveStatus, save: next }
    if (notify) emit()
    return
  }
  const result = writeSave(storage, next, saveLogger)
  saveLogger('commit', { reason })
  saveStatus = result.ok
    ? { ...saveStatus, save: next, writeError: null, bytes: result.bytes }
    : { ...saveStatus, save: next, writeError: result.reason }
  if (notify) emit()
}

/** Move the first-run coach to a step the player just did. A finished coach stays finished. */
export function advanceTutorial(step: TutorialStep): void {
  const current = tutorialStep(saveStatus.save)
  if (current === 'done' || current === step) return
  debugLog('[ui]', 'tutorial', { step })
  commitSave({ ...saveStatus.save, account: { ...saveStatus.save.account, tutorial: step } }, 'tutorial')
}

/** Create a hero and save. Returns the message to show when it is refused, or null. */
export function createHeroFromUi(request: NewHero): string | null {
  const result = createHero(saveStatus.save, request)
  if (!result.ok) return result.reason
  commitSave(result.save, 'hero created')
  return null
}

/** Select a hero and save. Returns the message to show when it is refused, or null. */
export function chooseHero(heroId: string): string | null {
  const result = selectHero(saveStatus.save, heroId)
  if (!result.ok) return result.reason
  backgroundLanes = backgroundLanes.filter((lane) => lane.heroId !== heroId)
  autoFights = 0
  const promoted = result.save.expedition !== null && saveStatus.save.expedition === null
  if (promoted) {
    // A run the hero kept going in the background is now the live one.
    pushedAt = null
    finishedFights = []
  }
  commitSave(result.save, 'hero selected')
  if (promoted && result.save.expedition?.outcome === 'ongoing') {
    expeditionLoop.resetClock()
    if (!snapshot.paused) expeditionLoop.start()
  }
  return null
}

/** Delete a hero for good. Returns the refusal message, or null. */
export function deleteHeroFromUi(heroId: string): string | null {
  const result = deleteHero(saveStatus.save, heroId)
  if (!result.ok) return result.reason
  commitSave(result.save, 'hero deleted')
  return null
}

/** Spend attribute points for the selected hero in one step. Returns the refusal message, or null. */
export function spendAttributesFromUi(plan: AttributePlan): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  const result = spendAttributes(saveStatus.save, hero.id, plan)
  if (!result.ok) return result.reason
  commitSave(result.save, 'attributes allocated')
  return null
}

/** Spend one skill point on a node for the selected hero. Returns the refusal, or the notice about skills and rules that came back. */
export function takeNodeFromUi(nodeId: string): { error: string | null; notice: string | null } {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return { error: 'Select a hero first.', notice: null }
  const result = takeNode(saveStatus.save, hero.id, nodeId)
  if (!result.ok) return { error: result.reason, notice: null }
  commitSave(result.save, 'node allocated')
  return { error: null, notice: result.restored === undefined ? null : restoreNotice(result.restored) }
}

/** Save a loadout for the selected hero. Returns the message to show and any refusal. */
export function saveLoadoutFromUi(skillIds: readonly string[]): { error: string | null; message: string | null } {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return { error: 'Select a hero first.', message: null }
  const result = saveLoadout(saveStatus.save, hero.id, skillIds)
  if (!result.ok) return { error: result.reason, message: null }
  commitSave(result.save, 'loadout saved')
  const removed =
    result.removedRules === 0
      ? ''
      : ` ${result.removedRules} ${result.removedRules === 1 ? 'rule' : 'rules'} that used a skill you unequipped ${result.removedRules === 1 ? 'was' : 'were'} removed.`
  return { error: null, message: `Loadout saved.${removed}` }
}

/**
 * Save the selected hero's rules. Returns the messages for a refused set, or an empty list.
 * When the combat on screen has the same class and is still running, the rules also go through
 * `setPriorityRules`, so the fight logs a `rulesChanged` line and uses them from the next action.
 */
export function saveRulesFromUi(drafts: readonly RowDraft[], stackDrafts?: readonly StackDraft[]): string[] {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return ['Select a hero first.']
  const result = saveRules(saveStatus.save, hero.id, drafts)
  if (!result.ok) return [result.reason]
  let next = result.save
  if (stackDrafts !== undefined) {
    const stacked = saveRuleStacks(next, hero.id, stackDrafts)
    if (!stacked.ok) return [stacked.reason]
    next = stacked.save
  }
  commitSave(next, 'rules saved', false)
  const saved = selectedHero(next)
  const combat = snapshot.combat
  if (saved !== null && combat.outcome === 'ongoing' && combat.hero.classId === saved.classId) {
    const rules = combatRules(saved)
    setPriorityRules(combat, { rows: rules.priorityRows }, defs)
    if (stackDrafts !== undefined) setRuleStacks(combat, rules.ruleStacks, defs)
    debugLog('[ui]', 'rules applied to the running fight', { rows: saved.priorityRows.length, stacks: saved.ruleStacks.length })
  }
  snapshot = { ...snapshot }
  emit()
  return []
}

/**
 * Pick a rule stack by hand for the running fight, or null for Auto. It lasts until Auto or the end of the
 * fight. An unknown id or a fight that is over changes nothing.
 */
export function pickStackFromUi(id: string | null): void {
  // A live run's fight wins over the scenario fight: it is the one the fight view and the run dock show.
  const combat = saveStatus.save.expedition?.combat ?? snapshot.combat
  if (combat.outcome !== 'ongoing') return
  try {
    setManualStack(combat, defs, id)
  } catch (error) {
    debugLog('[ui]', 'stack pick refused', { id, reason: error instanceof Error ? error.message : String(error) })
    return
  }
  debugLog('[ui]', 'stack picked', { id })
  snapshot = { ...snapshot }
  emit()
}

/** Development builds only. Gives the selected hero points to try the allocation screens. */
export function devGrantPoints(): void {
  if (!import.meta.env.DEV) return
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return
  commitSave(grantPoints(saveStatus.save, hero.id, 6, 4), 'dev grant points')
}

/** Development builds only. Opens all five slots so every pair can be created by hand. */
export function devUnlockAllSlots(): void {
  if (!import.meta.env.DEV) return
  commitSave(unlockAllSlots(saveStatus.save), 'dev unlock slots')
}

/** Drop an unreadable save and start fresh. The corrupt copy stays in storage. */
export function startNewGame(): void {
  const storage = browserStorage()
  if (storage !== null) clearSave(storage)
  saveLogger('new game')
  autoFights = 0
  saveStatus = { ...saveStatus, save: newSave(), loadError: null, backupKey: null, writeError: null, bytes: null }
  commitSave(saveStatus.save, 'new game')
}

/** The whole game as text, for a backup file. */
export function exportSaveText(): string {
  return serializeSave(saveStatus.save)
}

/**
 * Replace the game with a backup. A file that does not read as a valid save is refused and nothing
 * changes. Returns the reason, or null when the game was replaced.
 */
export function importSaveFromText(text: string): string | null {
  const parsed = parseSave(text)
  if (!parsed.ok) return `That file is not a usable save: ${parsed.reason}.`
  pushedAt = null
  autoFights = 0
  finishedFights = []
  discoveryNotices = []
  awayView = { phase: 'idle', progress: 0, summary: null }
  saveStatus = { ...saveStatus, loadError: null, backupKey: null }
  commitSave(parsed.data, 'save imported')
  const running = saveStatus.save.expedition
  expeditionLoop.resetClock()
  if (running !== null && running.outcome === 'ongoing' && !snapshot.paused) expeditionLoop.start()
  return null
}

const defs = gameDefs()
const listeners = new Set<() => void>()

const initialCombat = createCombat(setupForScenario(DUEL_BASIC_ID), defs, 1)

let snapshot: CombatSnapshot = {
  combat: initialCombat,
  scenarioId: DUEL_BASIC_ID,
  seed: 1,
  seedText: '1',
  seedError: null,
  queueError: null,
  paused: false,
  speed: 1,
}

debugLog('[ui]', 'scenario start', {
  scenarioId: snapshot.scenarioId,
  seed: snapshot.seed,
  timeMs: snapshot.combat.timeMs,
  outcome: snapshot.combat.outcome,
})

function emit(): void {
  for (const listener of [...listeners]) listener()
}

function details() {
  return {
    scenarioId: snapshot.scenarioId,
    seed: snapshot.seed,
    speed: snapshot.speed,
    paused: snapshot.paused,
  }
}

function applySteps(count: number): void {
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
    throw new Error(`step count must be a non-negative integer, received ${describeValue(count)}`)
  }
  const combat = snapshot.combat
  if (combat.outcome !== 'ongoing' || count === 0) return
  for (let index = 0; index < count; index += 1) {
    stepCombat(combat, defs)
    if (combat.outcome !== 'ongoing') {
      const end = combat.log[combat.log.length - 1]
      if (combat.outcome === 'victory') playVictory()
      else if (combat.outcome === 'defeat') playDefeat()
      commitSave(saveStatus.save, 'encounter end', false)
      debugLog('[loop]', 'encounter end', {
        scenarioId: snapshot.scenarioId,
        seed: combat.seed,
        outcome: combat.outcome,
        timeMs: combat.timeMs,
        durationMs: end !== undefined && end.type === 'encounterEnd' ? end.timeMs : combat.timeMs,
        events: combat.log.length,
      })
      return
    }
  }
}

const loop = createGameLoop({
  getSpeed: () => allowedSpeed(snapshot.speed),
  isPaused: () => snapshot.paused,
  applySteps,
  notify: () => {
    snapshot = { ...snapshot }
    emit()
  },
  details,
})

/** The fight count the player already chose to push on from. Not saved: a reload asks again. */
let pushedAt: number | null = null

/** True while the run waits for the player to push on or return. */
export function expeditionWaiting(): boolean {
  const expedition = saveStatus.save.expedition
  return expedition !== null && shouldHold(expedition, pushedAt)
}

/** How a moment found now is shown: as a toast while Auto run is on, else on the card. */
function liveMode(): NoticeMode {
  return selectedHero(saveStatus.save)?.autoRun === true ? 'auto' : 'hand'
}

/** Fights fought since Auto run was switched on, across repeated runs. In memory only: switching it on or off, or a reload, starts at 0. */
let autoFights = 0

/** Why Auto run last stopped by itself (a refused rerun, a defeat or the limit), for the Map. In memory only. */
let autoNotice: string | null = null

export function getAutoNotice(): string | null {
  return autoNotice
}

/** The Auto run session count, for the run bar. */
export function getAutoFights(): number {
  return autoFights
}

function setHeroAutoRun(save: SaveData, on: boolean): SaveData {
  const hero = selectedHero(save)
  if (hero === null || (hero.autoRun === true) === on) return save
  return { ...save, heroes: save.heroes.map((entry) => (entry.id === hero.id ? { ...entry, autoRun: on } : entry)) }
}

/** Switch the selected hero's Auto run on or off, saved. Either way the session count restarts at 0. */
export function setAutoRunFromUi(on: boolean): void {
  autoFights = 0
  autoNotice = null
  debugLog('[ui]', 'auto run', { on })
  commitSave(setHeroAutoRun(saveStatus.save, on), 'auto run toggled')
}

/** Set or clear the route that starts when the player leaves with no run. Null turns AFK off. */
export function setAwayRouteFromUi(routeId: string | null): void {
  const hero = selectedHero(saveStatus.save)
  const next = routeId !== null && routes[routeId] !== undefined ? routeId : null
  if (hero === null || hero.awayRouteId === next) return
  debugLog('[ui]', 'away route', { routeId: next })
  commitSave(
    { ...saveStatus.save, heroes: saveStatus.save.heroes.map((entry) => (entry.id === hero.id ? { ...entry, awayRouteId: next } : entry)) },
    'away route toggled',
  )
}

/** Switch the selected hero's Repair at home on or off, saved (the Auto run bar's switch). */
export function setAutoRepairFromUi(on: boolean): void {
  const hero = selectedHero(saveStatus.save)
  if (hero === null || (hero.autoRepair === true) === on) return
  debugLog('[ui]', 'auto repair', { on })
  commitSave({ ...saveStatus.save, heroes: saveStatus.save.heroes.map((entry) => (entry.id === hero.id ? { ...entry, autoRepair: on } : entry)) }, 'auto repair toggled')
}

/** True when the session limit is set and reached. */
function autoLimitReached(limit: number | null | undefined): boolean {
  return limit != null && autoFights >= limit
}

/** The run ended safely under Auto run: stop for good at the session limit or a defeat, else repeat the route when the orders allow it. */
function afterAutoRun(expedition: ExpeditionState): void {
  const hero = selectedHero(saveStatus.save)
  if (hero === null || hero.autoRun !== true) return
  if (expedition.outcome === 'defeat' || autoLimitReached(hero.autoRunMaxFights)) {
    const wardenLost = expedition.outcome === 'defeat' ? autoRunDefeatNote(hero, expedition) : null
    autoNotice = expedition.outcome === 'defeat' ? (wardenLost === null ? 'Auto run stopped: the hero was defeated.' : `Auto run stopped: ${wardenLost}`) : 'Auto run stopped: the total fight limit was reached.'
    debugLog('[ui]', 'auto run stopped', { outcome: expedition.outcome, route: expedition.id, wardenLost })
    pushToast(autoNotice)
    autoFights = 0
    saveStatus = { ...saveStatus, save: setHeroAutoRun(saveStatus.save, false) }
    commitSave(saveStatus.save, 'auto run ended')
    return
  }
  if (expedition.outcome !== 'returned') return
  // Rerun the same route on any route the hero can start: the normal start checks decide, and a refusal stops Auto run.
  const routeId = expedition.id
  const climbed = echoBossOfRoute(routeId)
  const rankBefore = climbed === null ? null : echoRanksOf(hero, climbed).fight
  const beforeSettle = saveStatus.save
  const stats = outcomeStats(expedition, hero)
  const loot = expedition.secured.reduce((sum, stack) => sum + stack.quantity, 0)
  commitSave(settleExpedition(beforeSettle, Date.now()), 'expedition settled')
  const settledHero = selectedHero(saveStatus.save)
  if (hero.autoRunMode === 'echo' && climbed !== null && settledHero !== null) debugLog('[ui]', 'echo climb', { route: routeId, bossId: climbed, before: rankBefore, after: echoRanksOf(settledHero, climbed).fight })
  if (expedition.outcome === 'returned') {
    const contracts = autoContractsStep(saveStatus.save, routeId)
    if (contracts.save !== saveStatus.save) commitSave(contracts.save, 'auto run contracts')
    const repair = autoRepairStep(saveStatus.save)
    if (repair.repaired > 0) {
      commitSave(repair.save, 'auto run repair')
      pushToast(repairLine(repair.repaired, repair.gold))
    }
    if (repair.unaffordable > 0) pushToast(`Repair at home skipped ${repair.unaffordable} ${repair.unaffordable === 1 ? 'piece' : 'pieces'}: not enough gold.`)
  }
  // The outcome card is skipped under Auto run, so its summary and moments come as toasts.
  pushToast(`${routes[routeId]?.name ?? routeId}: ${stats.fightsWon} ${stats.fightsWon === 1 ? 'fight' : 'fights'} won, +${stats.carriedGold} g, ${loot} loot.`)
  reportMoments(momentsBetween(beforeSettle, saveStatus.save), 'auto')
  const refusal = autoRerunRefusal(saveStatus.save, routeId, Date.now())
  const reason = refusal !== null ? refusal.reason : startExpeditionFromUi(routeId)
  if (reason === null) return
  autoFights = 0
  autoNotice = `Auto run stopped: ${reason}`
  pushToast(autoNotice)
  saveStatus = { ...saveStatus, save: setHeroAutoRun(saveStatus.save, false) }
  commitSave(saveStatus.save, 'auto run ended')
}

/** Places discovered during this run, for the run's panels. In memory only. */
let discoveryNotices: string[] = []
/** Places discovered since the player last opened the Map tab. In memory only. */
let unseenDiscoveries = 0

export function getDiscoveryNotices(): readonly string[] {
  return discoveryNotices
}

export function getUnseenDiscoveries(): number {
  return unseenDiscoveries
}

/** The player opened the Map tab and saw what was found. */
export function clearUnseenDiscoveries(): void {
  if (unseenDiscoveries === 0) return
  unseenDiscoveries = 0
  saveStatus = { ...saveStatus }
  emit()
}

/** A fight that has ended, kept so its log and final state can be read after the panel moves on. */
export type FinishedFight = { fight: number; encounterId: string; combat: CombatState; firstTutorialFight: boolean }

const KEPT_FIGHTS = 10
let finishedFights: FinishedFight[] = []

/** The most recent finished fights of this run, oldest first. Kept in memory only: a reload clears them. */
export function getFinishedFights(): readonly FinishedFight[] {
  return finishedFights
}

/** Advance the running expedition by this many simulation steps. The clock calls this each frame. */
export function advanceExpedition(count: number): void {
  // While the tab is hidden the clock does not run; the catch-up counts that time when it returns.
  if (catchingUp || (typeof document !== 'undefined' && document.hidden)) return
  const expedition = saveStatus.save.expedition
  if (expedition === null || expedition.outcome !== 'ongoing') return
  const fights = expedition.history.length
  const phase = expedition.phase
  for (let index = 0; index < count; index += 1) {
    if (shouldHold(expedition, pushedAt)) {
      const hero = selectedHero(saveStatus.save)
      const auto = hero?.autoRun === true
      if (hero === null) break
      if (auto && autoLimitReached(hero.autoRunMaxFights)) {
        // The Auto run session limit: walk home. Auto run switches itself off once the run is home.
        returnToTown(expedition)
        debugLog('[ui]', 'auto run session limit reached, walking home', { fight: expedition.encounterIndex })
      } else {
        // The same decision the away replay makes. Without Auto run only the "Stop after N fights" order acts on its own.
        const verdict = decideHold(expedition, hero)
        if (verdict === 'fights' || (auto && (verdict === 'hp' || verdict === 'bag' || verdict === 'ask'))) {
          returnToTown(expedition)
          debugLog('[ui]', 'walking home on the standing orders', { verdict, fight: expedition.encounterIndex })
        } else if (auto && verdict === 'push') {
          pushedAt = expedition.encounterIndex
        } else break
      }
    }
    const inFight = expedition.combat
    const before = expedition.history.length
    stepExpedition(expedition, defs)
    if (expedition.history.length > before && selectedHero(saveStatus.save)?.autoRun === true) autoFights += 1
    if (inFight !== null && expedition.history.length > before) {
      const entry = expedition.history[expedition.history.length - 1]
      if (entry?.outcome === 'victory') playVictory()
      else if (entry?.outcome === 'defeat') playDefeat()
      if (entry !== undefined) {
        // Capture this before a defeat advances the coach from "bank" to "fee".
        const firstTutorialFight = entry.index === 0 && tutorialStep(saveStatus.save) === 'bank'
        finishedFights = [...finishedFights, { fight: entry.index + 1, encounterId: entry.encounterId, combat: inFight, firstTutorialFight }].slice(-KEPT_FIGHTS)
      }
    }
    if (expedition.outcome !== 'ongoing') break
  }
  const moved = expedition.history.length !== fights || expedition.phase !== phase || expedition.outcome !== 'ongoing'
  if (!moved) return
  const discoveredBefore = saveStatus.save.account.discoveries
  const echoBefore = selectedHero(saveStatus.save)
  saveStatus = { ...saveStatus, save: recordProgress(saveStatus.save) }
  saveStatus = { ...saveStatus, save: climbEchoDuringRun(saveStatus.save) }
  const echoAfter = selectedHero(saveStatus.save)
  if (echoBefore !== null && echoAfter !== null) {
    for (const bossId of ECHO_BOSS_IDS) {
      const was = echoRanksOf(echoBefore, bossId)
      const now = echoRanksOf(echoAfter, bossId)
      const whose = bossId === WARDEN_ID ? '' : `${bossName(bossId)} `
      if (now.rank > was.rank) {
        debugLog('[ui]', 'echo rank climbed', { bossId, from: was.rank, to: now.rank, fightRank: now.fight })
        pushToast(`${whose}Echo rank ${now.rank} unlocked.`)
      } else if (now.fight > was.fight) {
        debugLog('[ui]', 'echo fight rank climbed', { bossId, from: was.fight, to: now.fight })
        pushToast(`The next ${bossId === WARDEN_ID ? 'Warden' : bossName(bossId)} is Echo rank ${now.fight}.`)
      }
    }
  }
  const found = newlyDiscovered(discoveredBefore, saveStatus.save.account.discoveries)
  if (found.length > 0) {
    discoveryNotices = [...discoveryNotices, ...found]
    unseenDiscoveries += found.length
    reportMoments(
      found.map((text) => ({ kind: 'discovery', text })),
      liveMode(),
    )
  }
  if (expedition.history.length !== fights || expedition.outcome !== 'ongoing') {
    commitSave(saveStatus.save, expedition.outcome === 'ongoing' ? 'encounter end' : 'expedition end', false)
  }
  if (expedition.outcome !== 'ongoing') afterAutoRun(expedition)
}

/**
 * The walk between fights plays this many times faster than the player's speed. The simulation still
 * spends the whole 20-second journey, so regeneration, Readiness and Fury drain keep their ratios.
 */
export const TRAVEL_SPEEDUP = 8

/** The same walk on a route the hero has mastered. */
export const MASTERED_TRAVEL_SPEEDUP = 16

/** How much faster the walk plays right now: more on a mastered route. */
export function travelSpeedup(): number {
  return routeMastery(selectedHero(saveStatus.save), speedRouteId()).mastered ? MASTERED_TRAVEL_SPEEDUP : TRAVEL_SPEEDUP
}

/** Playback speed for the expedition clock: faster on the road, the chosen speed in a fight. */
export function expeditionSpeed(): number {
  const expedition = saveStatus.save.expedition
  const walking = expedition !== null && expedition.phase === 'travel' && expedition.combat === null
  const speed = allowedSpeed(snapshot.speed)
  return walking ? speed * travelSpeedup() : speed
}

const expeditionLoop = createGameLoop({
  getSpeed: expeditionSpeed,
  isPaused: () => snapshot.paused,
  applySteps: advanceExpedition,
  notify: () => {
    saveStatus = { ...saveStatus }
    emit()
  },
  details: () => ({ scenarioId: 'expedition', seed: saveStatus.save.expedition?.seed ?? 0, speed: snapshot.speed, paused: snapshot.paused }),
})

/** The route whose mastery decides the x8 speed: the live run's, else the last one started. */
function speedRouteId(): string | null {
  return saveStatus.save.expedition?.id ?? lastRouteId
}

/** x8 is allowed on a route the selected hero has mastered (10 safe returns). */
export function masteredSpeedAllowed(): boolean {
  return routeMastery(selectedHero(saveStatus.save), speedRouteId()).mastered
}

/** The speed that really applies: x8 falls back to x4 when the route is not mastered. */
function allowedSpeed(speed: number): number {
  return speed === MASTERED_SPEED && !masteredSpeedAllowed() ? 4 : speed
}

/** Start the expedition clock when a run is on the save, such as after a reload. Returns the cleanup. */
export function startExpeditionLoop(): () => void {
  const running = saveStatus.save.expedition
  if (running !== null && running.outcome === 'ongoing') expeditionLoop.start()
  return () => {
    expeditionLoop.stop()
  }
}

/** Why the preparation form holds changes that are not saved, or null. Start is refused while this is set. */
let preparationProblem: string | null = null

export function getPreparationProblem(): string | null {
  return preparationProblem
}

export function setPreparationProblem(message: string | null): void {
  if (message === preparationProblem) return
  preparationProblem = message
  saveStatus = { ...saveStatus }
  emit()
}

/** Whether a route can start right now, judged on the live clock so a defeat's rest counts down. */
export function canStartRouteNow(save: SaveData, routeId: string): ReturnType<typeof canStartRoute> {
  if (preparationProblem !== null) return { ok: false, reason: preparationProblem }
  return canStartRoute(save, routeId, Date.now())
}

/** Start a run on a route for the selected hero. Returns the reason it was refused, or null. */
export function startExpeditionFromUi(routeId: string): string | null {
  // Echo climb takes a late boss's route or the Bastion gate, and fights that boss at its highest unlocked rank.
  let save = saveStatus.save
  const climber = selectedHero(save)
  let route = routeId
  if (climber?.autoRun === true && climber.autoRunMode === 'echo') {
    route = echoClimbRoute(routeId)
    const bossId = echoBossOfRoute(route)
    const ranks = bossId === null ? null : echoRanksOf(climber, bossId)
    if (bossId !== null && ranks !== null && ranks.fight < ranks.rank) {
      save = { ...save, heroes: save.heroes.map((entry) => (entry.id === climber.id ? withEchoRanks(entry, bossId, { rank: ranks.rank, fight: ranks.rank }) : entry)) }
    }
  }
  const check = canStartRouteNow(save, route)
  if (!check.ok) return check.reason
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  const seed = (buffer[0] ?? 1) | 0
  const begun = beginExpedition(save, route, seed, Date.now())
  if (!begun.ok) return begun.reason
  pushedAt = null
  lastRouteId = route
  finishedFights = []
  discoveryNotices = []
  debugLog('[ui]', 'expedition start', { routeId: route, seed, echo: climber?.autoRunMode === 'echo' })
  commitSave(begun.save, 'expedition start')
  expeditionLoop.resetClock()
  if (!snapshot.paused) expeditionLoop.start()
  return null
}

/** The player chose to push on from the fight the run is waiting after. */
export function pushOnFromUi(): void {
  const expedition = saveStatus.save.expedition
  if (expedition === null || !shouldHold(expedition, pushedAt)) return
  pushedAt = expedition.encounterIndex
  debugLog('[ui]', 'push on', { fight: expedition.encounterIndex })
  saveStatus = { ...saveStatus }
  emit()
}

/** The player chose to walk back to town. Only works while the run waits between fights. */
export function returnFromUi(): string | null {
  const expedition = saveStatus.save.expedition
  if (expedition === null) return 'No expedition is running.'
  try {
    returnToTown(expedition)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  debugLog('[ui]', 'return to town', { fight: expedition.encounterIndex })
  commitSave(saveStatus.save, 'return to town')
  return null
}

/** Start an escape attempt at the next step, whatever the hero's HP. Nothing happens outside a live fight. */
export function escapeNowFromUi(): void {
  const expedition = saveStatus.save.expedition
  if (expedition === null || !requestEscapeNow(expedition)) return
  debugLog('[ui]', 'escape now', { fight: expedition.encounterIndex })
  emit()
}

/** Switch the run's auto-escape off or back on. Takes effect on the next escape check, mid-fight included. */
export function setAutoEscapeFromUi(on: boolean): void {
  const expedition = saveStatus.save.expedition
  if (expedition === null || expedition.outcome !== 'ongoing') return
  expedition.autoEscapeOff = !on
  debugLog('[ui]', 'auto-escape', { on })
  commitSave(saveStatus.save, 'auto-escape toggled')
}

/**
 * Switch the selected hero's "run a cleared route again" setting while a run is out. It is the same
 * `repeatRoute` field the Preparation checkbox sets, so nothing new is saved. Only a mastered route allows it.
 */
export function setRepeatRouteFromUi(on: boolean): string | null {
  const save = saveStatus.save
  const hero = selectedHero(save)
  const expedition = save.expedition
  if (hero === null || expedition === null) return 'No expedition is running.'
  if (!routeMastery(hero, expedition.id).mastered) return 'Repeating can be switched during a run only on a mastered route.'
  if (hero.repeatRoute === on) return null
  commitSave({ ...save, heroes: save.heroes.map((entry) => (entry.id === hero.id ? { ...entry, repeatRoute: on } : entry)) }, 'repeat toggled')
  return null
}

/** Save the preparation for the selected hero. Returns the messages for a refused draft. */
export function savePreparationFromUi(draft: PreparationDraft): string[] {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return ['Select a hero first.']
  const result = savePreparation(saveStatus.save, hero.id, draft)
  if (!result.ok) return [result.reason]
  commitSave(result.save, 'preparation saved')
  return []
}

/** Move a worn item of the selected hero into the archive. Returns the reason it was refused, or null. */
export function unequipFromUi(slot: EquipmentSlotId): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  const result = unequipToArchive(saveStatus.save, hero.id, slot)
  if (!result.ok) return result.reason
  commitSave(result.save, 'unequipped')
  return null
}

/** Equip an archive item for the selected hero. Returns the reason it was refused, or null. */
export function equipFromUi(itemId: string, slot: EquipmentSlotId | null): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  const result = equipFromArchive(saveStatus.save, hero.id, itemId, slot)
  if (!result.ok) return result.reason
  commitSave(result.save, 'equipped')
  return null
}

/** Development builds only. Adds a spread of weapons to the archive. */
export function devAddItems(): void {
  if (!import.meta.env.DEV) return
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return
  commitSave(addDevelopmentItems(saveStatus.save, hero.id), 'dev add items')
}

function applyTown(result: RosterResult, reason: string): string | null {
  if (!result.ok) return result.reason
  commitSave(result.save, reason)
  return null
}

/** Town services for the account and the selected hero. Each returns the refusal message, or null. */
export function sellMaterialFromUi(materialId: string, quantity: number): string | null {
  return applyTown(sellMaterial(saveStatus.save, materialId, quantity), 'sold material')
}

export function buyMaterialFromUi(materialId: string, quantity: number): string | null {
  return applyTown(buyMaterial(saveStatus.save, materialId, quantity), 'bought material')
}

export function sellItemFromUi(itemId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  const owned = hero === null ? [] : [...Object.values(hero.equipment), ...hero.purse.archive]
  const item = owned.find((entry) => entry?.id === itemId)
  const refusal = applyTown(sellItem(saveStatus.save, itemId), 'sold item')
  if (item?.heirloom !== undefined) debugLog('[ui]', 'heirloom sell', { itemId, heroLevel: hero?.progress.level ?? null, cap: item.heirloom.cap, refusal })
  return refusal
}

export type BuyItemFromUiResult = { ok: true; itemId: string; heroId: string } | { ok: false; reason: string }

/** Buy a shop piece into the selected hero's archive. Success returns the new instance id, not the base id. */
export function buyItemFromUi(baseId: string): BuyItemFromUiResult {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) {
    debugLog('[ui]', 'buy item refused', { baseId, reason: 'Select a hero first.' })
    return { ok: false, reason: 'Select a hero first.' }
  }
  const result = buyItem(saveStatus.save, hero.id, baseId)
  if (!result.ok) {
    debugLog('[ui]', 'buy item refused', { baseId, heroId: hero.id, reason: result.reason })
    return { ok: false, reason: result.reason }
  }
  commitSave(result.save, 'bought item')
  debugLog('[ui]', 'buy item', { baseId, heroId: hero.id, itemId: result.itemId, archive: selectedHero(saveStatus.save)?.purse.archive.length ?? 0 })
  return { ok: true, itemId: result.itemId, heroId: hero.id }
}

export function brewSupplyFromUi(supplyId: string, quantity = 1): string | null {
  return applyTown(brewSupply(saveStatus.save, supplyId, quantity), 'brewed supply')
}

export function buySupplyFromUi(supplyId: string, quantity = 1): string | null {
  return applyTown(buySupply(saveStatus.save, supplyId, quantity), 'bought supply')
}

export function repairOneFromUi(itemId: string): string | null {
  return applyTown(repairOne(saveStatus.save, itemId), 'repaired item')
}

export function repairAllFromUi(only?: (item: ItemInstance) => boolean): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(repairAll(saveStatus.save, hero.id, only), 'repaired all')
}

export function payDebtFromUi(amount: number): string | null {
  return applyTown(payDebt(saveStatus.save, amount), 'paid debt')
}

/** Development builds only. Adds gold and wears the hero's gear down to try the shop and repair. */
export function devTownTools(kind: 'gold' | 'wear'): void {
  if (!import.meta.env.DEV) return
  const hero = selectedHero(saveStatus.save)
  const next =
    kind === 'gold' ? grantGold(saveStatus.save, 500) : hero === null ? saveStatus.save : wearGear(saveStatus.save, hero.id)
  commitSave(next, `dev ${kind}`)
}

/** What the last crafting jobs produced. Not saved: it only fills the screen's notices. */
let craftNotices: string[] = []

export function getCraftNotices(): readonly string[] {
  return craftNotices
}

/** Crafts finished since the player last opened a gear shop. In memory only, so a reload clears it. */
let unseenCrafts: string[] = []

/** The base item of every craft finished and not yet seen. */
export function getUnseenCrafts(): readonly string[] {
  return unseenCrafts
}

/** The player opened a gear shop and saw the crafts that shop handles; other shops keep their badges. */
export function clearUnseenCrafts(place: PlaceDef): void {
  const remaining = unseenCrafts.filter((baseId) => !dealsIn(place, baseId))
  if (remaining.length === unseenCrafts.length) return
  unseenCrafts = remaining
  saveStatus = { ...saveStatus }
  emit()
}

/**
 * Let real time pass for every hero's crafting queue. Crafting runs on the wall clock, not on the
 * combat viewer's speed or pause, so a paused viewer or a tab in the background does not hold it up.
 */
export function advanceCraftingBy(elapsedMs: number): void {
  if ((!anyCrafting(saveStatus.save) && !anyTraining(saveStatus.save)) || !(elapsedMs > 0)) return
  const before = saveStatus.save
  const result = advanceCrafting(before, elapsedMs)
  const drilled = advanceTraining(result.save, elapsedMs)
  saveStatus = { ...saveStatus, save: drilled.save }
  if (result.finished.length > 0 || drilled.finished.length > 0) {
    craftNotices = [...craftNotices, ...result.finished.map((notice) => notice.text), ...drilled.finished.map((notice) => notice.text)].slice(-5)
    unseenCrafts = [...unseenCrafts, ...result.finished.map((notice) => notice.baseId)]
    commitSave(saveStatus.save, 'craft finished', false)
    if (drilled.finished.length > 0) reportMoments(momentsBetween(before, saveStatus.save), liveMode())
  }
}

const CRAFT_TICK_MS = 500
let lastCraftTickAt = 0

function tickCrafting(): void {
  if (catchingUp) return
  const now = Date.now()
  const elapsed = now - lastCraftTickAt
  lastCraftTickAt = now
  const crafting = anyCrafting(saveStatus.save) || anyTraining(saveStatus.save)
  advanceCraftingBy(elapsed)
  if (crafting || craftNotices.length > 0) {
    saveStatus = { ...saveStatus }
    emit()
  }
}

/** Start the crafting clock. It ticks twice a second and again when the tab comes back, counting the real time that passed. */
export function startTownLoop(): () => void {
  lastCraftTickAt = Date.now()
  const timer = setInterval(tickCrafting, CRAFT_TICK_MS)
  const onVisible = () => {
    if (document.visibilityState === 'visible') tickCrafting()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

// ---- Offline catch-up (GAME_DESIGN §11) ----

export type AwayView = {
  phase: 'idle' | 'running' | 'summary'
  /** 0 to 1 while a catch-up runs. */
  progress: number
  summary: AwayReport | null
}

let awayView: AwayView = { phase: 'idle', progress: 0, summary: null }
let catchingUp = false
let offlineState: OfflineState | null = null
let offlineTotalSteps = 1
/** When the tab was last hidden. Null while it is visible. */
let hiddenAt: number | null = null

export function getAwayView(): AwayView {
  return awayView
}

/** The player read the summary. */
export function dismissAway(): void {
  awayView = { phase: 'idle', progress: 0, summary: null }
  saveStatus = { ...saveStatus }
  emit()
}

function finishCatchUp(): void {
  const state = offlineState
  if (state === null) return
  const { save, summary } = finishOffline(state)
  offlineState = null
  catchingUp = false
  pushedAt = state.lanes[0]?.pushedAt ?? null
  // Auto run's session count carries on from what was played while away; if the replay switched it off, say why.
  const away = summary.heroes[0]
  autoFights = selectedHero(save)?.autoRun === true ? (state.lanes[0]?.autoFights ?? 0) : 0
  if (away?.autoRan === true && selectedHero(save)?.autoRun !== true) {
    autoNotice =
      away.stopped === 'autoLimit' ? 'Auto run stopped: the total fight limit was reached.' :
      away.stopped === 'defeat' ? 'Auto run stopped: the hero was defeated.' :
      `Auto run stopped: ${away.note ?? 'the next run could not start.'}`
  }
  const before = saveStatus.save
  saveStatus = { ...saveStatus, save }
  commitSave(save, 'offline catch-up', false)
  reportMoments(momentsBetween(before, save), 'away')
  if (summary.discovered.length > 0) {
    discoveryNotices = [...discoveryNotices, ...summary.discovered]
    unseenDiscoveries += summary.discovered.length
  }
  unseenCrafts = [...unseenCrafts, ...summary.craftBaseIds]
  lastCraftTickAt = Date.now()
  lastBackgroundAt = Date.now()
  backgroundLanes = []
  awayView = summary.replayedMs >= OFFLINE_SUMMARY_MIN_MS ? { phase: 'summary', progress: 1, summary } : { phase: 'idle', progress: 0, summary: null }
  const running = saveStatus.save.expedition
  if (running !== null && running.outcome === 'ongoing') {
    expeditionLoop.resetClock()
    if (!snapshot.paused) expeditionLoop.start()
  }
  saveStatus = { ...saveStatus }
  emit()
}

function runCatchUpChunk(): void {
  const state = offlineState
  if (state === null) return
  const started = performance.now()
  do {
    advanceOffline(state, 4000)
  } while (!offlineDone(state) && performance.now() - started < 12)
  if (offlineDone(state)) {
    finishCatchUp()
    return
  }
  awayView = { phase: 'running', progress: 1 - state.stepsLeft / offlineTotalSteps, summary: null }
  saveStatus = { ...saveStatus }
  emit()
  setTimeout(runCatchUpChunk, 0)
}

/** Replay time away in small chunks so the page stays responsive. `crafting` is false when the craft clock already counted it. */
function beginCatchUp(awayMs: number, crafting: boolean): void {
  if (catchingUp || saveStatus.save.heroes.length === 0 || !(awayMs >= OFFLINE_MIN_MS)) return
  const state = createOffline(saveStatus.save, awayMs, crafting, autoFights)
  if (state.stepsLeft <= 0) return
  catchingUp = true
  offlineState = state
  offlineTotalSteps = state.stepsLeft
  debugLog('[ui]', 'offline catch-up', { awayMs, steps: state.stepsLeft })
  awayView = { phase: 'running', progress: 0, summary: null }
  saveStatus = { ...saveStatus }
  emit()
  setTimeout(runCatchUpChunk, 0)
}

const HEARTBEAT_MS = 10_000

/** Replay state of the heroes that run in the background while the page is open. */
let backgroundLanes: Lane[] = []
/** Wall-clock time the background heroes have been advanced to. Null until the watch starts. */
let lastBackgroundAt: number | null = null

/**
 * Advance the heroes that are not selected by the time since the last tick. Every save stamps `lastSeenAt` at
 * or after the time ticked here, so a later catch-up never replays time this has already played.
 */
function tickBackground(): void {
  if (catchingUp) return
  const now = Date.now()
  if (lastBackgroundAt === null || now < lastBackgroundAt) {
    lastBackgroundAt = now
    return
  }
  const steps = Math.min(Math.floor((now - lastBackgroundAt) / STEP_MS), Math.floor(OFFLINE_CAP_MS / STEP_MS))
  if (steps < 1) return
  lastBackgroundAt = now - lastBackgroundAt > OFFLINE_CAP_MS ? now : lastBackgroundAt + steps * STEP_MS
  const result = advanceBackground(saveStatus.save, backgroundLanes, steps)
  backgroundLanes = result.lanes
  saveStatus = { ...saveStatus, save: result.save }
}

/**
 * Watch for time away. On start it replays the time since the game last saw the player. While the
 * game runs it stamps the save every few seconds and when the tab hides, and replays the hidden time
 * when the tab returns. Returns the cleanup.
 */
export function startOfflineWatch(): () => void {
  const last = saveStatus.save.lastSeenAt
  if (last !== null) beginCatchUp(Date.now() - last, true)
  lastBackgroundAt = Date.now()
  const stamp = () => {
    if (catchingUp || saveStatus.save.heroes.length === 0) return
    tickBackground()
    commitSave(saveStatus.save, 'seen')
  }
  const onVisibility = () => {
    if (document.hidden) {
      hiddenAt = Date.now()
      stamp()
    } else if (hiddenAt !== null) {
      const away = Date.now() - hiddenAt
      hiddenAt = null
      beginCatchUp(away, false)
    }
  }
  const timer = setInterval(() => {
    if (!document.hidden) stamp()
  }, HEARTBEAT_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', stamp)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', stamp)
  }
}

export function queueCraftFromUi(request: CraftRequest): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queueCraft(saveStatus.save, hero.id, request), 'craft queued')
}

export function trainHeroFromUi(): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(trainHero(saveStatus.save, hero.id), 'trained hero')
}

export function queueSocketFromUi(itemId: string, materialId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queueSocket(saveStatus.save, hero.id, itemId, materialId), 'socket queued')
}

/** Spend a free upgrade token (Step 13.24) on an item. Returns the refusal, or null. */
export function spendFreeUpgradeFromUi(itemId: string, choice: FreeUpgradeChoice): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(spendFreeUpgrade(saveStatus.save, hero.id, itemId, choice), 'free upgrade used')
}

export function queuePackFromUi(packId: PackId, materialId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queuePack(saveStatus.save, hero.id, packId, materialId), 'pack queued')
}

export function queueInfuseFromUi(itemId: string, modifierId: string, materialId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queueInfuse(saveStatus.save, hero.id, itemId, modifierId, materialId), 'infuse queued')
}

export function queueRankUpFromUi(itemId: string, index: number, materialId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queueRankUp(saveStatus.save, hero.id, itemId, index, materialId), 'rank up queued')
}

export function buyRecipeFromUi(modifierId: string): string | null {
  return applyTown(buyRecipe(saveStatus.save, modifierId), 'recipe learned')
}

export function queueUpgradeFromUi(itemId: string, materialId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(queueUpgrade(saveStatus.save, hero.id, itemId, materialId), 'upgrade queued')
}

/** Queue every upgrade the plan lists, in one save. Stops at the first refusal and keeps what was queued before it. */
export function queueUpgradeAllFromUi(materialId: string, accepts: (baseId: string) => boolean): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  const plan = planUpgradeAll(saveStatus.save, hero, materialId, accepts)
  if (plan.jobs.length === 0) return 'Nothing to queue with this material.'
  let next = saveStatus.save
  let refusal: string | null = null
  let queued = 0
  for (const job of plan.jobs) {
    const result = queueUpgrade(next, hero.id, job.itemId, materialId)
    if (!result.ok) {
      refusal = result.reason
      break
    }
    next = result.save
    queued += 1
  }
  if (queued > 0) commitSave(next, 'upgrades queued')
  return refusal
}

/** Development builds only. Learns every recipe and adds materials and gold. */
export function devCraftingKit(): void {
  if (!import.meta.env.DEV) return
  commitSave(grantCraftingKit(saveStatus.save), 'dev crafting kit')
}

export function acceptContractFromUi(contractId: string): string | null {
  return applyTown(acceptContract(saveStatus.save, contractId), 'contract accepted')
}

export function abandonContractFromUi(contractId: string): string | null {
  return applyTown(abandonContract(saveStatus.save, contractId), 'contract abandoned')
}

/** Collect a finished contract. The selected hero gets the experience. */
export function collectContractFromUi(contractId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero to collect the experience.'
  const before = saveStatus.save
  const refusal = applyTown(collectContract(before, hero.id, contractId), 'contract collected')
  if (refusal === null) reportMoments(momentsBetween(before, saveStatus.save), 'hand')
  return refusal
}

/** Reincarnate the selected hero, keeping each chosen item as an heirloom. Returns the refusal, or null. */
export function reincarnateFromUi(heirloomItemIds: readonly string[], plan: readonly PlannedPurchase[] = []): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  debugLog('[ui]', 'reincarnate heirlooms', { ids: heirloomItemIds, plan })
  const refusal = applyTown(reincarnate(saveStatus.save, hero.id, heirloomItemIds, plan), 'reincarnated')
  if (refusal === null) {
    const worn = selectedHero(saveStatus.save)
    const equipped = worn === null ? [] : Object.values(worn.equipment).flatMap((item) => (item?.heirloom?.heroId === worn.id ? [item.id] : []))
    debugLog('[ui]', 'heirlooms equipped', { ids: equipped })
  }
  return refusal
}

/** Save the between-lives planner's plan on the selected hero (Step 13.43); a plan equal to the starting state removes it. */
export function saveNextLifePlanFromUi(plan: readonly PlannedPurchase[], picks: readonly string[]): void {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return
  const next = withSavedPlan(hero, plan, picks)
  commitSave({ ...saveStatus.save, heroes: saveStatus.save.heroes.map((entry) => (entry.id === hero.id ? next : entry)) }, 'next life plan')
}

/** Make an item an heirloom of the selected hero now, using a free slot. Returns the refusal, or null. */
export function claimHeirloomFromUi(itemId: string): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(claimHeirloom(saveStatus.save, hero.id, itemId), 'heirloom claimed')
}

/** Spend the selected hero's Legacy. Returns the refusal, or null. */
export function buyPurchaseFromUi(kind: PurchaseKind, attribute?: keyof HeroPurchases['attributeSeeds']): string | null {
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return 'Select a hero first.'
  return applyTown(buyPurchase(saveStatus.save, hero.id, kind, attribute), 'legacy purchase')
}

/** Development builds only. Marks a boss loss, or adds Legacy, so the reincarnation screen can be tried. */
export function devLegacyTools(kind: 'bossLoss' | 'legacy'): void {
  if (!import.meta.env.DEV) return
  const hero = selectedHero(saveStatus.save)
  if (hero === null) return
  const heroes = saveStatus.save.heroes.map((entry) =>
    entry.id !== hero.id ? entry : kind === 'bossLoss' ? { ...entry, bossLossThisLife: true } : { ...entry, legacy: entry.legacy + 40 },
  )
  commitSave({ ...saveStatus.save, heroes }, `dev ${kind}`)
}

/** What a settle by hand still pops up: the outcome card already lists first clears, bosses and places found. */
const HAND_SETTLE_KINDS: readonly MomentKind[] = ['level', 'contract']

/** Close a finished expedition: loot to the account, the first return opens a slot. */
export function settleExpeditionFromUi(): void {
  const before = saveStatus.save
  const settled = settleExpedition(before, Date.now())
  if (settled === before) return
  commitSave(settled, 'expedition settled')
  reportMoments(momentsBetween(before, settled).filter((moment) => HAND_SETTLE_KINDS.includes(moment.kind)), 'hand')
}

/** The route of the last run the player started. Not saved: a reload goes back to the first route. */
let lastRouteId: string | null = null

export function getLastRouteId(): string | null {
  return lastRouteId
}

/** Close the finished run and start the same route again. Returns the reason the new run was refused, or null. */
export function settleAndRepeatFromUi(): string | null {
  const route = saveStatus.save.expedition?.id ?? lastRouteId
  settleExpeditionFromUi()
  return route === null ? null : startExpeditionFromUi(route)
}

function startScenario(scenarioId: string, seed: number, seedText: string): void {
  assertScenarioId(scenarioId)
  const combat = createCombat(setupForScenario(scenarioId), defs, seed)
  loop.resetClock()
  snapshot = {
    combat,
    scenarioId,
    seed,
    seedText,
    seedError: null,
    queueError: null,
    paused: snapshot.paused,
    speed: snapshot.speed,
  }
  debugLog('[ui]', 'scenario start', {
    scenarioId,
    seed,
    timeMs: combat.timeMs,
    outcome: combat.outcome,
    enemies: combat.enemies.length,
  })
  emit()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSnapshot(): CombatSnapshot {
  return snapshot
}

export function useCombatStore(): CombatSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function onFrame(timeMs: number): void {
  loop.frame(timeMs)
}

export function startCombatLoop(): () => void {
  if (!snapshot.paused) loop.start()
  return () => {
    loop.stop()
  }
}

export function noteHeroQueue(error: string | null): void {
  if (error !== null && (typeof error !== 'string' || error.length === 0)) {
    throw new Error(`queue error must be a non-empty string or null, received ${describeValue(error)}`)
  }
  snapshot = { ...snapshot, queueError: error }
  emit()
}

export function selectScenario(scenarioId: string): void {
  assertScenarioId(scenarioId)
  debugLog('[ui]', 'scenario', { scenarioId })
  const parsed = parseSeed(snapshot.seedText)
  if (parsed === null) {
    debugLog('[ui]', 'scenario rejected', { scenarioId, seedText: snapshot.seedText })
    snapshot = { ...snapshot, seedError: SEED_ERROR }
    emit()
    return
  }
  startScenario(scenarioId, parsed, snapshot.seedText)
}

export function setSeedText(text: string): void {
  if (typeof text !== 'string') {
    throw new Error(`seed text must be a string, received ${describeValue(text)}`)
  }
  const parsed = parseSeed(text)
  if (parsed === null) {
    debugLog('[ui]', 'seed rejected', { seedText: text })
    snapshot = { ...snapshot, seedText: text, seedError: SEED_ERROR }
    emit()
    return
  }
  debugLog('[ui]', 'seed', { seed: parsed })
  snapshot = { ...snapshot, seedText: text, seed: parsed, seedError: null }
  emit()
}

export function restart(): void {
  const parsed = parseSeed(snapshot.seedText)
  if (parsed === null) {
    debugLog('[ui]', 'restart rejected', { seedText: snapshot.seedText })
    snapshot = { ...snapshot, seedError: SEED_ERROR }
    emit()
    return
  }
  debugLog('[ui]', 'restart', { scenarioId: snapshot.scenarioId, seed: parsed })
  startScenario(snapshot.scenarioId, parsed, snapshot.seedText)
}

export function randomSeed(): void {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  const raw = buffer[0]
  if (raw === undefined) throw new Error('crypto.getRandomValues returned no seed')
  const seed = raw | 0
  debugLog('[ui]', 'random seed', { seed })
  startScenario(snapshot.scenarioId, seed, String(seed))
}

export function togglePause(): void {
  const paused = !snapshot.paused
  snapshot = { ...snapshot, paused }
  if (paused) {
    debugLog('[ui]', 'pause', details())
    loop.pause()
  } else {
    debugLog('[ui]', 'resume', details())
    loop.start()
  }
  emit()
}

export function setSpeed(speed: PlaybackSpeed): void {
  assertSpeed(speed)
  if (speed === MASTERED_SPEED && !masteredSpeedAllowed()) return
  const previous = snapshot.speed
  debugLog('[ui]', 'speed', { speed, previous })
  snapshot = { ...snapshot, speed }
  if (previous !== speed) debugLog('[loop]', 'speed', { speed, previous })
  emit()
}
