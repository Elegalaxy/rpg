import { setupForScenario, gameDefs } from '../content/scenarios.ts'
import { classWebs } from '../content/webs/index.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { deriveSeed } from '../sim/rng.ts'
import type { CombatSetup, PriorityRow } from '../sim/types.ts'

import { HARNESS_LIMIT_MS, MAX_BATCH_RUNS } from './batch.ts'
import { matrixCell } from './shard.ts'

/**
 * The order each class's reference build spends skill points, by node name. A first life reaches
 * level 20 with six points (one every third level), and three Skill Point Seeds make it nine. The Cinder Scar tiers (Step 13.6) take up to eleven; the two extra nodes per class are appended, so every earlier prefix is unchanged. A build
 * with N points is the first N names, so every prefix is a legal build (each node follows its own
 * cluster's earlier nodes). No keystone is taken. The nodes follow the reference loadouts: they
 * improve the four skills that loadout already uses, plus the class resource and survival.
 */
export const BUILD_ORDER: { readonly [classId in HeroClass]: readonly string[] } = {
  warrior: ['Driving Blow', 'Rising Heat', 'Sundering Blow', 'Weapon Discipline', 'Shield Brace', 'Second Wind', 'Cleave', 'Defiance', 'Bloodletting', 'Shield Impact', 'Reckless Strike', 'Heavy Follow-Through'],
  assassin: ['Shadow Cut', 'Smoke Step', 'Elusive Footwork', 'Venom Edge', 'Potent Toxins', 'Mark for Death', 'Exploit Weakness', 'Execute', 'Relentless', 'Ambush', 'Fan of Knives', 'Toxic Opportunity'],
  ranger: ['Aimed Shot', 'Steady Hands', 'Piercing Arrow', 'Patient Shot', 'Snare Trap', 'Reinforced Snare', "Hunter's Mark", 'Trail Sense', 'Flame Arrow', 'Efficient Quiver', 'Volley', 'Press the Trail'],
  mage: ['Fireball', 'Frost Lance', 'Arcane Bolt', 'Mana Ward', 'Arcane Recovery', 'Efficient Channeling', 'Chain Lightning', 'Elemental Affinity', 'Spell Memory', 'Quick Study', 'Defensive Preparation', 'Rehearsed Casting'],
  cleric: ['Smite', 'Vowkeeper', 'Mend', 'Penance', 'Ward', 'Steadfast Spirit', 'Judgment', 'Righteous Force', 'Consecration', 'Safeguard', 'Reciprocal Purpose', 'Final Mercy'],
  spellblade: ['Runic Strike', 'Arcane Edge', 'Spell Parry', 'Keen Edge', 'Warding Rune', 'Frost Brand', 'Sundering Rune', 'Follow-Through', 'Flame Brand', 'Spell Echo', 'Blade Ward', 'Resonant Guard'],
}

/** The node ids of the first `points` nodes of a class's reference build. */
export function builtNodeIds(classId: HeroClass, points: number): string[] {
  const web = classWebs[classId]
  return BUILD_ORDER[classId].slice(0, points).map((name) => {
    const node = web.nodes.find((entry) => entry.name === name)
    if (node === undefined) throw new Error(`${classId} reference build names an unknown node ${name}`)
    return node.id
  })
}

/**
 * A rule a built hero adds once a node unlocks its skill. The reference loadouts only use the four
 * starting skills, so a hero who has taken the node would also equip and use the new skill. `place`
 * puts the row before the reference rows ('first') or after them ('last', a filler that fires only
 * when no reference row is eligible). Smoke Step is a last filler row: active skills never roll to
 * hit, so its evasion cannot dodge a telegraphed hit, and a telegraph condition did nothing useful.
 */
type UnlockedRow = { readonly row: PriorityRow; readonly place: 'first' | 'last' }
const UNLOCKED_ROWS: { readonly [classId in HeroClass]?: { readonly [skillId: string]: UnlockedRow } } = {
  assassin: { 'smoke-step': { row: { skillId: 'smoke-step' }, place: 'last' } },
  spellblade: {
    'frost-brand': {
      row: {
        skillId: 'frost-brand',
        conditions: [
          { kind: 'classResource', operator: 'atLeast', value: 25 },
          { kind: 'imbue', operator: 'equal', value: 0 },
        ],
        targetPriority: 'lowestArmor',
      },
      place: 'first',
    },
    'sundering-rune': {
      row: {
        skillId: 'sundering-rune',
        conditions: [{ kind: 'status', who: 'target', statusId: 'expose', measure: 'presence', operator: 'absent' }],
        targetPriority: 'lowestArmor',
      },
      place: 'first',
    },
  },
}

