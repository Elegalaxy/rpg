import {
  chooseHeroAction,
  evaluateManualAction,
  parsePriorityRules,
  parseRuleStacks,
  skillActionTargets,
  type HeroActionChoice,
} from './automation.ts'
import { markedDirectFactor } from './classes/assassin.ts'
import { classModule } from './classes/index.ts'
import {
  heroDamageRollFloorBonus,
  heroFinalDamageMultiplier,
  raceOutgoingModifier,
  raisedFloor,
} from './races/adjustments.ts'
import { raceModule, readFerocityProgress, readRace, readStartingFocus } from './races/index.ts'
import { grantClassResource, payClassResource } from './classes/resources.ts'
import { resolvedAmmoCost } from './classes/ranger.ts'
import { heroSkill } from './classes/starterNodes.ts'
import { adjustedHealingReceived, supplyHealingReceived } from './classes/warriorAdjust.ts'
import {
  BASIC_ATTACK_COEFFICIENT,
  CRIT_CHANCE_BASE,
  CRIT_DAMAGE_BASE,
  HEALING_ROLL_CEILING,
  HEALING_ROLL_FLOOR,
  STEP_MS,
  WEAPON_ACTION_TIME,
} from './constants.ts'
import { basicHitChance, consistencyBounds, resolveDamage } from './damage.ts'
import {
  assertEnemyDef,
  chooseEnemySkill,
  applyPhaseModifiers,
  copyBossPhases,
  copyEnemySkills,
  encounterXpAward,
  enemyActionSpeedBonus,
  gainPressureStacks,
  enemyFiller,
  enemyRecoveryMs,
  enemySkillView,
  enemySpawnLevel,
  onEnemyDeath,
  onEnemyHpChanged,
  onEnemySecond,
  onEnemySpawn,
  reachedFraction,
  selectAlly,
} from './enemyAi.ts'
import { centeredRoll, createRng, nextFloat } from './rng.ts'
import {
  activeBarrier,
  applySkillEffects,
  assertSkillBook,
  effectiveEvasion,
  endGrantedReductions,
  endUntilNextAction,
  finalCooldownSeconds,
  incomingDamageFactor,
  resolveHeal,
} from './skills.ts'
import { activeRules, applyStackPick, pickStack, stackName, withholdsBasicAttack } from './stacks.ts'
import {
  applicationChance,
  assertStatusBook,
  cleanseListed,
  chillSlowFraction,
  collectStatusTicks,
  emptyStatuses,
  expireStatuses,
  exposedDefense,
  mitigateStatusDamage,
  pushActorTiming,
  slowedActionMs,
  statusPotency,
  statusResistance,
  statusTickEvent,
  takeBleedTicks,
  tryApplyStatus,
} from './statuses.ts'
import type { StatusTickDraft } from './statuses.ts'
import { CURSES, NODE_HUMAN_RENAISSANCE, RENAISSANCE_CONSISTENCY, SOUL_CAP } from './races/racialNodes.ts'
import { actionTime, applyEchoRank, deriveEnemyStats, deriveHeroStats } from './stats.ts'
import { DEFAULT_STACK_ID } from './types.ts'
import type {
  ActiveField,
  CombatActor,
  CombatHero,
  CombatHeroSetup,
  CombatSetup,
  CombatState,
  ClassAction,
  ClassStrike,
  FieldExpiredEvent,
  FieldHealEvent,
  FieldTickEvent,
  DamageNotice,
  ActionDelayEffect,
  BarrierEffect,
  ChanceGateEffect,
  DamageEffect,
  DefenseBonusEffect,
  DamageResult,
  DamageSchool,
  EnemyDef,
  EnemySkillDef,
  HealEffect,
  HealEvent,
  TimedEvasionEffect,
  FallbackDecision,
  GameDefs,
  PriorityRow,
  SkillDef,
  SummonEffect,
} from './types.ts'

export { STEP_MS }

function describeValue(value: unknown): string {
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN'
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'bigint') return `${value}n`
  if (value === undefined) return 'undefined'
  return String(value)
}

function assertFiniteNumber(value: unknown, label: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number, received ${describeValue(value)}`)
  }
}

function assertObject(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object, received ${describeValue(value)}`)
  }
}

function assertDefs(defs: GameDefs): void {
  assertObject(defs, 'combat definitions')
  if (typeof defs.enemies !== 'object' || defs.enemies === null || Array.isArray(defs.enemies)) {
    throw new Error('combat definitions are missing enemies')
  }
  assertSkillBook(defs.skills)
  assertStatusBook(defs.statuses)
}

function assertMaxMs(maxMs: unknown): asserts maxMs is number {
  if (typeof maxMs !== 'number' || !Number.isInteger(maxMs) || maxMs < 0) {
    throw new Error(`maxMs must be an integer of at least 0, received ${describeValue(maxMs)}`)
  }
}

/** Round a duration in seconds to the nearest millisecond. The result is at least 1. */
export function roundDurationMs(seconds: number, label: string): number {
  assertFiniteNumber(seconds, label)
  if (seconds <= 0) {
    throw new Error(`${label} must be greater than 0, received ${describeValue(seconds)}`)
  }
  const ms = Math.round(seconds * 1000)
  if (ms < 1) {
    throw new Error(`${label} rounded to ${ms} ms and cannot be scheduled`)
  }
  return ms
}

function assertSchool(value: unknown, label: string): asserts value is DamageSchool {
  if (value !== 'physical' && value !== 'magical') {
    throw new Error(`${label} must be physical or magical, received ${describeValue(value)}`)
  }
}

function cancelTelegraph(
  state: CombatState,
  actor: CombatActor,
  timeMs: number,
  reason?: 'interrupt',
): void {
  const telegraph = actor.telegraph
  if (telegraph === null) return
  const skill = actor.skills.find((entry) => entry.id === telegraph.skillId)
  const hpTaken = telegraph.hpTaken ?? 0
  const hpNeeded = actor.maxHp * (telegraph.interruptMaxHpFraction ?? 0)
  let cooldownReadyMs: number | null = null
  if (reason === 'interrupt' && skill !== undefined) {
    const telegraphMs = skill.telegraphMs ?? 0
    const startedAt = telegraph.startedAtMs ?? telegraph.resolvesAtMs - telegraphMs
    cooldownReadyMs = armEnemyCooldown(actor, skill, startedAt)
  }
  actor.telegraph = null
  state.log.push({
    type: 'telegraph',
    phase: 'cancel',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    skillId: skill?.id ?? telegraph.skillId ?? '',
    skillName: skill?.name ?? telegraph.tag,
    tag: telegraph.tag,
    resolvesAtMs: telegraph.resolvesAtMs,
    ...(reason === 'interrupt' ? { reason, hpTaken, hpNeeded, cooldownReadyMs } : {}),
  })
}

function cancelReaction(state: CombatState, actor: CombatActor, timeMs: number): void {
  const reaction = actor.reaction
  if (reaction === null) return
  const skill = actor.skills.find((entry) => entry.id === reaction.skillId)
  actor.reaction = null
  state.log.push({
    type: 'telegraph',
    phase: 'cancel',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    skillId: skill?.id ?? reaction.skillId ?? '',
    skillName: skill?.name ?? reaction.tag,
    tag: reaction.tag,
    resolvesAtMs: reaction.resolvesAtMs,
  })
}

function cancelPendingTelegraphs(state: CombatState, actor: CombatActor, timeMs: number): void {
  cancelTelegraph(state, actor, timeMs)
  cancelReaction(state, actor, timeMs)
}

/**
 * Add hero HP damage to an interruptible telegraph, or to a Reprisal (which stores it and is never cancelled).
 * Barrier damage that never reaches HP is not passed in. A foreign damage-over-time tick is not either.
 */
function noteHeroHpDamage(state: CombatState, target: CombatActor, hpLost: number, timeMs: number): void {
  if (hpLost <= 0) return
  const telegraph = target.telegraph
  if (telegraph === null) return
  const fraction = telegraph.interruptMaxHpFraction
  // Only an interruptible or a Reprisal wind-up starts with `hpTaken`.
  if (fraction === undefined && telegraph.hpTaken === undefined) return
  const taken = (telegraph.hpTaken ?? 0) + hpLost
  telegraph.hpTaken = taken
  if (fraction === undefined || !reachedFraction(taken, target.maxHp, fraction)) return
  cancelTelegraph(state, target, timeMs, 'interrupt')
}

function afterEnemyHpLoss(
  state: CombatState,
  target: CombatActor,
  hpBefore: number,
  hpAfter: number,
  timeMs: number,
  heroSource: boolean,
  defs: GameDefs,
): void {
  const lost = hpBefore - hpAfter
  if (lost <= 0 || target.side !== 'enemy') return
  if (heroSource) noteHeroHpDamage(state, target, lost, timeMs)
  if (hpAfter > 0) onEnemyHpChanged(state, target, timeMs)
  flushPhaseSkills(state, defs)
}

function logEncounterXp(state: CombatState, timeMs: number): void {
  const award = encounterXpAward(state.enemies)
  state.log.push({
    type: 'encounterXp',
    timeMs,
    sum: award.sum,
    members: award.count,
    discount: award.discount,
    amount: award.amount,
  })
}

function endEncounter(
  state: CombatState,
  outcome: 'victory' | 'defeat' | 'timeout',
  timeMs: number,
): void {
  if (state.outcome !== 'ongoing') return
  for (const enemy of state.enemies) cancelPendingTelegraphs(state, enemy, timeMs)
  state.outcome = outcome
  classModule(state.hero.classId)?.encounterEnd?.(state, timeMs)
  raceModule(state.hero.race)?.encounterEnd?.(state, timeMs)
  if (outcome === 'victory') {
    logEncounterXp(state, timeMs)
    returnStolenSupplies(state, timeMs)
  }
  state.log.push({ type: 'encounterEnd', timeMs, outcome })
}

function heroSchool(kind: string): DamageSchool {
  return kind === 'caster' ? 'magical' : 'physical'
}

function defenseOf(target: CombatActor, school: DamageSchool, timeMs: number): number {
  return exposedDefense(target, school, timeMs)
}

function compareReady(a: CombatActor, b: CombatActor): number {
  if (a.nextReadyMs !== b.nextReadyMs) return a.nextReadyMs - b.nextReadyMs
  if (a.side !== b.side) return a.side === 'hero' ? -1 : 1
  return a.slot - b.slot
}

function livingTarget(state: CombatState, actor: CombatActor): CombatActor {
  if (actor.side === 'enemy') {
    if (!state.hero.alive) throw new Error(`${actor.name} has no living target`)
    return state.hero
  }
  let best: CombatActor | null = null
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue
    if (best === null || enemy.slot < best.slot) best = enemy
  }
  if (best === null) throw new Error(`${actor.name} has no living target`)
  return best
}

function guardDefaults(): {
  barrier: number
  barrierExpiresMs: number
  damageReduction: number
  damageReductionSourceId: string | null
  evasionBonus: number
  timedEvasion: number
  timedEvasionExpiresMs: number
  healingReceived: number
  incomingMultipliers: number[]
} {
  return {
    barrier: 0,
    barrierExpiresMs: 0,
    damageReduction: 0,
    damageReductionSourceId: null,
    evasionBonus: 0,
    timedEvasion: 0,
    timedEvasionExpiresMs: 0,
    healingReceived: 1,
    incomingMultipliers: [],
  }
}

function specialDefaults(): {
  reaction: null
  stance: null
  stanceBasePower: number
  stanceBaseArmor: number
  stanceBaseResistance: number
  thresholdStarted: { [skillId: string]: boolean }
} {
  return {
    reaction: null,
    stance: null,
    stanceBasePower: 0,
    stanceBaseArmor: 0,
    stanceBaseResistance: 0,
    thresholdStarted: {},
  }
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? 'nobody'
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  const last = names[names.length - 1] ?? 'nobody'
  return `${names.slice(0, -1).join(', ')}, and ${last}`
}

function consumeBarrier(target: CombatActor, absorbed: number): void {
  if (absorbed <= 0) return
  target.barrier -= absorbed
  if (target.barrier <= 0) {
    target.barrier = 0
    target.barrierExpiresMs = 0
  }
}

function noteDeath(
  state: CombatState,
  target: CombatActor,
  killerId: string,
  killerName: string,
  timeMs: number,
): void {
  target.alive = false
  target.hp = 0
  state.log.push({
    type: 'death',
    timeMs,
    actorId: target.id,
    actorName: target.name,
    killerId,
    killerName,
  })
  if (target.side === 'enemy') {
    if (target.telegraph !== null && target.telegraph.persistsAfterDeath !== true) {
      cancelTelegraph(state, target, timeMs)
    }
    cancelReaction(state, target, timeMs)
    onEnemyDeath(state, target, timeMs)
    endGrantedReductions(state, target, timeMs)
    classModule(state.hero.classId)?.kill?.(state, target.id, timeMs)
  }
  if (target.side === 'hero') {
    endEncounter(state, 'defeat', timeMs)
    return
  }
  let enemiesAlive = false
  for (const enemy of state.enemies) {
    if (enemy.alive) enemiesAlive = true
  }
  if (!enemiesAlive) endEncounter(state, 'victory', timeMs)
}

