import type { ClassModule, CombatHero, CombatState, DamageNotice, OutgoingModifierQuery } from '../types.ts'
import { formatMeter, logRace } from './events.ts'
import {
  ANVIL_GRIT,
  ANVIL_POWER,
  GRUDGES_START_GRIT,
  NODE_DWARF_ANVIL_HEART,
  NODE_DWARF_OLD_GRUDGES,
  NODE_DWARF_STONEBLOOD,
  NODE_DWARF_STUBBORN,
  STONEBLOOD_GRIT,
  STONEBLOOD_RESISTANCE,
  STUBBORN_HIT_CAP,
  STUBBORN_PER_PERCENT,
  heroHas,
} from './racialNodes.ts'

export const GRIT_MAX = 100
/** Grit per 1% of maximum HP a direct hit removes. */
export const GRIT_PER_PERCENT = 0.75
/** Most Grit one hit gives. */
export const GRIT_PER_HIT_CAP = 10
/** 0.1% less direct-hit damage taken per Grit, so 10% at 100. */
export const GRIT_REDUCTION_PER_POINT = 0.0008

export function gritOf(hero: CombatHero): number {
  const value = hero.raceState.grit
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return value > GRIT_MAX ? GRIT_MAX : value
}

/** Multiplier on direct-hit damage taken at this Grit. 1 at 0 Grit. */
export function gritIncomingFactor(grit: number): number {
  if (grit <= 0) return 1
  return 1 - GRIT_REDUCTION_PER_POINT * (grit > GRIT_MAX ? GRIT_MAX : grit)
}

/** Stoneblood adds status resistance at 50 or more Grit and removes it below. */
function syncGritNodes(hero: CombatHero): void {
  const stone = heroHas(hero, NODE_DWARF_STONEBLOOD) && gritOf(hero) >= STONEBLOOD_GRIT
  if (stone !== (hero.raceState.stoneblood === true)) {
    const delta = stone ? STONEBLOOD_RESISTANCE : -STONEBLOOD_RESISTANCE
    hero.physicalStatusResistance += delta
    hero.magicalStatusResistance += delta
    hero.raceState.stoneblood = stone
  }
}

function setGrit(state: CombatState, timeMs: number, next: number): void {
  const hero = state.hero
  const before = gritOf(hero)
  const bounded = next < 0 ? 0 : next > GRIT_MAX ? GRIT_MAX : next
  hero.raceState.grit = bounded
  syncGritNodes(hero)
  const amount = bounded - before
  if (amount === 0) return
  logRace(state, timeMs, `Dwarf gains ${formatMeter(amount)} Grit (${formatMeter(bounded)}/${GRIT_MAX}).`)
}

function encounterStart(state: CombatState, timeMs: number): void {
  const hero = state.hero
  hero.raceState.grit = heroHas(hero, NODE_DWARF_OLD_GRUDGES) ? GRUDGES_START_GRIT : 0
  syncGritNodes(hero)
  logRace(state, timeMs, `Dwarf Grit is ${formatMeter(gritOf(hero))}/${GRIT_MAX}.`)
}

/** Only a direct hit that removed HP builds Grit. Ticks, misses and fully absorbed hits do not. */
function damageTaken(state: CombatState, notice: DamageNotice): void {
  if (notice.kind !== 'hit' || !(notice.hpLost > 0)) return
  const hero = state.hero
  if (!(hero.maxHp > 0)) return
  const stubborn = heroHas(hero, NODE_DWARF_STUBBORN)
  const rate = stubborn ? STUBBORN_PER_PERCENT : GRIT_PER_PERCENT
  const cap = stubborn ? STUBBORN_HIT_CAP : GRIT_PER_HIT_CAP
  let gain = (rate * 100 * notice.hpLost) / hero.maxHp
  if (gain > cap) gain = cap
  if (!(gain > 0)) return
  setGrit(state, notice.timeMs, gritOf(hero) + gain)
}

/** Anvil Heart: +12% physical and magical damage at full Grit. Healing and barriers get nothing. */
function outgoingModifiers(state: CombatState, query: OutgoingModifierQuery): number {
  const hero = state.hero
  if (query.school !== 'physical' && query.school !== 'magical') return 1
  if (!heroHas(hero, NODE_DWARF_ANVIL_HEART) || gritOf(hero) < ANVIL_GRIT) return 1
  return ANVIL_POWER
}

function incomingModifiers(state: CombatState): number {
  return gritIncomingFactor(gritOf(state.hero))
}

export const dwarfRace: ClassModule = {
  encounterStart,
  damageTaken,
  outgoingModifiers,
  incomingModifiers,
}
