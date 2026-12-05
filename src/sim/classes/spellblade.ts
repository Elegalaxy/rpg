import type {
  BarrierEvent,
  ClassAction,
  ClassFollowUp,
  ClassModule,
  ClassStrike,
  CombatHero,
  CombatState,
  OutgoingModifierQuery,
} from '../types.ts'
import {
  BULWARK_REDUCTION,
  FLAME_BRAND_ID,
  FOLLOW_THROUGH_REFUND,
  FROST_BRAND_ID,
  GUARD_FRACTION,
  GUARD_SECONDS,
  KEEN_EDGE_FACTOR,
  NODE_ARCANE_BULWARK,
  NODE_FOLLOW_THROUGH,
  NODE_KEEN_EDGE,
  NODE_RESONANT_GUARD,
  NODE_SPELLSURGE,
  NODE_TWIN_EDGE,
  RESONANCE_MAXIMUM,
  RESONANCE_PER_WEAPON_HIT,
  RUNIC_STRIKE_EXTRA_RESONANCE,
  RUNIC_STRIKE_ID,
  SPELLSURGE_DAMAGE,
  STATE_IMBUE,
  STATE_IMBUE_ELEMENT,
  STATE_SURGE,
  chargesPerImbue,
  hasNode,
  imbueCharges,
  imbueElement,
  isSpell,
  isWeaponAction,
  riderSkill,
  setState,
  spellCost,
} from './spellbladeAdjust.ts'
import {
  defineClassResource,
  grantClassResource,
  normalizeBasicAttackResource,
  setClassResource,
} from './resources.ts'

export const RESONANCE_RESOURCE_ID = 'resonance'
export const RESONANCE_SCOPE = 'encounter' as const
export const RESONANCE_START = 0

function clearEncounterState(hero: CombatHero): void {
  setState(hero, STATE_IMBUE, null)
  setState(hero, STATE_IMBUE_ELEMENT, null)
  setState(hero, STATE_SURGE, null)
}

function encounterStart(state: CombatState, timeMs: number): void {
  const hero = state.hero
  clearEncounterState(hero)
  setState(hero, STATE_IMBUE, 0)
  defineClassResource(state, timeMs, {
    id: RESONANCE_RESOURCE_ID,
    maximum: RESONANCE_MAXIMUM,
    scope: RESONANCE_SCOPE,
    amount: RESONANCE_START,
    regenPerSecond: 0,
  })
}

function encounterEnd(state: CombatState, timeMs: number): void {
  clearEncounterState(state.hero)
  setClassResource(state, timeMs, 0, 'encounterEnd')
}

function actionChosen(state: CombatState, action: ClassAction): void {
  if (action.kind !== 'skill' || !isSpell(action.skill)) return
  const hero = state.hero
  const skill = action.skill
  if (skill.cost <= 0) return
  if (hasNode(hero, NODE_SPELLSURGE) && hero.classResource >= RESONANCE_MAXIMUM) setState(hero, STATE_SURGE, true)
  const cost = spellCost(hero, skill)
  if (cost !== skill.cost) hero.pendingSkillCost = cost
}

function hitHpLost(action: ClassAction): number {
  if (action.kind === 'basicAttack') return action.hpLost ?? 0
  let lost = 0
  for (const strike of action.strikes ?? []) lost += strike.hpLost ?? 0
  return lost
}

/** The enemy a weapon action struck: the basic attack target, or the first struck target of a skill. */
function struckTargetId(action: ClassAction): string | null {
  if (action.kind === 'basicAttack') return action.hit && action.targetId !== undefined ? action.targetId : null
  for (const strike of action.strikes ?? []) {
    if (strike.hit) return strike.targetId
  }
  return null
}

function spendCharge(hero: CombatHero): void {
  setState(hero, STATE_IMBUE, Math.max(0, imbueCharges(hero) - 1))
}

/**
 * An Imbued weapon hit spends one charge and adds a Magical rider on the same target. A missed basic
 * attack also spends a charge, unless Arcane Bulwark keeps it.
 */