type PendingDeath = {
  target: CombatActor
  killerId: string
  killerName: string
  timeMs: number
}

function notifyDamageTaken(state: CombatState, notice: DamageNotice, defs?: GameDefs): void {
  classModule(state.hero.classId)?.damageTaken?.(state, notice, defs)
  raceModule(state.hero.race)?.damageTaken?.(state, notice)
}

function queueDeath(
  deaths: PendingDeath[],
  target: CombatActor,
  killerId: string,
  killerName: string,
  timeMs: number,
): void {
  target.alive = false
  target.hp = 0
  deaths.push({ target, killerId, killerName, timeMs })
}

/** Log queued deaths, then end the encounter once. Resource hooks run before this. */
function commitDeaths(state: CombatState, deaths: readonly PendingDeath[]): void {
  if (deaths.length === 0 || state.outcome !== 'ongoing') return
  let heroDeath: PendingDeath | null = null
  let lastEnemyDeath: PendingDeath | null = null
  for (const death of deaths) {
    state.log.push({
      type: 'death',
      timeMs: death.timeMs,
      actorId: death.target.id,
      actorName: death.target.name,
      killerId: death.killerId,
      killerName: death.killerName,
    })
    if (death.target.side === 'enemy') {
      if (death.target.telegraph !== null && death.target.telegraph.persistsAfterDeath !== true) {
        cancelTelegraph(state, death.target, death.timeMs)
      }
      cancelReaction(state, death.target, death.timeMs)
      onEnemyDeath(state, death.target, death.timeMs)
      endGrantedReductions(state, death.target, death.timeMs)
      classModule(state.hero.classId)?.kill?.(state, death.target.id, death.timeMs)
      raceModule(state.hero.race)?.kill?.(state, death.target.id, death.timeMs)
    }
    if (death.target.side === 'hero') heroDeath = death
    else lastEnemyDeath = death
  }
  if (heroDeath !== null) {
    endEncounter(state, 'defeat', heroDeath.timeMs)
    return
  }
  let enemiesAlive = false
  for (const enemy of state.enemies) {
    if (enemy.alive) enemiesAlive = true
  }
  if (!enemiesAlive && lastEnemyDeath !== null) endEncounter(state, 'victory', lastEnemyDeath.timeMs)
}

function heroOutgoing(
  state: CombatState,
  school: DamageSchool,
  skill: SkillDef | null,
): number {
  const hook = classModule(state.hero.classId)?.outgoingModifiers
  let classFactor = 1
  if (hook !== undefined) {
    const value = hook(state, { school, skill })
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(`outgoing modifier must be at least 0, received ${describeValue(value)}`)
    }
    classFactor = value
  }
  const raceFactor = raceOutgoingModifier(state, school, skill)
  if (raceFactor === null) return classFactor
  return classFactor * raceFactor
}

function readIncomingExtra(extra: number): number {
  if (typeof extra !== 'number' || !Number.isFinite(extra) || extra < 0) {
    throw new Error(`incoming modifier must be at least 0, received ${describeValue(extra)}`)
  }
  return extra
}

/** The class hook, and for direct hits (`direct`) also the race hook. Status ticks pass false. */
function heroIncomingExtra(state: CombatState, school: DamageSchool, skill: SkillDef | null, direct: boolean): number {
  const classHook = classModule(state.hero.classId)?.incomingModifiers
  const raceHook = direct ? raceModule(state.hero.race)?.incomingModifiers : undefined
  if (classHook === undefined && raceHook === undefined) return 1
  let extra = 1
  if (classHook !== undefined) extra = readIncomingExtra(classHook(state, { school, skill }))
  if (raceHook === undefined) return extra
  return extra * readIncomingExtra(raceHook(state, { school, skill }))
}

function incomingModifierFor(
  state: CombatState,
  target: CombatActor,
  school: DamageSchool,
  skill: SkillDef | null,
): number {
  const base = incomingDamageFactor(target)
  if (target.id !== state.hero.id) return base
  const extra = heroIncomingExtra(state, school, skill, true)
  if (extra === 1) return base
  return base * extra
}

/** True when this actor stays up. A class hook can leave the hero at 1 HP after a lethal hit. */
function heroStillStanding(state: CombatState, target: CombatActor, hpAfter: number): boolean {
  if (target.id !== state.hero.id) return hpAfter > 0
  if (hpAfter > 0) return true
  if (target.hp <= 0) return false
  for (let index = state.log.length - 1; index >= 0; index -= 1) {
    const event = state.log[index]
    if (event === undefined) continue
    if (event.type !== 'damage' && event.type !== 'statusTick') continue
    if (event.targetId !== target.id) continue
    event.targetHpAfter = target.hp
    break
  }
  return true
}

function applyStatusDamage(state: CombatState, defs: GameDefs, tick: StatusTickDraft): void {
  const target = tick.target
  if (!target.alive) return
  let hpDamage = tick.hpDamage
  if (target.id === state.hero.id) {
    const extra = heroIncomingExtra(state, tick.school, null, false)
    if (extra !== 1) {
      hpDamage = Math.round(tick.hpDamage * extra)
      if (hpDamage < 0) hpDamage = 0
    }
  }
  const logged = hpDamage === tick.hpDamage ? tick : { ...tick, hpDamage }
  const hpBefore = target.hp
  let hpAfter = hpBefore - hpDamage
  if (hpAfter < 0) hpAfter = 0
  target.hp = hpAfter
  state.log.push(statusTickEvent(logged, hpBefore, hpAfter))
  afterEnemyHpLoss(state, target, hpBefore, hpAfter, tick.timeMs, tick.sourceId === state.hero.id, defs)
  if (target.id === state.hero.id) {
    notifyDamageTaken(state, {
      hpLost: hpBefore - hpAfter,
      hpBefore,
      barrierAbsorbed: 0,
      kind: 'statusTick',
      timeMs: tick.timeMs,
      school: tick.school,
    })
  }
  if (heroStillStanding(state, target, hpAfter)) return
  noteDeath(state, target, tick.sourceId, tick.sourceName, tick.timeMs)
}

/** Heal the hero for a share of the HP its own direct hit removed. No RNG, never above missing HP, and nothing for a fallen hero. */
function applyLifesteal(state: CombatState, damage: number, timeMs: number): void {
  const hero = state.hero
  if (!(hero.lifestealFraction > 0) || !hero.alive || hero.hp <= 0 || damage <= 0) return
  const raw = Math.round(damage * hero.lifestealFraction)
  const missing = hero.maxHp - hero.hp
  const amount = raw > missing ? missing : raw
  if (amount <= 0) return
  const targetHpBefore = hero.hp
  hero.hp = targetHpBefore + amount
  state.log.push({
    type: 'lifesteal',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    damage,
    fraction: hero.lifestealFraction,
    raw,
    amount,
    targetHpBefore,
    targetHpAfter: hero.hp,
  })
}

function applyHit(
  state: CombatState,
  defs: GameDefs,
  actor: CombatActor,
  target: CombatActor,
  scheduled: number,
  result: DamageResult,
  deaths: PendingDeath[],
): void {
  const hpBefore = target.hp
  let hpAfter = hpBefore - result.hpDamage
  if (hpAfter < 0) hpAfter = 0
  target.hp = hpAfter
  consumeBarrier(target, result.barrierAbsorbed)
  state.log.push({
    type: 'damage',
    timeMs: scheduled,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    targetHpBefore: hpBefore,
    targetHpAfter: hpAfter,
    ...result,
  })
  if (actor.id === state.hero.id) applyLifesteal(state, hpBefore - hpAfter, scheduled)
  afterEnemyHpLoss(state, target, hpBefore, hpAfter, scheduled, actor.side === 'hero', defs)
  if (target.id === state.hero.id) {
    notifyDamageTaken(
      state,
      {
        hpLost: hpBefore - hpAfter,
        hpBefore,
        barrierAbsorbed: result.barrierAbsorbed,
        kind: 'hit',
        timeMs: scheduled,
        school: result.school,
        sourceId: actor.id,
      },
      defs,
    )
  }
  if (heroStillStanding(state, target, hpAfter)) return
  queueDeath(deaths, target, actor.id, actor.name, scheduled)
}

function actorRecoveryMs(state: CombatState, actor: CombatActor, coefficient: number, timeMs: number): number {
  const bonus = actor.side === 'enemy' ? enemyActionSpeedBonus(state.enemies, actor) : 0
  return enemyRecoveryMs(actor.actionTimeMs, coefficient, chillSlowFraction(actor, timeMs), bonus)
}

function resolveBasicAttack(state: CombatState, defs: GameDefs, actor: CombatActor): void {
  const scheduled = actor.nextReadyMs
  let coefficient = actor.fillerCoefficient
  if (actor.side === 'hero') {
    classModule(state.hero.classId)?.actionChosen?.(state, { kind: 'basicAttack', hit: false }, scheduled)
    if (state.hero.pendingActionCoefficient !== null) {
      coefficient = state.hero.pendingActionCoefficient
      state.hero.pendingActionCoefficient = null
    }
  }
  const recoveryMs =
    actor.side === 'hero' && coefficient !== actor.fillerCoefficient
      ? slowedActionMs(
          roundDurationMs(
            actionTime(state.hero.baseActionSeconds, state.hero.agility, coefficient),
            `${actor.id} action time`,
          ),
          chillSlowFraction(actor, scheduled),
        )
      : actorRecoveryMs(state, actor, coefficient, scheduled)
  actor.nextReadyMs = scheduled + recoveryMs
  const target = livingTarget(state, actor)
  if (actor.side === 'hero' && target.side === 'enemy') state.hero.currentTargetId = target.id
  const deaths: PendingDeath[] = []
  state.log.push({
    type: 'action',
    timeMs: scheduled,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    action: 'basicAttack',
    skillId: null,
    skillName: null,
    scheduledMs: scheduled,
    nextReadyMs: actor.nextReadyMs,
    cooldownReadyMs: null,
  })

  if (actor.side === 'hero') {
    raceModule(state.hero.race)?.actionChosen?.(
      state,
      { kind: 'basicAttack', hit: false, targetId: target.id },
      scheduled,
    )
  }

  const evasion = effectiveEvasion(target, scheduled)
  const hitRoll = nextFloat(state.rng)
  const hitChance = basicHitChance(actor.accuracy, evasion)
  let consistencyRoll = 0
  let critRoll = 0
  let damageFloor: number | undefined
  let finalDamageMultiplier: number | undefined
  if (hitRoll < hitChance) {
    const bounds = consistencyBounds(actor.consistency)
    const floorBonus = actor.side === 'hero' ? heroDamageRollFloorBonus(state.hero) : 0
    const floor = raisedFloor(bounds.floor, bounds.ceiling, floorBonus)
    if (floor !== bounds.floor) damageFloor = floor
    const finalMultiplier = actor.side === 'hero' ? heroFinalDamageMultiplier(state.hero) : 1
    if (finalMultiplier !== 1) finalDamageMultiplier = finalMultiplier
    consistencyRoll = centeredRoll(state.rng, floor, bounds.ceiling)
    critRoll = nextFloat(state.rng)
  }

  const result = resolveDamage({
    accuracy: actor.accuracy,
    evasion,
    power: actor.power,
    coefficient: actor.fillerCoefficient,
    outgoingModifier:
      actor.side === 'hero' ? heroOutgoing(state, actor.school, null) * markedDirectFactor(state.hero, target) : 1,
    consistency: actor.consistency,
    critChance: actor.critChance,
    critDamage: actor.critDamage,
    barrier: activeBarrier(target, scheduled),
    penetration: actor.penetration,
    defense: defenseOf(target, actor.school, scheduled),
    attackerLevel: actor.level,
    incomingModifier: incomingModifierFor(state, target, actor.school, null),
    school: actor.school,
    ...(damageFloor !== undefined ? { damageFloor } : {}),
    ...(finalDamageMultiplier !== undefined ? { finalDamageMultiplier } : {}),
    rolls: { hitRoll, consistencyRoll, critRoll },
  })

  state.log.push({
    type: 'hitRoll',
    timeMs: scheduled,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    roll: hitRoll,
    hitChance: result.hitChance,
    accuracy: actor.accuracy,
    evasion,
    hit: result.hit,
  })
  const hpBeforeHit = target.hp
  if (result.hit) applyHit(state, defs, actor, target, scheduled, result, deaths)
  else if (target.id === state.hero.id) {
    notifyDamageTaken(state, {
      hpLost: 0,
      hpBefore: target.hp,
      barrierAbsorbed: 0,
      kind: 'miss',
      timeMs: scheduled,
      school: result.school,
    })
  }
  if (actor.side === 'hero') {
    const resolved = {
      kind: 'basicAttack' as const,
      hit: result.hit,
      crit: result.crit,
      targetId: target.id,
      hpLost: hpBeforeHit - target.hp,
    }
    resolveFollowUp(state, defs, resolved, scheduled, deaths)
    classModule(state.hero.classId)?.actionResolved?.(state, resolved, scheduled, defs)
    raceModule(state.hero.race)?.actionResolved?.(state, resolved, scheduled)
  }
  commitDeaths(state, deaths)
}

