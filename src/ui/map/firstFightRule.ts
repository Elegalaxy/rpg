import { skills } from '../../content/skills.ts'
import { COMPARE_LABELS, describeCondition } from '../../persist/loadout.ts'
import type { SavedHero } from '../../persist/save.ts'
import type { HeroClass } from '../../sim/constants.ts'
import { DEFAULT_STACK_ID, type AutomationCondition, type CombatState, type PriorityEvent, type PriorityRow } from '../../sim/types.ts'

export type FirstFightRule = {
  heroId: string
  stackId: string
  rowIndex: number
  skillName: string
  reason: string
  rowKey: string
  triggerKey: string
  unique: boolean
}

function conditionKey(conditions: readonly AutomationCondition[] = []): string {
  // The sim parser can change property order, even when the saved condition is identical.
  return JSON.stringify(conditions.map((condition) => Object.entries(condition).sort(([a], [b]) => a.localeCompare(b))))
}

function ruleKey(row: PriorityRow): string {
  return JSON.stringify([row.skillId, row.targetPriority ?? null, conditionKey(row.conditions)])
}

function conditionText(condition: AutomationCondition, classId: HeroClass): string {
  const operator = COMPARE_LABELS[condition.operator] ?? condition.operator
  if (condition.kind === 'status' && condition.measure === 'remaining' && condition.value !== undefined) {
    const remaining = condition.statusId === 'bleed' ? `${condition.value} actions` : `${condition.value / 1000} s`
    return `${condition.who === 'hero' ? 'Hero' : 'Target'} ${condition.statusId} remaining ${operator} ${remaining}`
  }
  if (condition.kind === 'barrier' && condition.value !== undefined) return `Hero barrier ${operator} ${condition.value}`
  if (condition.kind === 'telegraph') {
    const label = condition.tag === undefined ? 'Enemy telegraph' : `Enemy telegraph (${condition.tag})`
    return condition.value === undefined ? `${label} ${operator}` : `${label} time left ${operator} ${condition.value / 1000} s`
  }
  return describeCondition(condition, classId)
}

/** Find a logged use whose configuration can still be recovered from the finished fight. */
export function explainFirstFightRule(combat: CombatState): FirstFightRule | null {
  if (combat.log[0]?.type !== 'encounterStart') return null
  let stackId = DEFAULT_STACK_ID
  let use: { event: PriorityEvent; stackId: string } | null = null
  for (const event of combat.log) {
    if (!('actorId' in event) || event.actorId !== combat.hero.id) continue
    if (event.type === 'stackChanged') stackId = event.toId
    // A rulesChanged line doesn't retain the old rows. Don't explain a use against newer rules.
    else if (event.type === 'rulesChanged' && event.applied) use = null
    else if (use === null && event.type === 'priority' && event.decision === 'use' && event.skillId !== null && skills[event.skillId]?.supply !== true) {
      use = { event, stackId }
    }
  }
  if (use === null || use.event.rowIndex === null || use.event.skillName === null) return null

  const stack = combat.hero.ruleStacks?.find((entry) => entry.id === use.stackId)
  const rows = use.stackId === DEFAULT_STACK_ID ? combat.hero.priorityRows : stack?.rows
  const row = rows?.[use.event.rowIndex]
  if (rows === undefined || row === undefined || row.skillId !== use.event.skillId) return null
  const rowKey = ruleKey(row)
  const conditions = row.conditions ?? []
  return {
    heroId: combat.hero.id,
    stackId: use.stackId,
    rowIndex: use.event.rowIndex,
    skillName: use.event.skillName,
    reason: conditions.length === 0
      ? 'It was the first rule whose skill could be used.'
      : `It was the first eligible rule. Its conditions passed: ${conditions.map((condition) => conditionText(condition, combat.hero.classId)).join(' and ')}.`,
    rowKey,
    triggerKey: conditionKey(stack?.when),
    unique: rows.filter((entry) => ruleKey(entry) === rowKey).length === 1,
  }
}

/** The current editor index, which can differ from the fight's index after edits or waiting rules. */
export function findFirstFightRule(hero: SavedHero | null, used: FirstFightRule): number | null {
  if (hero?.id !== used.heroId || !used.unique) return null
  const stack = hero.ruleStacks.find((entry) => entry.id === used.stackId)
  if (conditionKey(stack?.when) !== used.triggerKey) return null
  const rows = used.stackId === DEFAULT_STACK_ID ? hero.priorityRows : stack?.rows
  const matches = rows?.flatMap((row, index) => ruleKey(row) === used.rowKey ? [index] : [])
  return matches?.length === 1 ? matches[0]! : null
}