/** A reference scenario with the class's build of `points` nodes allocated. Zero points is the floor build. */
export function builtSetup(scenarioId: string, classId: HeroClass, points: number): CombatSetup {
  const setup = setupForScenario(scenarioId)
  const web = classWebs[classId]
  const first: PriorityRow[] = []
  const last: PriorityRow[] = []
  const skills: string[] = []
  for (const id of builtNodeIds(classId, points)) {
    const skillId = web.nodes.find((node) => node.id === id)?.unlocksSkillId ?? null
    const unlocked = skillId === null ? undefined : UNLOCKED_ROWS[classId]?.[skillId]
    if (skillId === null || unlocked === undefined || (setup.hero.equippedSkillIds ?? []).includes(skillId)) continue
    ;(unlocked.place === 'first' ? first : last).push(unlocked.row)
    skills.push(skillId)
  }
  return {
    ...setup,
    hero: {
      ...setup.hero,
      allocatedNodeIds: builtNodeIds(classId, points),
      equippedSkillIds: [...(setup.hero.equippedSkillIds ?? []), ...skills],
      priorityRows: [...first, ...(setup.hero.priorityRows ?? []), ...last],
    },
  }
}

export const BUILT_ENEMIES = ['deserter', 'rootmaw', 'echo-knight', 'warden'] as const
export const BUILT_POINTS = [0, 6, 9] as const

export type BuiltRow = {
  classId: HeroClass
  points: number
  enemy: string
  winRate: number
  /** The first enemy's HP left, as a fraction, averaged over every run. */
  enemyLeft: number
  /** Median fight time of the wins, or null with no win. */
  medianMs: number | null
}

/** Floor, six-point, and nine-point builds of every class against a regular enemy, both elites, and the Warden. */
export function runBuiltMatrix(seed: number, runs: number): BuiltRow[] {
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_BATCH_RUNS) throw new Error(`runs must be an integer from 1 to ${MAX_BATCH_RUNS}, received ${runs}`)
  const defs = gameDefs()
  const rows: BuiltRow[] = []
  for (const classId of HERO_CLASSES) {
    for (const points of BUILT_POINTS) {
      for (const enemy of BUILT_ENEMIES) {
        rows.push(matrixCell(() => {
          const setup = builtSetup(`ref-${classId}-${enemy}`, classId, points)
          let wins = 0
          let left = 0
          const times: number[] = []
          for (let index = 0; index < runs; index += 1) {
            const state = runCombat(createCombat(setup, defs, deriveSeed(seed, index)), defs, HARNESS_LIMIT_MS)
            if (state.outcome === 'victory') {
              wins += 1
              times.push(state.timeMs)
            }
            const first = state.enemies[0]
            left += first === undefined ? 0 : first.hp / first.maxHp
          }
          times.sort((a, b) => a - b)
          return {
            classId,
            points,
            enemy,
            winRate: wins / runs,
            enemyLeft: left / runs,
            medianMs: times.length === 0 ? null : (times[Math.floor(times.length / 2)] ?? null),
          }
        }))
      }
    }
  }
  return rows
}

/** One line per class and build, with a cell per enemy: wins, then the first enemy's HP left. */
export function formatBuiltTable(rows: readonly BuiltRow[]): string {
  const lines: string[] = []
  for (const classId of HERO_CLASSES) {
    for (const points of BUILT_POINTS) {
      const cells = BUILT_ENEMIES.map((enemy) => {
        const row = rows.find((entry) => entry.classId === classId && entry.points === points && entry.enemy === enemy)
        if (row === undefined) return `${enemy} n/a`
        const time = row.medianMs === null ? '-' : `${(row.medianMs / 1000).toFixed(0)}s`
        return `${enemy} ${Math.round(row.winRate * 100)}% (left ${Math.round(row.enemyLeft * 100)}%, ${time})`
      })
      lines.push(`${classId} ${points} nodes: ${cells.join(' | ')}`)
    }
  }
  return `${lines.join('\n')}\n`
}