function dueActors(state: CombatState, stepStart: number, stepEnd: number): CombatActor[] {
  const due: CombatActor[] = []
  const actors = [state.hero, ...state.enemies]
  for (const actor of actors) {
    if (!actor.alive) continue
    if (actor.side === 'hero' && state.hero.waiting) continue
    if (actor.nextReadyMs > stepStart && actor.nextReadyMs <= stepEnd) due.push(actor)
  }
  return due
}

function expireField(state: CombatState, stepStart: number, stepEnd: number): void {
  const field = state.hero.field
  if (field === null) return
  if (field.expiresMs <= stepStart || field.expiresMs > stepEnd) return
  const event: FieldExpiredEvent = {
    type: 'fieldExpired',
    timeMs: field.expiresMs,
    actorId: state.hero.id,
    actorName: state.hero.name,
    skillId: field.skillId,
  }
  state.hero.field = null
  state.log.push(event)
}

function healField(state: CombatState, field: ActiveField, timeMs: number): void {
  const hero = state.hero
  if (!hero.alive) return
  const raw = field.healingPower * field.healCoefficient
  const healingReceived = adjustedHealingReceived(hero)
  const afterReceived = raw * healingReceived
  let amount = Math.round(afterReceived)
  if (amount < 0) amount = 0
  const targetHpBefore = hero.hp
  let targetHpAfter = targetHpBefore + amount
  if (targetHpAfter > hero.maxHp) targetHpAfter = hero.maxHp
  hero.hp = targetHpAfter
  const event: FieldHealEvent = {
    type: 'fieldHeal',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    healingPower: field.healingPower,
    coefficient: field.healCoefficient,
    raw,
    healingReceived,
    afterReceived,
    amount,
    targetHpBefore,
    targetHpAfter,
  }
  state.log.push(event)
}

/** Field ticks bypass barriers, skip variance and crit, and are not hero actions. */
function applyFieldTick(state: CombatState, defs: GameDefs, field: ActiveField, timeMs: number): void {
  const living = state.enemies.filter((enemy) => enemy.alive)
  const deaths: PendingDeath[] = []
  for (const enemy of living) {
    if (state.outcome !== 'ongoing') return
    const defense = exposedDefense(enemy, field.damageSchool, timeMs)
    const raw = field.power * field.damageCoefficient
    const dealt = mitigateStatusDamage(raw, field.penetration, defense, field.attackerLevel)
    const hpBefore = enemy.hp
    let hpAfter = hpBefore - dealt.hpDamage
    if (hpAfter < 0) hpAfter = 0
    enemy.hp = hpAfter
    const event: FieldTickEvent = {
      type: 'fieldTick',
      timeMs,
      actorId: field.sourceId,
      actorName: field.sourceName,
      targetId: enemy.id,
      targetName: enemy.name,
      school: field.damageSchool,
      power: field.power,
      coefficient: field.damageCoefficient,
      raw,
      penetration: field.penetration,
      defense,
      attackerLevel: field.attackerLevel,
      reduction: dealt.reduction,
      afterDefense: dealt.afterDefense,
      hpDamage: dealt.hpDamage,
      targetHpBefore: hpBefore,
      targetHpAfter: hpAfter,
      barrierBypassed: true,
      crit: false,
      varianceRoll: false,
    }
    state.log.push(event)
    afterEnemyHpLoss(state, enemy, hpBefore, hpAfter, timeMs, field.sourceId === state.hero.id, defs)
    if (hpAfter <= 0) queueDeath(deaths, enemy, field.sourceId, field.sourceName, timeMs)
  }
  if (state.outcome === 'ongoing') healField(state, field, timeMs)
  commitDeaths(state, deaths)
}

function resolveFieldTicks(state: CombatState, defs: GameDefs, stepStart: number, stepEnd: number): void {
  const field = state.hero.field
  if (field === null) return
  while (field.nextTickMs > stepStart && field.nextTickMs <= stepEnd && field.nextTickMs < field.expiresMs) {
    if (state.outcome !== 'ongoing' || state.hero.field !== field) return
    const timeMs = field.nextTickMs
    field.nextTickMs = timeMs + field.tickMs
    applyFieldTick(state, defs, field, timeMs)
  }
}

/** Clock category 1. Barriers and statuses whose expiry falls inside this step end before ticks. */
function resolveExpiries(state: CombatState, stepStart: number, stepEnd: number): void {
  expireField(state, stepStart, stepEnd)
  const actors: CombatActor[] = [state.hero, ...state.enemies]
  for (const actor of actors) {
    if (actor.barrier <= 0) continue
    if (actor.barrierExpiresMs <= stepStart || actor.barrierExpiresMs > stepEnd) continue
    const amount = actor.barrier
    const expiredAt = actor.barrierExpiresMs
    actor.barrier = 0
    actor.barrierExpiresMs = 0
    state.log.push({
      type: 'barrierExpired',
      timeMs: expiredAt,
      actorId: actor.id,
      actorName: actor.name,
      amount,
    })
  }
  expireStatuses(state, stepStart, stepEnd)
  expireTimedEvasion(state, stepStart, stepEnd)
  expireDefenseBonuses(state, stepStart, stepEnd)
  gainPressureStacks(state, stepStart, stepEnd)
}

function expireDefenseBonuses(state: CombatState, stepStart: number, stepEnd: number): void {
  for (const actor of state.enemies) {
    const expiresMs = actor.defenseBonusExpiresMs
    if (expiresMs <= stepStart || expiresMs > stepEnd) continue
    actor.defenseBonusMultiplier = 1
    actor.defenseBonusExpiresMs = 0
    applyPhaseModifiers(actor)
    state.log.push({
      type: 'buffEnded',
      timeMs: expiresMs,
      actorId: actor.id,
      actorName: actor.name,
      damageReduction: 0,
      evasion: 0,
      incomingMultiplier: 1,
      reason: 'defense',
    })
  }
}

function expireTimedEvasion(state: CombatState, stepStart: number, stepEnd: number): void {
  const actors: CombatActor[] = [state.hero, ...state.enemies]
  for (const actor of actors) {
    const expiresMs = actor.timedEvasionExpiresMs
    if (expiresMs <= stepStart || expiresMs > stepEnd) continue
    const evasion = actor.timedEvasion
    actor.timedEvasion = 0
    actor.timedEvasionExpiresMs = 0
    if (evasion === 0) continue
    state.log.push({
      type: 'buffEnded',
      timeMs: expiresMs,
      actorId: actor.id,
      actorName: actor.name,
      damageReduction: 0,
      evasion,
      incomingMultiplier: 1,
      reason: 'duration',
    })
  }
}

/** Clock category 2. Poison and Burn ticks. They bypass barriers and use current Defense. */
function resolvePeriodicTicks(state: CombatState, defs: GameDefs, stepStart: number, stepEnd: number): void {
  const ticks = collectStatusTicks(state, stepStart, stepEnd)
  for (const tick of ticks) {
    if (state.outcome !== 'ongoing') return
    applyStatusDamage(state, defs, tick)
  }
  resolveFieldTicks(state, defs, stepStart, stepEnd)
}

function armEnemyCooldown(actor: CombatActor, skill: EnemySkillDef, timeMs: number): number | null {
  if (skill.cooldownSeconds <= 0) return null
  const readyAt = timeMs + roundDurationMs(skill.cooldownSeconds, `${skill.id} cooldown`)
  actor.cooldowns[skill.id] = readyAt
  return readyAt
}

function resolveEnemyStrike(
  state: CombatState,
  actor: CombatActor,
  target: CombatActor,
  skill: EnemySkillDef,
  effect: DamageEffect,
  timeMs: number,
  scale = 1,
  bonusCoefficient = 0,
): DamageResult {
  const bounds = consistencyBounds(actor.consistency)
  const consistencyRoll = centeredRoll(state.rng, bounds.floor, bounds.ceiling)
  const critRoll = nextFloat(state.rng)
  return resolveDamage({
    accuracy: actor.accuracy,
    evasion: effectiveEvasion(target, timeMs),
    power: actor.power,
    coefficient: effect.coefficient + bonusCoefficient,
    outgoingModifier: scale,
    consistency: actor.consistency,
    critChance: skill.canCrit === true ? CRIT_CHANCE_BASE : 0,
    critDamage: actor.critDamage,
    barrier: activeBarrier(target, timeMs),
    penetration: actor.penetration,
    defense: defenseOf(target, effect.school, timeMs),
    attackerLevel: actor.level,
    incomingModifier: incomingModifierFor(state, target, effect.school, null),
    school: effect.school,
    guaranteedHit: true,
    rolls: { hitRoll: 0, consistencyRoll, critRoll },
  })
}

function applyDamageReduction(
  state: CombatState,
  source: CombatActor,
  target: CombatActor,
  fraction: number,
  timeMs: number,
): void {
  target.damageReduction = fraction
  target.damageReductionSourceId = target.id === source.id ? null : source.id
  state.log.push({
    type: 'buff',
    timeMs,
    actorId: target.id,
    actorName: target.name,
    kind: 'damageReduction',
    value: fraction,
    until: 'nextAction',
  })
}

function applyEnemyHeal(
  state: CombatState,
  actor: CombatActor,
  target: CombatActor,
  effect: HealEffect,
  timeMs: number,
): void {
  const maxHp = effect.maxHpOf === 'anchor' ? actor.anchorMaxHp : target.maxHp
  if (effect.maxHpOf === 'anchor' && !(maxHp > 0)) {
    throw new Error(`${actor.name} has no anchor max HP to heal from`)
  }
  const roll = centeredRoll(state.rng, HEALING_ROLL_FLOOR, HEALING_ROLL_CEILING)
  const result = resolveHeal({
    maxHp,
    maxHpFraction: effect.maxHpFraction,
    healingPower: actor.power,
    healingCoefficient: effect.healingCoefficient,
    outgoingModifier: 1,
    healingReceived: target.healingReceived,
    roll,
  })
  const targetHpBefore = target.hp
  let targetHpAfter = targetHpBefore + result.amount
  if (targetHpAfter > target.maxHp) targetHpAfter = target.maxHp
  target.hp = targetHpAfter
  state.log.push({
    type: 'heal',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    targetHpBefore,
    targetHpAfter,
    ...result,
  })
}

function applyEnemyBarrier(
  state: CombatState,
  actor: CombatActor,
  target: CombatActor,
  effect: BarrierEffect,
  timeMs: number,
  skillId: string,
): void {
  const amount = effect.source === 'anchorMaxHp' ? actor.anchorMaxHp * effect.coefficient : actor.power * effect.coefficient
  if (effect.source === 'anchorMaxHp' && !(actor.anchorMaxHp > 0)) {
    throw new Error(`${actor.name} has no anchor max HP to ward from`)
  }
  const expiresMs = timeMs + roundDurationMs(effect.durationSeconds, `${skillId} barrier`)
  const replaced = target.barrier
  target.barrier = amount
  target.barrierExpiresMs = expiresMs
  state.log.push({
    type: 'barrier',
    timeMs,
    actorId: target.id,
    actorName: target.name,
    sourceId: actor.id,
    sourceName: actor.name,
    amount,
    expiresMs,
    replaced,
  })
}

function applyDefenseBonus(
  state: CombatState,
  actor: CombatActor,
  effect: DefenseBonusEffect,
  timeMs: number,
  skillId: string,
): void {
  const durationMs = roundDurationMs(effect.durationSeconds, `${skillId} defense`)
  actor.defenseBonusMultiplier = effect.multiplier
  actor.defenseBonusExpiresMs = timeMs + durationMs
  applyPhaseModifiers(actor)
  state.log.push({
    type: 'buff',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    kind: 'defense',
    value: effect.multiplier,
    until: 'duration',
    expiresMs: actor.defenseBonusExpiresMs,
  })
}

