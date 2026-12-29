import type { EnemyDef, EnemySkillDef } from '../sim/types.ts'

import { enemies } from './enemies.ts'

/**
 * Boss twists (Step 18.4, GAME_DESIGN "Stage 18"). From a set Echo rank on, a late boss is fought as a variant definition built here
 * from existing mechanics only. The variant keeps the boss's name, stats and Echo growth; only what the twist changes differs.
 */
export type TwistId = 'sundering' | 'hastened' | 'vengeful' | 'withering'

export type Twist =
  /** Heavy attacks remove the hero's barrier: all of them, only the one used in every phase, or only the final phase's. */
  | { id: 'sundering'; only?: 'signature' | 'final' }
  /** The final phase's pressure stacks every `intervalMs`. */
  | { id: 'hastened'; intervalMs: number }
  /** A Reprisal on every heavy attack that cannot be interrupted. A skill that already has one keeps its stronger numbers. */
  | { id: 'vengeful'; perMaxHpPercent: number; maxCoefficient: number }
  /** Heavy attacks apply Wither, or a stronger one. */
  | { id: 'withering'; magnitude: number }

export const TWIST_NAMES: { [id in TwistId]: string } = {
  sundering: 'Sundering',
  hastened: 'Hastened',
  vengeful: 'Vengeful',
  withering: 'Withering',
}

/** What the player reads about a twist, with its numbers. */
export function twistEffect(twist: Twist): string {
  switch (twist.id) {
    case 'sundering':
      return twist.only === 'final' ? 'Heavy attacks in the final phase break your barrier.' : 'Heavy attacks break your barrier.'
    case 'hastened':
      return `Final-phase pressure builds every ${twist.intervalMs / 1000} seconds instead of every 3.`
    case 'vengeful':
      return `Stronger Reprisals: heavy attacks that cannot be interrupted gain ${Math.round(twist.perMaxHpPercent * 100)}% power for every 1% of its HP you deal during the wind-up, up to ${Math.round(twist.maxCoefficient * 100)}%.`
    case 'withering':
      return `Heavy attacks apply Wither: healing is cut by ${Math.round(twist.magnitude * 100)}%.`
  }
}

/** A heavy attack: a telegraphed skill that deals damage. */
function isHeavy(skill: EnemySkillDef): boolean {
  return (skill.telegraphMs ?? 0) > 0 && skill.effects.some((effect) => effect.kind === 'damage')
}

function withSkills(def: EnemyDef, change: (skill: EnemySkillDef) => EnemySkillDef): EnemyDef {
  return { ...def, skills: (def.skills ?? []).map((skill) => (isHeavy(skill) ? change(skill) : skill)) }
}

/** A copy of `def` with one twist applied. The definition passed in is not changed. */
export function applyTwist(def: EnemyDef, twist: Twist): EnemyDef {
  switch (twist.id) {
    case 'sundering':
      return withSkills(def, (skill) => {
        const skipped = twist.only === 'signature' ? skill.phases !== undefined : twist.only === 'final' ? skill.phases?.includes(def.phases?.length ?? 0) !== true : false
        return skipped ? skill : { ...skill, breaksBarrier: true }
      })
    case 'hastened':
      return { ...def, phases: def.phases?.map((phase) => (phase.pressureIntervalMs === undefined ? phase : { ...phase, pressureIntervalMs: twist.intervalMs })) }
    case 'vengeful':
      return withSkills(def, (skill) => {
        if (skill.interruptMaxHpFraction !== undefined) return skill
        return {
          ...skill,
          reprisal: {
            perMaxHpPercent: Math.max(skill.reprisal?.perMaxHpPercent ?? 0, twist.perMaxHpPercent),
            maxCoefficient: Math.max(skill.reprisal?.maxCoefficient ?? 0, twist.maxCoefficient),
          },
        }
      })
    case 'withering':
      return withSkills(def, (skill) => {
        const old = skill.effects.find((effect) => effect.kind === 'applyStatus' && effect.statusId === 'wither')
        const magnitude = Math.max(old?.kind === 'applyStatus' ? (old.healingMagnitude ?? 0) : 0, twist.magnitude)
        return {
          ...skill,
          effects: [...skill.effects.filter((effect) => effect !== old), { kind: 'applyStatus', statusId: 'wither', baseChance: 1, healingMagnitude: magnitude }],
        }
      })
  }
}

/** The Echo ranks at which the first and the second twist start. */
export const TWIST_RANKS: readonly [number, number] = [2, 3]

/** Each late boss's twists, in the order they start. Chosen by measurement (GAME_DESIGN "Step 18.4 results"). */
export const BOSS_TWISTS: { [bossId: string]: readonly [Twist, Twist] } = {
  'sundered-sovereign': [{ id: 'sundering', only: 'final' }, { id: 'hastened', intervalMs: 2400 }],
  'pale-regent': [{ id: 'hastened', intervalMs: 2400 }, { id: 'sundering', only: 'final' }],
  'lightless-queen': [{ id: 'withering', magnitude: 0.4 }, { id: 'hastened', intervalMs: 2700 }],
  'last-arbiter': [{ id: 'vengeful', perMaxHpPercent: 1.2, maxCoefficient: 3.5 }, { id: 'withering', magnitude: 0.4 }],
}

/** The twists a boss has when fought at an Echo rank. Empty below the first twist rank, and for every other enemy. */
export function twistsAt(bossId: string, rank: number): Twist[] {
  return (BOSS_TWISTS[bossId] ?? []).filter((_, index) => rank >= TWIST_RANKS[index]!)
}

const variantId = (bossId: string, rank: number): string => `${bossId}~r${rank}`

const variants: { [id: string]: EnemyDef } = {}
const bases: { [id: string]: string } = {}

for (const [bossId] of Object.entries(BOSS_TWISTS)) {
  for (const rank of TWIST_RANKS) {
    const id = variantId(bossId, rank)
    variants[id] = { ...twistsAt(bossId, rank).reduce(applyTwist, enemies[bossId]!), id }
    bases[id] = bossId
  }
}

/** The variant definitions, by their own ids. They are not listed in `enemies`: nothing that walks the bestiary sees them. */
export const enemyVariants: { readonly [id: string]: EnemyDef } = variants

/** The enemy a definition id stands for: the boss of a variant, otherwise the id itself. */
export function baseEnemyId(defId: string): string {
  return bases[defId] ?? defId
}

/** Any definition by id, variants included. */
export function enemyDef(defId: string): EnemyDef | undefined {
  return enemies[defId] ?? variants[defId]
}

/** The definition id to fight a boss with at an Echo rank: its variant from the first twist rank on. */
export function defIdAtRank(defId: string, rank: number): string {
  const bossId = baseEnemyId(defId)
  const top = TWIST_RANKS.filter((entry) => rank >= entry).pop()
  return top === undefined || BOSS_TWISTS[bossId] === undefined ? bossId : variantId(bossId, top)
}