function followUp(state: CombatState, action: ClassAction, timeMs: number): ClassFollowUp | null {
  const hero = state.hero
  if (imbueCharges(hero) <= 0 || !isWeaponAction(action)) return null
  const targetId = struckTargetId(action)
  if (targetId === null) {
    if (action.kind === 'basicAttack' && !action.hit && !hasNode(hero, NODE_ARCANE_BULWARK)) spendCharge(hero)
    return null
  }
  let alive = false
  for (const enemy of state.enemies) {
    if (enemy.id === targetId && enemy.alive) alive = true
  }
  if (!alive) return null
  const element = imbueElement(hero)
  const primaryLost = hitHpLost(action)
  spendCharge(hero)
  if (hasNode(hero, NODE_FOLLOW_THROUGH)) grantClassResource(state, timeMs, FOLLOW_THROUGH_REFUND, 'followThrough')
  return {
    skill: riderSkill(element, hasNode(hero, NODE_TWIN_EDGE)),
    targetIds: [targetId],
    resolved: (innerState: CombatState, strikes: readonly ClassStrike[], resolvedMs: number) => {
      if (!hasNode(innerState.hero, NODE_RESONANT_GUARD)) return
      let dealt = primaryLost
      for (const strike of strikes) dealt += strike.hpLost ?? 0
      guardBarrier(innerState, dealt, resolvedMs)
    },
  }
}

/** Resonant Guard: a barrier of 10% of the damage an Imbued hit dealt, added to any active barrier. */
function guardBarrier(state: CombatState, dealt: number, timeMs: number): void {
  const hero = state.hero
  const amount = dealt * GUARD_FRACTION
  if (amount <= 0) return
  const active = hero.barrier > 0 && hero.barrierExpiresMs > timeMs
  const current = active ? hero.barrier : 0
  const expiresMs = Math.max(active ? hero.barrierExpiresMs : 0, timeMs + GUARD_SECONDS * 1000)
  hero.barrier = current + amount
  hero.barrierExpiresMs = expiresMs
  const event: BarrierEvent = {
    type: 'barrier',
    timeMs,
    actorId: hero.id,
    actorName: hero.name,
    sourceId: hero.id,
    sourceName: hero.name,
    amount: hero.barrier,
    expiresMs,
    replaced: current,
  }
  state.log.push(event)
}

function resonanceFactor(hero: CombatHero): number {
  return hasNode(hero, NODE_KEEN_EDGE) ? KEEN_EDGE_FACTOR : 1
}

function imbueFromSpell(hero: CombatHero, skillId: string): void {
  setState(hero, STATE_IMBUE, chargesPerImbue(hero))
  if (skillId === FROST_BRAND_ID) setState(hero, STATE_IMBUE_ELEMENT, 'frost')
  else if (skillId === FLAME_BRAND_ID) setState(hero, STATE_IMBUE_ELEMENT, 'fire')
  else setState(hero, STATE_IMBUE_ELEMENT, null)
}

function actionResolved(state: CombatState, action: ClassAction, timeMs: number): void {
  const hero = state.hero
  if (action.kind === 'basicAttack') {
    if (hitHpLost(action) > 0) {
      const base = normalizeBasicAttackResource(RESONANCE_PER_WEAPON_HIT, hero.baseActionSeconds)
      grantClassResource(state, timeMs, base * resonanceFactor(hero), 'basicAttack')
    }
    return
  }
  const skill = action.skill
  if (isSpell(skill)) {
    setState(hero, STATE_SURGE, null)
    imbueFromSpell(hero, skill.id)
    return
  }
  if (!isWeaponAction(action) || hitHpLost(action) <= 0) return
  const extra = skill.id === RUNIC_STRIKE_ID ? RUNIC_STRIKE_EXTRA_RESONANCE : 0
  grantClassResource(state, timeMs, (RESONANCE_PER_WEAPON_HIT + extra) * resonanceFactor(hero), skill.id)
}

function outgoingModifiers(state: CombatState, query: OutgoingModifierQuery): number {
  const skill = query.skill
  if (skill === null || !isSpell(skill)) return 1
  return state.hero.classState[STATE_SURGE] === true ? SPELLSURGE_DAMAGE : 1
}

function incomingModifiers(state: CombatState): number {
  const hero = state.hero
  if (!hasNode(hero, NODE_ARCANE_BULWARK) || imbueCharges(hero) <= 0) return 1
  return BULWARK_REDUCTION
}

export const spellbladeClass: ClassModule = {
  encounterStart,
  encounterEnd,
  actionChosen,
  actionResolved,
  followUp,
  outgoingModifiers,
  incomingModifiers,
}