function applyTimedEvasion(
  state: CombatState,
  target: CombatActor,
  effect: TimedEvasionEffect,
  timeMs: number,
  skillId: string,
): void {
  const durationMs = roundDurationMs(effect.durationSeconds, `${skillId} evasion`)
  target.timedEvasion = effect.amount
  target.timedEvasionExpiresMs = timeMs + durationMs
  state.log.push({
    type: 'buff',
    timeMs,
    actorId: target.id,
    actorName: target.name,
    kind: 'evasion',
    value: effect.amount,
    until: 'duration',
    expiresMs: target.timedEvasionExpiresMs,
  })
}

function applyActionDelay(
  state: CombatState,
  source: CombatActor,
  target: CombatActor,
  effect: ActionDelayEffect,
  timeMs: number,
  skillId: string,
): void {
  const delayMs = roundDurationMs(effect.delaySeconds, `${skillId} action delay`)
  pushActorTiming(target, delayMs)
  state.log.push({
    type: 'actionDelay',
    timeMs,
    actorId: source.id,
    actorName: source.name,
    targetId: target.id,
    targetName: target.name,
    delayMs,
    nextReadyMs: target.nextReadyMs,
  })
}

function applyChanceGate(
  state: CombatState,
  actor: CombatActor,
  skill: EnemySkillDef,
  effect: ChanceGateEffect,
  timeMs: number,
): void {
  const target = state.hero
  if (!target.alive) return
  const potency = statusPotency(actor, 0)
  const resistance = statusResistance(target, effect.school)
  const chance = applicationChance(effect.baseChance, potency, resistance)
  const roll = nextFloat(state.rng)
  const success = roll < chance
  state.log.push({
    type: 'statusAttempt',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    statusId: skill.id,
    statusName: skill.name,
    school: effect.school,
    baseChance: effect.baseChance,
    potency,
    resistance,
    chance,
    roll,
    result: success ? 'applied' : 'resisted',
    stacks: 0,
    intensity: 0,
    expiresMs: null,
    delayMs: null,
    nextReadyMs: null,
  })
  if (!success) return
  for (const nested of effect.effects) {
    if (nested.kind === 'actionDelay') {
      applyActionDelay(state, actor, target, nested, timeMs, skill.id)
      continue
    }
    if (nested.kind === 'timedEvasion') {
      applyTimedEvasion(state, target, nested, timeMs, skill.id)
      continue
    }
    throw new Error(`enemy skill '${skill.id}' chance gate cannot use effect '${nested.kind}'`)
  }
}

/**
 * Nearest integer. `Math.round` sends a halfway value away from zero.
 * The fraction is counted in thousandths first, so 45 × 0.70 is 31.5 rather than 31.499999999999996.
 */
function roundStatFraction(base: number, fraction: number): number {
  const thousandths = Math.round(fraction * 1000)
  return Math.round((base * thousandths) / 1000)
}

function applySummonFractions(summoned: CombatActor, summoner: CombatActor, effect: SummonEffect): void {
  const spec = effect.fromSummoner
  if (spec !== undefined) {
    const maxHp = roundStatFraction(summoner.rankMaxHp, spec.hpFraction)
    const power = roundStatFraction(summoner.rankPower, spec.powerFraction)
    const armor = roundStatFraction(summoner.rankArmor, spec.armorFraction)
    const resistance = roundStatFraction(summoner.rankResistance, spec.resistanceFraction)
    summoned.maxHp = maxHp
    summoned.hp = maxHp
    summoned.power = power
    summoned.armor = armor
    summoned.resistance = resistance
    summoned.rankMaxHp = maxHp
    summoned.rankPower = power
    summoned.rankArmor = armor
    summoned.rankResistance = resistance
    summoned.actionTimeMs = roundDurationMs(spec.actionTime, `${effect.enemyId} summon action time`)
  }
  if (effect.anchorMaxHp === true) summoned.anchorMaxHp = summoner.rankMaxHp
}

/** Resolve phase skills queued by an HP threshold. Summons keep the threshold's timestamp. */
function flushPhaseSkills(state: CombatState, defs: GameDefs): void {
  for (let guard = 0; guard < 8; guard += 1) {
    const pending: { actor: CombatActor; skillId: string; timeMs: number }[] = []
    for (const actor of state.enemies) {
      if (actor.phaseSkillsDue.length === 0) continue
      const due = actor.phaseSkillsDue.splice(0, actor.phaseSkillsDue.length)
      for (const entry of due) pending.push({ actor, skillId: entry.skillId, timeMs: entry.timeMs })
    }
    if (pending.length === 0) return
    for (const entry of pending) {
      const skill = entry.actor.skills.find((item) => item.id === entry.skillId)
      if (skill === undefined) throw new Error(`${entry.actor.name} is missing phase skill '${entry.skillId}'`)
      applyEnemySkill(state, defs, entry.actor, skill, entry.timeMs)
    }
  }
  throw new Error('phase skills did not finish')
}

function nextEnemySlot(enemies: readonly CombatActor[]): number {
  const used: { [slot: number]: boolean } = {}
  for (const enemy of enemies) used[enemy.slot] = true
  let slot = 0
  while (used[slot] === true) slot += 1
  return slot
}

/**
 * Spawn the named enemy as a summon. It adds 0 XP and does not increase the group discount.
 * Its first action is one action time after it appears.
 */
function summonEnemy(
  state: CombatState,
  defs: GameDefs,
  actor: CombatActor,
  effect: SummonEffect,
  timeMs: number,
): void {
  if (!actor.alive || state.outcome !== 'ongoing') return
  const def = defs.enemies[effect.enemyId]
  if (def === undefined) {
    throw new Error(`${actor.name} cannot summon unknown enemy '${effect.enemyId}'`)
  }
  const level = enemySpawnLevel(def, effect.level)
  const slot = nextEnemySlot(state.enemies)
  const summoned = actorFromEnemy(def, slot, true, level, true, 0)
  applySummonFractions(summoned, actor, effect)
  summoned.nextReadyMs = timeMs + summoned.actionTimeMs
  state.enemies.push(summoned)
  state.enemies.sort((left, right) => left.slot - right.slot)
  state.log.push({
    type: 'summon',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    summonId: summoned.id,
    summonName: summoned.name,
    defId: def.id,
    level,
    slot,
    xp: summoned.xp,
    summon: true,
  })
  onEnemySpawn(state, summoned)
}

/** A readied dodge takes the first enemy skill with a damage effect that reaches the hero in time. */
function spendSkillDodge(state: CombatState, actor: CombatActor, skill: EnemySkillDef, timeMs: number): boolean {
  const hero = state.hero
  if (hero.skillDodgeUntilMs === null || !hero.alive) return false
  if (hero.skillDodgeUntilMs < timeMs) {
    hero.skillDodgeUntilMs = null
    return false
  }
  if (!skill.effects.some((effect) => effect.kind === 'damage')) return false
  hero.skillDodgeUntilMs = null
  state.log.push({
    type: 'skillDodge',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    sourceId: actor.id,
    sourceName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    ...(skill.dodgedDamageFraction === undefined ? {} : { damageFraction: skill.dodgedDamageFraction }),
  })
  return true
}

/**
 * A hero with an Evasion buff sidesteps a skill that sets `sidestepDamageFraction`: the buff is used up, and only that share of
 * each damage effect lands. Returns the share, or null when nothing was sidestepped.
 */
function spendSidestep(state: CombatState, actor: CombatActor, skill: EnemySkillDef, timeMs: number): number | null {
  const hero = state.hero
  const share = skill.sidestepDamageFraction
  if (share === undefined || !hero.alive || hero.evasionBonus <= 0) return null
  if (!skill.effects.some((effect) => effect.kind === 'damage')) return null
  hero.evasionBonus = 0
  state.log.push({
    type: 'skillDodge',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    sourceId: actor.id,
    sourceName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    damageFraction: share,
  })
  return share
}

/**
 * A supply's ward takes the next telegraphed enemy skill that has a damage effect and reaches the hero in time.
 * Returns the share of each damage effect that still lands (0: none), or null when nothing was warded off.
 * Elites and bosses let `eliteDamageFraction` through; a skill's own `dodgedDamageFraction` is a floor.
 */
function spendTelegraphWard(state: CombatState, actor: CombatActor, skill: EnemySkillDef, timeMs: number): number | null {
  const hero = state.hero
  const ward = hero.telegraphWard
  if (ward === null || !hero.alive) return null
  if (ward.untilMs < timeMs) {
    hero.telegraphWard = null
    return null
  }
  if (!skill.effects.some((effect) => effect.kind === 'damage')) return null
  ward.charges -= 1
  if (ward.charges <= 0) hero.telegraphWard = null
  const share = Math.max(actor.elite || actor.boss ? ward.eliteDamageFraction : 0, skill.dodgedDamageFraction ?? 0)
  state.log.push({
    type: 'ward',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    sourceId: actor.id,
    sourceName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    wardName: ward.name,
    damageFraction: share,
  })
  return share
}

/** A hit that steals: with the chance, take the last carried supply, once per enemy per fight. No roll is spent when nothing can be taken. */
function stealSupply(state: CombatState, thief: CombatActor, chance: number, timeMs: number): void {
  const hero = state.hero
  if (thief.stoleSupply === true || !hero.alive || hero.supplies.length === 0) return
  if (nextFloat(state.rng) >= chance) return
  const supplyId = hero.supplies.pop()
  if (supplyId === undefined) return
  hero.stolenSupplies.push(supplyId)
  thief.stoleSupply = true
  state.log.push({
    type: 'supplyTheft',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    thiefId: thief.id,
    thiefName: thief.name,
    supplyId,
    supplyName: titleOfSupply(supplyId),
    returned: false,
  })
}

function titleOfSupply(supplyId: string): string {
  return supplyId
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** The win gives back what was taken. A retreat or defeat does not. */
function returnStolenSupplies(state: CombatState, timeMs: number): void {
  const hero = state.hero
  for (const supplyId of hero.stolenSupplies) {
    hero.supplies.push(supplyId)
    state.log.push({
      type: 'supplyTheft',
      timeMs,
      actorId: hero.id,
      actorName: hero.name,
      thiefId: hero.id,
      thiefName: hero.name,
      supplyId,
      supplyName: titleOfSupply(supplyId),
      returned: true,
    })
  }
  hero.stolenSupplies = []
}

/** Authored skills do not roll to hit. They crit only when the skill sets canCrit. */
function applyEnemySkill(
  state: CombatState,
  defs: GameDefs,
  actor: CombatActor,
  skill: EnemySkillDef,
  timeMs: number,
  telegraphed = false,
  bonusCoefficient = 0,
): void {
  const deaths: PendingDeath[] = []
  const view = enemySkillView(skill)
  const hpDamageDealt: { [targetId: string]: number } = {}
  const ally = skill.allyTarget === undefined ? null : selectAlly(state.enemies, actor, skill.allyTarget, timeMs)
  const dodged = spendSkillDodge(state, actor, skill, timeMs)
  const sidestepShare = dodged ? null : spendSidestep(state, actor, skill, timeMs)
  const wardShare = dodged || sidestepShare !== null || !telegraphed ? null : spendTelegraphWard(state, actor, skill, timeMs)
  const blocked = dodged || sidestepShare !== null || wardShare !== null
  const dodgedShare = dodged ? (skill.dodgedDamageFraction ?? 0) : (sidestepShare ?? wardShare ?? 1)
  if (skill.breaksBarrier === true && !blocked && state.hero.alive && state.hero.barrier > 0) {
    const hero = state.hero
    const amount = hero.barrier
    hero.barrier = 0
    hero.barrierExpiresMs = 0
    state.log.push({ type: 'barrierExpired', timeMs, actorId: hero.id, actorName: hero.name, amount: Math.round(amount), reason: 'broken' })
  }
  for (const effect of skill.effects) {
    if (state.outcome !== 'ongoing') break
    if (blocked && (effect.kind === 'applyStatus' || effect.kind === 'stealSupply')) continue
    if (blocked && effect.kind === 'damage' && dodgedShare <= 0) continue
    if (effect.kind === 'stealSupply') {
      stealSupply(state, actor, effect.chance, timeMs)
      continue
    }
    if (effect.kind === 'damage') {
      const target = state.hero
      if (!target.alive) continue
      const result = resolveEnemyStrike(state, actor, target, skill, effect, timeMs, dodgedShare, bonusCoefficient)
      applyHit(state, defs, actor, target, timeMs, result, deaths)
      hpDamageDealt[target.id] = (hpDamageDealt[target.id] ?? 0) + result.hpDamage
      continue
    }
    if (effect.kind === 'damageReduction') {
      if (skill.allyTarget === undefined || skill.affectSelf === true) {
        applyDamageReduction(state, actor, actor, effect.fraction, timeMs)
      }
      if (ally !== null) applyDamageReduction(state, actor, ally, effect.fraction, timeMs)
      continue
    }
    if (effect.kind === 'applyStatus') {
      const target = state.hero
      if (!target.alive) continue
      const dealt = hpDamageDealt[target.id]
      tryApplyStatus({
        state,
        defs,
        source: actor,
        target,
        skill: view,
        effect,
        timeMs,
        applyingHit: dealt !== undefined,
        hpDamageDealt: dealt ?? 0,
      })
      continue
    }
    if (effect.kind === 'heal') {
      if (ally === null) throw new Error(`${skill.name} has no ally to heal`)
      applyEnemyHeal(state, actor, ally, effect, timeMs)
      continue
    }
    if (effect.kind === 'barrier') {
      if (ally === null) throw new Error(`${skill.name} has no ally to ward`)
      applyEnemyBarrier(state, actor, ally, effect, timeMs, skill.id)
      continue
    }
    if (effect.kind === 'chanceGate') {
      applyChanceGate(state, actor, skill, effect, timeMs)
      continue
    }
    if (effect.kind === 'timedEvasion') {
      if (!state.hero.alive) continue
      applyTimedEvasion(state, state.hero, effect, timeMs, skill.id)
      continue
    }
    if (effect.kind === 'actionDelay') {
      if (!state.hero.alive) continue
      applyActionDelay(state, actor, state.hero, effect, timeMs, skill.id)
      continue
    }
    if (effect.kind === 'summon') {
      summonEnemy(state, defs, actor, effect, timeMs)
      continue
    }
    if (effect.kind === 'defenseBonus') {
      applyDefenseBonus(state, actor, effect, timeMs, skill.id)
      continue
    }
    throw new Error(`enemy skill '${skill.id}' cannot use effect '${effect.kind}'`)
  }
  commitDeaths(state, deaths)
}

function enemyActionTarget(state: CombatState, actor: CombatActor, skill: EnemySkillDef): { id: string; name: string } {
  const ally = skill.allyTarget === undefined ? null : selectAlly(state.enemies, actor, skill.allyTarget, actor.nextReadyMs)
  if (skill.affectSelf === true) {
    if (ally === null) return { id: actor.id, name: actor.name }
    return { id: actor.id, name: `${actor.name} and ${ally.name}` }
  }
  if (ally !== null) {
    for (const effect of skill.effects) {
      if (effect.kind === 'heal' || effect.kind === 'barrier' || effect.kind === 'damageReduction') {
        return { id: ally.id, name: ally.name }
      }
    }
  }
  for (const effect of skill.effects) {
    if (
      effect.kind === 'damage' ||
      effect.kind === 'applyStatus' ||
      effect.kind === 'chanceGate' ||
      effect.kind === 'actionDelay' ||
      effect.kind === 'timedEvasion'
    ) {
      return { id: state.hero.id, name: state.hero.name }
    }
  }
  return { id: actor.id, name: actor.name }
}

/** Forced recovery is a fixed duration. Otherwise use the skill's action time. */
function skillRecoveryMs(state: CombatState, actor: CombatActor, skill: EnemySkillDef, timeMs: number): number {
  const forced = skill.forcedRecovery
  if (forced !== undefined) return forced.durationMs
  return actorRecoveryMs(state, actor, skill.actionTimeCoefficient ?? 1, timeMs)
}

function applyForcedRecovery(state: CombatState, actor: CombatActor, skill: EnemySkillDef, timeMs: number): void {
  const forced = skill.forcedRecovery
  if (forced === undefined || !actor.alive) return
  actor.evasionBonus = forced.evasion
  state.log.push({
    type: 'buff',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    kind: 'evasion',
    value: forced.evasion,
    until: 'nextAction',
  })
  state.log.push({
    type: 'action',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    targetId: actor.id,
    targetName: actor.name,
    action: 'skill',
    skillId: forced.id,
    skillName: forced.name,
    scheduledMs: timeMs,
    nextReadyMs: actor.nextReadyMs,
    cooldownReadyMs: null,
  })
}

/**
 * The telegraph starts at the ready time. The next ready time is the resolution
 * plus this skill's action time, or its forced recovery when that is set.
 * Speed bonuses are read now and do not move later.
 */
function startEnemyTelegraph(state: CombatState, actor: CombatActor, skill: EnemySkillDef): void {
  const scheduled = actor.nextReadyMs
  const telegraphMs = skill.telegraphMs ?? 0
  if (!Number.isInteger(telegraphMs) || telegraphMs < 1) {
    throw new Error(`${skill.name} needs a telegraph`)
  }
  const resolvesAtMs = scheduled + telegraphMs
  const recoveryMs = skillRecoveryMs(state, actor, skill, scheduled)
  actor.nextReadyMs = resolvesAtMs + recoveryMs
  actor.telegraph = {
    tag: skill.tag,
    resolvesAtMs,
    skillId: skill.id,
    startedAtMs: scheduled,
    persistsAfterDeath: false,
    ...(skill.interruptMaxHpFraction !== undefined
      ? { hpTaken: 0, interruptMaxHpFraction: skill.interruptMaxHpFraction }
      : {}),
    ...(skill.reprisal !== undefined ? { hpTaken: 0 } : {}),
  }
  state.log.push({
    type: 'telegraph',
    phase: 'start',
    timeMs: scheduled,
    actorId: actor.id,
    actorName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    tag: skill.tag,
    resolvesAtMs,
  })
}

function resolveEnemySkillNow(
  state: CombatState,
  defs: GameDefs,
  actor: CombatActor,
  skill: EnemySkillDef,
): void {
  const scheduled = actor.nextReadyMs
  const recoveryMs = skillRecoveryMs(state, actor, skill, scheduled)
  actor.nextReadyMs = scheduled + recoveryMs
  const cooldownReadyMs = armEnemyCooldown(actor, skill, scheduled)
  const target = enemyActionTarget(state, actor, skill)
  state.log.push({
    type: 'action',
    timeMs: scheduled,
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    action: 'skill',
    skillId: skill.id,
    skillName: skill.name,
    scheduledMs: scheduled,
    nextReadyMs: actor.nextReadyMs,
    cooldownReadyMs,
  })
  applyEnemySkill(state, defs, actor, skill, scheduled)
  if (actor.alive && state.outcome === 'ongoing') applyForcedRecovery(state, actor, skill, scheduled)
}

function resolveEnemyAction(state: CombatState, defs: GameDefs, actor: CombatActor): void {
  const scheduled = actor.nextReadyMs
  endUntilNextAction(state, actor, scheduled)
  endGrantedReductions(state, actor, scheduled)
  if (state.outcome !== 'ongoing' || !actor.alive) return
  const choice = chooseEnemySkill(actor, scheduled, state.enemies)
  for (const skip of choice.skipped) {
    state.log.push({
      type: 'skillSkip',
      timeMs: scheduled,
      actorId: actor.id,
      actorName: actor.name,
      skillId: skip.id,
      skillName: skip.name,
      reason: skip.reason,
    })
  }
  const skill = choice.skill
  if (skill === null) {
    resolveBasicAttack(state, defs, actor)
    return
  }
  if ((skill.telegraphMs ?? 0) > 0) {
    startEnemyTelegraph(state, actor, skill)
    return
  }
  resolveEnemySkillNow(state, defs, actor, skill)
}

/** The coefficient a Reprisal adds for the HP damage it stored. */
export function reprisalBonus(
  reprisal: NonNullable<EnemySkillDef['reprisal']>,
  hpTaken: number,
  maxHp: number,
): number {
  return Math.min(reprisal.maxCoefficient, (reprisal.perMaxHpPercent * 100 * hpTaken) / maxHp)
}

function resolveOneTelegraph(state: CombatState, defs: GameDefs, actor: CombatActor): void {
  const telegraph = actor.telegraph
  if (telegraph === null || telegraph.skillId === undefined) return
  const skill = actor.skills.find((entry) => entry.id === telegraph.skillId)
  if (skill === undefined) throw new Error(`${actor.name} is missing skill '${telegraph.skillId}'`)
  const timeMs = telegraph.resolvesAtMs
  const cooldownReadyMs = armEnemyCooldown(actor, skill, timeMs)
  actor.telegraph = null
  const hpTaken = telegraph.hpTaken ?? 0
  const bonus = skill.reprisal === undefined ? 0 : reprisalBonus(skill.reprisal, hpTaken, actor.maxHp)
  state.log.push({
    type: 'telegraph',
    phase: 'resolve',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    tag: telegraph.tag,
    resolvesAtMs: timeMs,
    cooldownReadyMs,
    ...(skill.reprisal !== undefined ? { hpTaken, reprisalCoefficient: bonus } : {}),
  })
  if (state.outcome !== 'ongoing' || !state.hero.alive) return
  applyEnemySkill(state, defs, actor, skill, timeMs, true, bonus)
  if (actor.alive && state.outcome === 'ongoing') applyForcedRecovery(state, actor, skill, timeMs)
}

/** Clock category 3. Telegraphs due in this step resolve before actions. A test tag with no skill id stays put. */
function resolveTelegraphs(state: CombatState, defs: GameDefs, stepStart: number, stepEnd: number): void {
  const due: CombatActor[] = []
  for (const enemy of state.enemies) {
    const telegraph = enemy.telegraph
    if (telegraph === null || telegraph.skillId === undefined) continue
    if (telegraph.resolvesAtMs > stepStart && telegraph.resolvesAtMs <= stepEnd) due.push(enemy)
  }
  due.sort((left, right) => {
    const leftAt = left.telegraph?.resolvesAtMs ?? 0
    const rightAt = right.telegraph?.resolvesAtMs ?? 0
    if (leftAt !== rightAt) return leftAt - rightAt
    return left.slot - right.slot
  })
  for (const enemy of due) {
    if (state.outcome !== 'ongoing') return
    if (enemy.telegraph === null) continue
    resolveOneTelegraph(state, defs, enemy)
  }
  resolveReactions(state, defs, stepStart, stepEnd)
}

/** A reaction telegraph resolves without moving the actor's next ready time. */
function resolveOneReaction(state: CombatState, defs: GameDefs, actor: CombatActor): void {
  const reaction = actor.reaction
  if (reaction === null || reaction.skillId === undefined) return
  const skill = actor.skills.find((entry) => entry.id === reaction.skillId)
  if (skill === undefined) throw new Error(`${actor.name} is missing skill '${reaction.skillId}'`)
  const timeMs = reaction.resolvesAtMs
  actor.reaction = null
  state.log.push({
    type: 'telegraph',
    phase: 'resolve',
    timeMs,
    actorId: actor.id,
    actorName: actor.name,
    skillId: skill.id,
    skillName: skill.name,
    tag: reaction.tag,
    resolvesAtMs: timeMs,
    cooldownReadyMs: null,
  })
  if (state.outcome !== 'ongoing' || !actor.alive || !state.hero.alive) return
  applyEnemySkill(state, defs, actor, skill, timeMs, true)
}

function resolveReactions(state: CombatState, defs: GameDefs, stepStart: number, stepEnd: number): void {
  const due: CombatActor[] = []
  for (const enemy of state.enemies) {
    const reaction = enemy.reaction
    if (reaction === null || reaction.skillId === undefined) continue
    if (reaction.resolvesAtMs > stepStart && reaction.resolvesAtMs <= stepEnd) due.push(enemy)
  }
  due.sort((left, right) => {
    const leftAt = left.reaction?.resolvesAtMs ?? 0
    const rightAt = right.reaction?.resolvesAtMs ?? 0
    if (leftAt !== rightAt) return leftAt - rightAt
    return left.slot - right.slot
  })
  for (const enemy of due) {
    if (state.outcome !== 'ongoing') return
    if (enemy.reaction === null) continue
    resolveOneReaction(state, defs, enemy)
  }
}

function readWholeCount(value: unknown, label: string, omitted: number): number {
  if (value === undefined) return omitted
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a whole number of at least 0, received ${describeValue(value)}`)
  }
  return value
}

function readOptionalCount(value: unknown, label: string): number | null {
  if (value === undefined) return null
  return readWholeCount(value, label, 0)
}

function readOptionalJson(value: unknown, label: string): string | null {
  if (value === undefined) return null
  if (typeof value !== 'string') throw new Error(`${label} must be a JSON string, received ${describeValue(value)}`)
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error(`${label} must be valid JSON`)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object`)
  }
  return value
}

function readAllocatedNodeIds(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('allocated nodes must be a list')
  const ids: string[] = []
  for (let index = 0; index < value.length; index += 1) {
    const id = value[index]
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`allocated node ${index + 1} is missing an id`)
    }
    ids.push(id)
  }
  return ids
}

function readSkillIdList(value: unknown, label: string): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error(`${label} must be a list`)
  const ids: string[] = []
  const seen: { [id: string]: boolean } = {}
  for (let index = 0; index < value.length; index += 1) {
    const id = value[index]
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`${label} entry ${index + 1} is missing an id`)
    }
    if (seen[id] === true) throw new Error(`duplicate equipped skill '${id}'`)
    seen[id] = true
    ids.push(id)
  }
  return ids
}

/** Supply ids for one fight. Repeats are separate items. Ids no rule can use, such as a Smoke Bomb, ride along unused. */
function readSupplyList(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('carried supplies must be a list')
  return value.map((id: unknown, index) => {
    if (typeof id !== 'string' || id.length === 0) throw new Error(`carried supply ${index + 1} is missing an id`)
    return id
  })
}

function assertLoadout(equipped: readonly string[], rows: readonly PriorityRow[], defs: GameDefs): void {
  for (const id of equipped) {
    const skill = defs.skills[id]
    if (skill === undefined) throw new Error(`unknown skill '${id}'`)
    for (const effect of skill.effects) {
      if (effect.kind !== 'applyStatus') continue
      if (defs.statuses[effect.statusId] === undefined) {
        throw new Error(`skill '${id}' applies unknown status '${effect.statusId}'`)
      }
    }
  }
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    if (row === undefined || defs.skills[row.skillId] === undefined) {
      throw new Error(`priority row ${index + 1} references unknown skill '${row?.skillId ?? ''}'`)
    }
  }
}

function actionTarget(skill: SkillDef, targets: readonly CombatActor[]): { id: string; name: string } {
  const first = targets[0]
  if (first === undefined) throw new Error(`${skill.name} resolved without a target`)
  if (targets.length === 1) return { id: first.id, name: first.name }
  return { id: first.id, name: joinNames(targets.map((target) => target.name)) }
}

function scheduleSkill(
  hero: CombatHero,
  skill: SkillDef,
  scheduled: number,
): { nextReadyMs: number; cooldownReadyMs: number | null } {
  const coefficient =
    hero.pendingActionCoefficient === null ? skill.actionTimeCoefficient : hero.pendingActionCoefficient
  hero.pendingActionCoefficient = null
  const actionSeconds = actionTime(hero.baseActionSeconds, hero.agility, coefficient)
  const actionMs = roundDurationMs(actionSeconds, `${skill.id} action time`)
  const slowedMs = slowedActionMs(actionMs, chillSlowFraction(hero, scheduled))
  const nextReadyMs = scheduled + slowedMs
  let cooldownReadyMs: number | null = null
  const cooldownBase = hero.pendingCooldownSeconds === null ? skill.cooldownSeconds : hero.pendingCooldownSeconds
  hero.pendingCooldownSeconds = null
  if (cooldownBase > 0) {
    const cooldownSeconds = finalCooldownSeconds(cooldownBase, hero.cooldownReduction)
    const cooldownMs = roundDurationMs(cooldownSeconds, `${skill.id} cooldown`)
    cooldownReadyMs = scheduled + cooldownMs
    hero.cooldowns[skill.id] = cooldownReadyMs
  }
  hero.nextReadyMs = nextReadyMs
  return { nextReadyMs, cooldownReadyMs }
}

function paySkillCosts(state: CombatState, skill: SkillDef, timeMs: number): { ammoSpent: number; ammoRemaining: number } {
  const hero = state.hero
  const ammoCost = resolvedAmmoCost(hero, skill)
  if (!Number.isInteger(ammoCost) || ammoCost < 0) {
    throw new Error(`${skill.name} ammo cost must be a whole number of at least 0, received ${describeValue(ammoCost)}`)
  }
  const cost = hero.pendingSkillCost === null ? skill.cost : hero.pendingSkillCost
  hero.pendingSkillCost = null
  if (ammoCost > hero.specialAmmo || cost > hero.classResource) {
    throw new Error(
      `${hero.name} cannot pay ${skill.name}: readiness ${hero.classResource}, special arrows ${hero.specialAmmo}, costs ${cost} and ${ammoCost}`,
    )
  }
  payClassResource(state, timeMs, cost, 'payment')
  if (ammoCost > 0) hero.specialAmmo -= ammoCost
  return { ammoSpent: ammoCost, ammoRemaining: hero.specialAmmo }
}

/**
 * A class follow-up strike (a Spellblade Imbue rider) runs through the normal skill effect pipeline
 * right after the hero's own hit. Classes without the hook never reach this body.
 */
function resolveFollowUp(
  state: CombatState,
  defs: GameDefs,
  action: ClassAction,
  scheduled: number,
  deaths: PendingDeath[],
): void {
  const hook = classModule(state.hero.classId)?.followUp
  if (hook === undefined) return
  const followUp = hook(state, action, scheduled)
  if (followUp === null) return
  const targets: CombatActor[] = []
  for (const enemy of state.enemies) {
    if (enemy.alive && followUp.targetIds.includes(enemy.id)) targets.push(enemy)
  }
  if (targets.length === 0) return
  const hero = state.hero
  const strikes: ClassStrike[] = []
  applySkillEffects(state, defs, hero, followUp.skill, targets, scheduled, (school) => heroOutgoing(state, school, followUp.skill), (
    actor,
    result,
  ) => {
    const hpBefore = actor.hp
    applyHit(state, defs, hero, actor, scheduled, result, deaths)
    strikes.push({ targetId: actor.id, hit: result.hit, crit: result.crit, hpLost: hpBefore - actor.hp })
  })
  followUp.resolved?.(state, strikes, scheduled)
}

function resolveSkill(
  state: CombatState,
  defs: GameDefs,
  skill: SkillDef,
  targets: readonly CombatActor[],
  scheduled: number,
): void {
  const hero = state.hero
  const targetId = targets[0]?.id
  classModule(hero.classId)?.actionChosen?.(state, { kind: 'skill', skill, targetId }, scheduled)
  raceModule(hero.race)?.actionChosen?.(state, { kind: 'skill', skill, targetId }, scheduled)
  const payment = paySkillCosts(state, skill, scheduled)
  const timing = scheduleSkill(hero, skill, scheduled)
  const target = actionTarget(skill, targets)
  state.log.push({
    type: 'action',
    timeMs: scheduled,
    actorId: hero.id,
    actorName: hero.name,
    targetId: target.id,
    targetName: target.name,
    action: 'skill',
    skillId: skill.id,
    skillName: skill.name,
    scheduledMs: scheduled,
    nextReadyMs: timing.nextReadyMs,
    cooldownReadyMs: timing.cooldownReadyMs,
    ...(payment.ammoSpent > 0 ? { ammoSpent: payment.ammoSpent, ammoRemaining: payment.ammoRemaining } : {}),
  })
  const deaths: PendingDeath[] = []
  const strikes: ClassStrike[] = []
  applySkillEffects(state, defs, hero, skill, targets, scheduled, (school) => heroOutgoing(state, school, skill), (
    actor,
    result,
  ) => {
    const hpBefore = actor.hp
    applyHit(state, defs, hero, actor, scheduled, result, deaths)
    strikes.push({ targetId: actor.id, hit: result.hit, crit: result.crit, hpLost: hpBefore - actor.hp })
  })
  const crit = strikes.some((strike) => strike.hit && strike.crit)
  const resolved = { kind: 'skill' as const, skill, targetId, crit, strikes }
  resolveFollowUp(state, defs, resolved, scheduled, deaths)
  classModule(hero.classId)?.actionResolved?.(state, resolved, scheduled, defs)
  raceModule(hero.race)?.actionResolved?.(state, resolved, scheduled)
  commitDeaths(state, deaths)
}

/**
 * Use one carried supply. It takes its action time, has no cost or cooldown, and runs no class or
 * race hook. A Healing Draught restores a fixed share of maximum HP with no roll.
 */
function resolveSupply(state: CombatState, skill: SkillDef, scheduled: number): void {
  const hero = state.hero
  const index = hero.supplies.indexOf(skill.id)
  if (index < 0) throw new Error(`${hero.name} has no ${skill.name} left`)
  hero.supplies.splice(index, 1)
  const timing = scheduleSkill(hero, skill, scheduled)
  state.log.push({
    type: 'supplyUse',
    timeMs: scheduled,
    actorId: hero.id,
    actorName: hero.name,
    supplyId: skill.id,
    supplyName: skill.name,
    left: hero.supplies.filter((id) => id === skill.id).length,
    nextReadyMs: timing.nextReadyMs,
  })
  for (const effect of skill.effects) {
    if (effect.kind === 'heal') {
      const result = resolveHeal({
        maxHp: hero.maxHp,
        maxHpFraction: effect.maxHpFraction,
        healingPower: 0,
        healingCoefficient: 0,
        outgoingModifier: 1,
        healingReceived: supplyHealingReceived(hero),
        roll: 1,
      })
      const targetHpBefore = hero.hp
      const targetHpAfter = Math.min(hero.maxHp, targetHpBefore + result.amount)
      hero.hp = targetHpAfter
      const event: HealEvent = {
        type: 'heal',
        timeMs: scheduled,
        actorId: hero.id,
        actorName: hero.name,
        targetId: hero.id,
        targetName: hero.name,
        targetHpBefore,
        targetHpAfter,
        ...result,
      }
      state.log.push(event)
      continue
    }
    if (effect.kind === 'cleanse') {
      cleanseListed(state, hero, scheduled, effect.statusIds, effect.limit)
      continue
    }
    if (effect.kind === 'telegraphWard') {
      hero.telegraphWard = {
        untilMs: scheduled + roundDurationMs(effect.durationSeconds, `${skill.id} ward`),
        eliteDamageFraction: effect.eliteDamageFraction,
        name: skill.name,
        charges: effect.charges ?? 1,
      }
      continue
    }
    if (effect.kind === 'statusImmunity') {
      const untilMs = scheduled + roundDurationMs(effect.durationSeconds, `${skill.id} immunity`)
      const current = hero.statusImmunity
      hero.statusImmunity = {
        statusIds: [...new Set([...(current === null || current.untilMs < scheduled ? [] : current.statusIds), ...effect.statusIds])],
        untilMs: current === null ? untilMs : Math.max(current.untilMs, untilMs),
        name: skill.name,
      }
      continue
    }
    if (effect.kind === 'barrier' && effect.source === 'anchorMaxHp') {
      const amount = hero.maxHp * effect.coefficient
      const expiresMs = scheduled + roundDurationMs(effect.durationSeconds, `${skill.id} barrier`)
      const replaced = hero.barrier
      hero.barrier = amount
      hero.barrierExpiresMs = expiresMs
      state.log.push({ type: 'barrier', timeMs: scheduled, actorId: hero.id, actorName: hero.name, sourceId: hero.id, sourceName: hero.name, amount, expiresMs, replaced })
      continue
    }
    throw new Error(`supply '${skill.id}' effect '${effect.kind}' cannot be used`)
  }
}

function decideFallback(state: CombatState, defs: GameDefs, timeMs: number): FallbackDecision {
  const hook = classModule(state.hero.classId)?.fallbackAction
  if (hook === undefined) return { kind: 'basicAttack' }
  return hook(state, defs, timeMs)
}

function logWait(state: CombatState, timeMs: number, reason: string): void {
  const hero = state.hero
  if (hero.waiting) return
  hero.waiting = true
  state.log.push({
    type: 'wait',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    reason,
  })
}

function resolveHeroAction(state: CombatState, defs: GameDefs): void {
  const hero = state.hero
  hero.overhealed = false
  const scheduled = hero.nextReadyMs
  const stackPick = pickStack(state, defs, hero, scheduled)
  if (stackPick !== null) applyStackPick(state, hero, stackPick, scheduled)
  const manual = evaluateManualAction(state, defs, hero, scheduled)
  if (manual.kind !== 'none') {
    state.queuedSkillId = null
    state.log.push(manual.event)
  }
  const choice: HeroActionChoice =
    manual.kind === 'use'
      ? { kind: 'skill', skill: manual.skill, targets: manual.targets, focus: manual.focus, events: [] }
      : chooseHeroAction(state, defs, hero, scheduled, stackPick === null ? undefined : activeRules(hero, stackPick.id))
  for (const event of choice.events) state.log.push(event)
  if (choice.kind === 'basicAttack') {
    if (stackPick !== null && withholdsBasicAttack(state, defs, hero, stackPick.id, scheduled)) {
      logWait(state, scheduled, `${stackName(hero, stackPick.id)} makes no basic attack`)
      return
    }
    const decision = decideFallback(state, defs, scheduled)
    if (decision.kind === 'wait') {
      logWait(state, scheduled, decision.reason)
      return
    }
    if (decision.kind === 'skill') {
      const base = defs.skills[decision.skillId]
      if (base === undefined) throw new Error(`fallback skill '${decision.skillId}' is not defined`)
      const skill = heroSkill(hero, base)
      const aimed = skillActionTargets(state, hero, skill)
      if (aimed.targets.length === 0) {
        logWait(state, scheduled, 'no target')
        return
      }
      hero.waiting = false
      endUntilNextAction(state, hero, scheduled)
      if (aimed.focus !== null && aimed.focus.side === 'enemy') hero.currentTargetId = aimed.focus.id
      resolveSkill(state, defs, skill, aimed.targets, scheduled)
      return
    }
    hero.waiting = false
    endUntilNextAction(state, hero, scheduled)
    resolveBasicAttack(state, defs, hero)
    return
  }
  hero.waiting = false
  endUntilNextAction(state, hero, scheduled)
  if (choice.skill.supply === true) {
    resolveSupply(state, choice.skill, scheduled)
    return
  }
  if (choice.focus !== null && choice.focus.side === 'enemy') hero.currentTargetId = choice.focus.id
  resolveSkill(state, defs, choice.skill, choice.targets, scheduled)
}

/**
 * An armed trap resolves when its target is ready, before that action.
 * Success pushes the action. Failure leaves the ready time alone so the action happens now.
 * Returns true when the action was postponed.
 */
function triggerArmedTrap(state: CombatState, defs: GameDefs, actor: CombatActor, scheduled: number): boolean {
  const trap = actor.armedTrap
  if (trap === null) return false
  actor.armedTrap = null
  const skill = defs.skills[trap.skillId]
  if (skill === undefined) throw new Error(`armed trap skill '${trap.skillId}' is not defined`)
  const readyBefore = actor.nextReadyMs
  const potency = trap.potencyBonus
  tryApplyStatus({
    state,
    defs,
    source: state.hero,
    target: actor,
    skill,
    effect: {
      kind: 'applyStatus',
      statusId: 'stun',
      baseChance: trap.baseChance,
      ...(typeof potency === 'number' ? { potency } : {}),
    },
    timeMs: scheduled,
    applyingHit: false,
    hpDamageDealt: 0,
  })
  if (actor.nextReadyMs === readyBefore && typeof trap.resistDelayMs === 'number' && trap.resistDelayMs > 0) {
    pushActorTiming(actor, trap.resistDelayMs)
    state.log.push({
      type: 'actionDelay',
      timeMs: scheduled,
      actorId: state.hero.id,
      actorName: state.hero.name,
      targetId: actor.id,
      targetName: actor.name,
      delayMs: trap.resistDelayMs,
      nextReadyMs: actor.nextReadyMs,
    })
  }
  return actor.nextReadyMs !== readyBefore
}

/** Bleed ticks when the actor becomes ready, before that action. Chill was already baked into the previous recovery. */
function resolveActor(state: CombatState, defs: GameDefs, actor: CombatActor): void {
  const scheduled = actor.nextReadyMs
  if (triggerArmedTrap(state, defs, actor, scheduled)) return
  const bleed = takeBleedTicks(actor, scheduled)
  for (const tick of bleed.ticks) {
    if (!actor.alive) break
    applyStatusDamage(state, defs, tick)
  }
  if (bleed.expired !== null) {
    state.log.push({
      type: 'statusExpired',
      timeMs: scheduled,
      actorId: actor.id,
      actorName: actor.name,
      statusId: 'bleed',
      statusName: bleed.expired.name,
      stacks: bleed.expired.stacks,
    })
  }
  if (!actor.alive || state.outcome !== 'ongoing') return
  if (actor.side === 'hero') resolveHeroAction(state, defs)
  else resolveEnemyAction(state, defs, actor)
}

function waitingCanAct(state: CombatState, defs: GameDefs, timeMs: number): boolean {
  const saved = { a: state.rng.a, b: state.rng.b, c: state.rng.c, d: state.rng.d }
  try {
    const hero = state.hero
    const manual = evaluateManualAction(state, defs, hero, timeMs)
    if (manual.kind === 'use') return true
    const stackPick = pickStack(state, defs, hero, timeMs)
    const choice = chooseHeroAction(state, defs, hero, timeMs, stackPick === null ? undefined : activeRules(hero, stackPick.id))
    if (choice.kind === 'skill') return true
    if (stackPick !== null && withholdsBasicAttack(state, defs, hero, stackPick.id, timeMs)) return false
    const decision = decideFallback(state, defs, timeMs)
    if (decision.kind === 'wait') return false
    if (decision.kind === 'basicAttack') return true
    const base = defs.skills[decision.skillId]
    if (base === undefined) throw new Error(`fallback skill '${decision.skillId}' is not defined`)
    const skill = heroSkill(hero, base)
    return skillActionTargets(state, hero, skill).targets.length > 0
  } finally {
    state.rng = saved
  }
}

function resolveActions(state: CombatState, defs: GameDefs, stepStart: number, stepEnd: number): void {
  while (state.outcome === 'ongoing') {
    const due = dueActors(state, stepStart, stepEnd)
    if (due.length === 0) break
    due.sort(compareReady)
    const actor = due[0]
    if (actor === undefined) return
    resolveActor(state, defs, actor)
  }
  if (state.outcome !== 'ongoing') return
  const hero = state.hero
  if (!hero.waiting || !hero.alive) return
  if (!waitingCanAct(state, defs, stepEnd)) return
  hero.waiting = false
  hero.nextReadyMs = stepEnd
  resolveActor(state, defs, hero)
}

/** One regen event per whole second. The 10 ms steps between those seconds are not logged. */
function applyResourceRegen(state: CombatState, stepStart: number, stepEnd: number): void {
  const hero = state.hero
  if (!hero.alive || state.outcome !== 'ongoing') return
  if (hero.resourceRegenPerSecond <= 0 || hero.classResourceId === '') return
  const firstSecond = Math.floor(stepStart / 1000) + 1
  const lastSecond = Math.floor(stepEnd / 1000)
  for (let second = firstSecond; second <= lastSecond; second += 1) {
    const timeMs = second * 1000
    if (timeMs <= stepStart || timeMs > stepEnd) continue
    grantClassResource(state, timeMs, hero.resourceRegenPerSecond, 'regen')
  }
}

/** One regeneration event per whole second for enemies that have a regen trait. */
function applyEnemyRegen(state: CombatState, stepStart: number, stepEnd: number): void {
  if (state.outcome !== 'ongoing') return
  const firstSecond = Math.floor(stepStart / 1000) + 1
  const lastSecond = Math.floor(stepEnd / 1000)
  for (let second = firstSecond; second <= lastSecond; second += 1) {
    const timeMs = second * 1000
    if (timeMs <= stepStart || timeMs > stepEnd) continue
    for (const enemy of state.enemies) {
      if (!enemy.alive || state.outcome !== 'ongoing') continue
      onEnemySecond(state, enemy, timeMs)
    }
  }
}

function readEnemySetup(value: unknown, index: number): {
  defId: string
  slot: number
  revealed: boolean
  level: number | undefined
  summon: boolean
  rank: number
} {
  assertObject(value, `enemy setup ${index + 1}`)
  const defId = value.defId
  if (typeof defId !== 'string' || defId.length === 0) {
    throw new Error(`enemy setup ${index + 1} is missing a defId`)
  }
  const slot = value.slot
  if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0) {
    throw new Error(
      `enemy slot must be an integer of at least 0, received ${describeValue(slot)}`,
    )
  }
  let revealed = true
  if (value.revealed !== undefined) {
    if (typeof value.revealed !== 'boolean') {
      throw new Error(
        `enemy setup ${index + 1} revealed must be a boolean, received ${describeValue(value.revealed)}`,
      )
    }
    revealed = value.revealed
  }
  let level: number | undefined
  if (value.level !== undefined) {
    if (typeof value.level !== 'number') {
      throw new Error(
        `enemy setup ${index + 1} level must be a number, received ${describeValue(value.level)}`,
      )
    }
    level = value.level
  }
  let summon = false
  if (value.summon !== undefined) {
    if (typeof value.summon !== 'boolean') {
      throw new Error(
        `enemy setup ${index + 1} summon must be a boolean, received ${describeValue(value.summon)}`,
      )
    }
    summon = value.summon
  }
  let rank = 0
  if (value.rank !== undefined) {
    if (typeof value.rank !== 'number' || !Number.isInteger(value.rank) || value.rank < 0) {
      throw new Error(
        `enemy setup ${index + 1} rank must be an integer of at least 0, received ${describeValue(value.rank)}`,
      )
    }
    rank = value.rank
  }
  return { defId, slot, revealed, level, summon, rank }
}

function ratingDefaults(stats: { maxHp: number; power: number; armor: number; resistance: number }): {
  rankMaxHp: number
  rankPower: number
  rankArmor: number
  rankResistance: number
  anchorMaxHp: number
  defenseBonusMultiplier: number
  defenseBonusExpiresMs: number
  pressureStacks: number
  pressureNextMs: number
  pressureIntervalMs: number
  pressureMaxStacks: number
  pressurePowerMultiplier: number
  pressureDefenseMultiplier: number
  pressureActionSpeed: number
  timePressureStartMs: number
  phases: CombatActor['phases']
  phaseSkillsDue: CombatActor['phaseSkillsDue']
} {
  return {
    rankMaxHp: stats.maxHp,
    rankPower: stats.power,
    rankArmor: stats.armor,
    rankResistance: stats.resistance,
    anchorMaxHp: 0,
    defenseBonusMultiplier: 1,
    defenseBonusExpiresMs: 0,
    pressureStacks: 0,
    pressureNextMs: 0,
    pressureIntervalMs: 0,
    pressureMaxStacks: 0,
    pressurePowerMultiplier: 1,
    pressureDefenseMultiplier: 1,
    pressureActionSpeed: 1,
    timePressureStartMs: 0,
    phases: [],
    phaseSkillsDue: [],
  }
}

/** Copies a `timePressure` definition into the actor's pressure fields; a missing one leaves the defaults. */
function timePressureFields(def: EnemyDef): Partial<CombatActor> {
  const pressure = def.timePressure
  if (pressure === undefined) return {}
  return {
    timePressureStartMs: pressure.startMs,
    pressureIntervalMs: pressure.intervalMs,
    pressureMaxStacks: pressure.maxStacks,
    pressurePowerMultiplier: pressure.power,
    pressureDefenseMultiplier: pressure.defense,
    pressureActionSpeed: pressure.actionSpeed,
  }
}

function actorFromEnemy(
  def: EnemyDef,
  slot: number,
  revealed: boolean,
  level: number,
  summon: boolean,
  rank: number,
): CombatActor {
  if (def.id.length === 0) throw new Error('enemy definition is missing an id')
  if (def.name.length === 0) throw new Error(`enemy ${def.id} is missing a name`)
  assertEnemyDef(def)
  const filler = enemyFiller(def)
  assertSchool(filler.school, `enemy ${def.id} filler school`)
  if (def.boss !== undefined && typeof def.boss !== 'boolean') {
    throw new Error(`enemy ${def.id} boss must be a boolean, received ${describeValue(def.boss)}`)
  }
  const derived = deriveEnemyStats({
    level,
    archetype: def.archetype,
    elite: def.elite,
    overrides: def.overrides,
  })
  const stats = def.echoRank === true ? applyEchoRank(derived, rank, def.echoGrowth) : derived
  const actionTimeMs = roundDurationMs(stats.actionTime, `${def.id} action time`)
  return {
    id: `${def.id}#${slot}`,
    name: def.name,
    side: 'enemy',
    slot,
    level,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    alive: true,
    school: filler.school,
    power: stats.power,
    accuracy: stats.accuracy,
    evasion: stats.evasion,
    armor: stats.armor,
    resistance: stats.resistance,
    penetration: 0,
    // Ordinary enemies cannot critically hit.
    critChance: 0,
    critDamage: CRIT_DAMAGE_BASE,
    consistency: stats.consistency,
    actionTimeMs,
    nextReadyMs: actionTimeMs,
    ...guardDefaults(),
    ...specialDefaults(),
    intellect: 0,
    vitality: 0,
    spirit: 0,
    statusPotency: 0,
    physicalStatusResistance: 0,
    magicalStatusResistance: 0,
    boss: def.boss === true,
    elite: def.elite === true,
    revealed,
    archetype: def.archetype,
    rank,
    bossPhase: 0,
    ...ratingDefaults(stats),
    ...timePressureFields(def),
    phases: copyBossPhases(def.phases),
    telegraph: null,
    skills: copyEnemySkills(def),
    defId: def.id,
    traitIds: [...(def.traitIds ?? [])],
    ...(def.regenMultiplier === undefined ? {} : { regenMultiplier: def.regenMultiplier }),
    xp: summon ? 0 : stats.xp,
    summon,
    fillerCoefficient: filler.coefficient,
    cooldowns: {},
    armedTrap: null,
    statuses: emptyStatuses(),
  }
}

function applySuppliedResources(hero: CombatHero, setup: CombatHeroSetup): void {
  if (setup.startingResource !== undefined) {
    if (
      typeof setup.startingResource !== 'number' ||
      !Number.isFinite(setup.startingResource) ||
      setup.startingResource < 0
    ) {
      throw new Error(
        `starting resource must be at least 0, received ${describeValue(setup.startingResource)}`,
      )
    }
    hero.suppliedResource = setup.startingResource
  }
  if (setup.specialAmmo !== undefined) {
    if (typeof setup.specialAmmo !== 'number' || !Number.isInteger(setup.specialAmmo) || setup.specialAmmo < 0) {
      throw new Error(
        `starting special ammo must be a whole number of at least 0, received ${describeValue(setup.specialAmmo)}`,
      )
    }
    hero.suppliedAmmo = setup.specialAmmo
    hero.specialAmmo = setup.specialAmmo
  }
  if (setup.vow !== undefined) {
    if (typeof setup.vow !== 'string') {
      throw new Error(`vow must be a string, received ${describeValue(setup.vow)}`)
    }
    hero.suppliedVow = setup.vow
  }
  if (setup.carryResource !== undefined) {
    if (typeof setup.carryResource !== 'boolean') {
      throw new Error(`carryResource must be a boolean, received ${describeValue(setup.carryResource)}`)
    }
    hero.carryResource = setup.carryResource
  }
  if (setup.startingHp !== undefined) {
    if (typeof setup.startingHp !== 'number' || !Number.isFinite(setup.startingHp) || setup.startingHp < 0) {
      throw new Error(`starting HP must be at least 0, received ${describeValue(setup.startingHp)}`)
    }
    hero.hp = setup.startingHp > hero.maxHp ? hero.maxHp : setup.startingHp
  }
  const startingFocus = readStartingFocus(setup.startingFocus)
  if (startingFocus !== null) hero.suppliedFocus = startingFocus
  const ferocityProgress = readFerocityProgress(setup.ferocityProgress)
  if (ferocityProgress !== null) hero.suppliedFerocity = ferocityProgress
  const souls = readOptionalCount(setup.startingSouls, 'starting souls')
  if (souls !== null) hero.suppliedSouls = souls > SOUL_CAP ? SOUL_CAP : souls
  if (setup.curse !== undefined) {
    if (typeof setup.curse !== 'string' || !(CURSES as readonly string[]).includes(setup.curse)) {
      throw new Error(`curse must be one of ${CURSES.join(', ')}, received ${describeValue(setup.curse)}`)
    }
    hero.suppliedCurse = setup.curse
  }
}

function actorFromHero(setup: CombatSetup, defs: GameDefs): CombatHero {
  const hero = setup.hero
  if (typeof hero.id !== 'string' || hero.id.length === 0) {
    throw new Error('combat hero is missing an id')
  }
  if (typeof hero.name !== 'string' || hero.name.length === 0) {
    throw new Error('combat hero is missing a name')
  }
  const derived = deriveHeroStats({
    level: hero.level,
    classId: hero.classId,
    attributes: hero.attributes,
    gear: hero.gear,
    racialNodeIds: hero.allocatedNodeIds,
    renaissance: hero.renaissance === true,
    ...(hero.statBonuses ?? {}),
  })
  const renaissance =
    hero.renaissance === true && readAllocatedNodeIds(hero.allocatedNodeIds).includes(NODE_HUMAN_RENAISSANCE)
  const school = heroSchool(hero.gear.mainHand.kind)
  const actionTimeMs = roundDurationMs(derived.actionTime, `${hero.id} action time`)
  const actionRatio = WEAPON_ACTION_TIME[hero.gear.mainHand.kind]
  const equippedSkillIds = readSkillIdList(hero.equippedSkillIds, 'equipped skills')
  const parsedRules = parsePriorityRules(
    { rows: hero.priorityRows ?? [], targetPriority: hero.targetPriority },
    defs,
  )
  if (!parsedRules.ok) throw new Error(parsedRules.reason)
  const stackParse = parseRuleStacks(hero.ruleStacks ?? [], defs)
  if (!stackParse.ok) throw new Error(stackParse.reason)
  const parsedStacks = stackParse.stacks
  return {
    id: hero.id,
    name: hero.name,
    side: 'hero',
    slot: 0,
    level: hero.level,
    hp: derived.maxHp,
    maxHp: derived.maxHp,
    alive: true,
    school,
    power: school === 'physical' ? derived.physicalPower : derived.magicalPower,
    accuracy: derived.accuracy,
    evasion: derived.evasion,
    armor: derived.armor,
    resistance: derived.resistance,
    penetration: school === 'physical' ? derived.armorPenetration : derived.magicalPenetration,
    critChance: derived.critChance,
    critDamage: derived.critDamage,
    // A new hero has Consistency 0: damage rolls from 60% through 100%.
    consistency: renaissance ? RENAISSANCE_CONSISTENCY : 0,
    actionTimeMs,
    nextReadyMs: actionTimeMs,
    ...guardDefaults(),
    ...specialDefaults(),
    intellect: hero.attributes.intellect,
    vitality: hero.attributes.vitality,
    spirit: hero.attributes.spirit,
    statusPotency: 0,
    physicalStatusResistance: derived.physicalStatusResistance,
    magicalStatusResistance: derived.magicalStatusResistance,
    boss: false,
    elite: false,
    revealed: true,
    archetype: 'standard',
    rank: 0,
    bossPhase: 0,
    ...ratingDefaults({
      maxHp: derived.maxHp,
      power: school === 'physical' ? derived.physicalPower : derived.magicalPower,
      armor: derived.armor,
      resistance: derived.resistance,
    }),
    telegraph: null,
    skills: [],
    defId: '',
    traitIds: [],
    xp: 0,
    summon: false,
    fillerCoefficient: BASIC_ATTACK_COEFFICIENT,
    cooldowns: {},
    armedTrap: null,
    statuses: emptyStatuses(),
    physicalPower: derived.physicalPower,
    magicalPower: derived.magicalPower,
    healingPower: derived.healingPower,
    healingReceived: 1 + derived.healingReceivedBonus,
    cooldownReduction: derived.cooldownReduction,
    agility: hero.attributes.agility,
    baseActionSeconds: actionRatio.numerator / actionRatio.denominator,
    armorPenetration: derived.armorPenetration,
    magicalPenetration: derived.magicalPenetration,
    lifestealFraction: derived.lifestealFraction,
    mainHandKind: hero.gear.mainHand.kind,
    offHandKind: hero.gear.offHand === null ? null : hero.gear.offHand.kind,
    equippedSkillIds,
    priorityRows: parsedRules.rows,
    ...(parsedStacks.length > 0
      ? { ruleStacks: parsedStacks, stackState: { activeId: DEFAULT_STACK_ID, sinceMs: null, manualId: null } }
      : {}),
    classId: hero.classId,
    classResource: 0,
    classResourceId: '',
    classResourceMax: 0,
    classResourceScope: 'encounter',
    resourceRegenPerSecond: 0,
    classState: {},
    race: readRace(hero.race),
    raceState: {},
    suppliedFocus: null,
    suppliedFerocity: null,
    suppliedSouls: null,
    suppliedCurse: null,
    waiting: false,
    specialAmmo: 0,
    resourceFraction: 0,
    suppliedResource: null,
    suppliedAmmo: null,
    suppliedVow: null,
    carryResource: false,
    field: null,
    overhealed: false,
    pendingCoefficient: null,
    pendingSkillCost: null,
    pendingCooldownSeconds: null,
    pendingActionCoefficient: null,
    allocatedNodeIds: readAllocatedNodeIds(hero.allocatedNodeIds),
    expeditionMomentum: readWholeCount(hero.expeditionMomentum, 'expedition momentum', 0),
    carriedSupplyCount: readWholeCount(hero.carriedSupplyCount, 'carried supplies', 0),
    supplies: readSupplyList(hero.supplies),
    skillDodgeUntilMs: null,
    telegraphWard: null,
    statusImmunity: null,
    stolenSupplies: [],
    suppliedArrowCount: readOptionalCount(hero.specialArrowCount, 'special arrow count'),
    suppliedTrapperCooldown: readOptionalCount(hero.trapperCooldown, 'trapper cooldown'),
    suppliedMageCharges: readOptionalJson(hero.mageCharges, 'mage charges'),
    suppliedPreparedSpells: hero.preparedSpells === undefined ? null : readSkillIdList(hero.preparedSpells, 'prepared spells'),
    targetPriority: parsedRules.targetPriority,
    currentTargetId: null,
  }
}

export function createCombat(setup: CombatSetup, defs: GameDefs, seed: number): CombatState {
  assertObject(setup, 'combat setup')
  if (typeof setup.hero !== 'object' || setup.hero === null) {
    throw new Error('combat setup is missing a hero')
  }
  if (!Array.isArray(setup.enemies) || setup.enemies.length === 0) {
    throw new Error('combat setup has no enemies')
  }
  const rng = createRng(seed)
  assertDefs(defs)

  const seenSlots: { [slot: number]: boolean } = {}
  const enemies: CombatActor[] = []
  for (let index = 0; index < setup.enemies.length; index += 1) {
    const entry = readEnemySetup(setup.enemies[index], index)
    if (seenSlots[entry.slot] === true) throw new Error(`duplicate enemy slot ${entry.slot}`)
    seenSlots[entry.slot] = true
    const def = defs.enemies[entry.defId]
    if (def === undefined) throw new Error(`unknown enemy '${entry.defId}'`)
    const level = enemySpawnLevel(def, entry.level)
    enemies.push(actorFromEnemy(def, entry.slot, entry.revealed, level, entry.summon, entry.rank))
  }
  enemies.sort((a, b) => a.slot - b.slot)
  for (const enemy of enemies) {
    const bonus = enemyActionSpeedBonus(enemies, enemy)
    if (bonus <= 0) continue
    enemy.nextReadyMs = enemyRecoveryMs(enemy.actionTimeMs, 1, 0, bonus)
  }

  const hero = actorFromHero(setup, defs)
  applySuppliedResources(hero, setup.hero)
  assertLoadout(hero.equippedSkillIds, hero.priorityRows, defs)
  const state: CombatState = {
    timeMs: 0,
    rng,
    hero,
    enemies,
    log: [],
    outcome: 'ongoing',
    seed,
    queuedSkillId: null,
  }
  state.log.push({
    type: 'encounterStart',
    timeMs: 0,
    seed,
    heroId: hero.id,
    heroName: hero.name,
    enemies: enemies.map((enemy) => ({ id: enemy.id, name: enemy.name, slot: enemy.slot })),
  })
  classModule(hero.classId)?.encounterStart?.(state, 0, defs)
  raceModule(hero.race)?.encounterStart?.(state, 0)
  for (const enemy of enemies) onEnemySpawn(state, enemy)
  flushPhaseSkills(state, defs)
  return state
}

/**
 * Advance exactly one 10 ms step.
 * Inside the step: expiries, periodic ticks, telegraph resolutions, then actions.
 * Actions due in (timeMs, timeMs + 10] resolve at their scheduled ready time.
 */
export function stepCombat(state: CombatState, defs: GameDefs): CombatState {
  assertDefs(defs)
  assertObject(state, 'combat state')
  if (
    state.outcome !== 'ongoing' &&
    state.outcome !== 'victory' &&
    state.outcome !== 'defeat' &&
    state.outcome !== 'timeout'
  ) {
    throw new Error(`combat outcome is unknown, received ${describeValue(state.outcome)}`)
  }
  if (state.outcome !== 'ongoing') return state
  if (typeof state.timeMs !== 'number' || !Number.isInteger(state.timeMs) || state.timeMs < 0) {
    throw new Error(`combat time must be an integer of at least 0, received ${describeValue(state.timeMs)}`)
  }

  const stepStart = state.timeMs
  const stepEnd = stepStart + STEP_MS
  flushPhaseSkills(state, defs)
  resolveExpiries(state, stepStart, stepEnd)
  resolvePeriodicTicks(state, defs, stepStart, stepEnd)
  applyResourceRegen(state, stepStart, stepEnd)
  applyEnemyRegen(state, stepStart, stepEnd)
  resolveTelegraphs(state, defs, stepStart, stepEnd)
  resolveActions(state, defs, stepStart, stepEnd)
  state.timeMs = stepEnd
  return state
}

/** Run until victory, defeat, or the clock reaches `maxMs` (timeout). */
export function runCombat(state: CombatState, defs: GameDefs, maxMs: number): CombatState {
  assertMaxMs(maxMs)
  assertDefs(defs)
  assertObject(state, 'combat state')
  if (state.outcome !== 'ongoing') return state
  if (state.timeMs >= maxMs) {
    endEncounter(state, 'timeout', state.timeMs)
    return state
  }
  while (state.outcome === 'ongoing' && state.timeMs < maxMs) {
    stepCombat(state, defs)
    if (state.outcome === 'ongoing' && state.timeMs >= maxMs) {
      endEncounter(state, 'timeout', state.timeMs)
    }
  }
  return state
}
