import { referenceLoadoutFor } from '../content/scenarios.ts'
import { skills } from '../content/skills.ts'
import { RULE_SUPPLY_IDS, startingRules } from '../content/supplies.ts'
import { statuses } from '../content/statuses.ts'
import { enemies } from '../content/enemies.ts'
import { MAX_PRIORITY_ROWS, MAX_RULE_STACKS, MAX_STACK_NAME_LENGTH, parsePriorityRules, parseRuleStacks, STATUS_IDS } from '../sim/automation.ts'
import { CONVERGENCE_SKILL_IDS, NODE_ELEMENTAL_CONVERGENCE } from '../sim/classes/mageAdjust.ts'
import { NODE_LIVING_SANCTUARY, NODE_SACRED_BALANCE, RELEASE_IDS } from '../sim/classes/clericAdjust.ts'
import type { HeroClass } from '../sim/constants.ts'
import { setLoadout } from '../sim/progression.ts'
import {
  TARGET_PRIORITIES,
  type AutomationCondition,
  type GameDefs,
  type PriorityRow,
  type RuleStack,
  type TargetPriority,
} from '../sim/types.ts'

import type { RosterResult } from './roster.ts'
import { loadoutSlots } from './skillSlots.ts'
import type { SaveData, SavedHero } from './save.ts'

export { MAX_PRIORITY_ROWS, MAX_RULE_STACKS, MAX_STACK_NAME_LENGTH }

export type ConditionType =
  | 'heroHp'
  | 'targetHp'
  | 'resource'
  | 'grace'
  | 'wrath'
  | 'imbue'
  | 'enemyCount'
  | 'barrier'
  | 'targetStatus'
  | 'targetStacks'
  | 'heroStatus'
  | 'heroStacks'
  | 'telegraph'
  | 'telegraphWithin'
  | 'mark'
  | 'targetAssault'
  | 'targetGuard'
  | 'interruptible'
  | 'specialAmmo'
  | 'heroHpPoints'
  | 'targetHpPoints'
  | 'heroMissingHp'
  | 'targetMissingHp'
  | 'skillReady'
  | 'fightTime'
  | 'rank'
  | 'bossPhase'

export type ConditionKind = {
  type: ConditionType
  label: string
  /** Operators the dropdown offers for this condition. Presence kinds take no number. */
  operators: readonly string[]
  /** Whether the condition reads a number. */
  numeric: boolean
  /** Classes that can use it. Omitted means every class. */
  classes?: readonly HeroClass[]
}

const COMPARE = ['atMost', 'atLeast', 'equal', 'notEqual'] as const
const PRESENCE = ['present', 'absent'] as const

export const COMPARE_LABELS: { [operator: string]: string } = {
  atMost: 'is at most',
  atLeast: 'is at least',
  equal: 'is exactly',
  notEqual: 'is not',
  present: 'is present',
  absent: 'is absent',
}

export const CONDITION_KINDS: readonly ConditionKind[] = [
  { type: 'heroHp', label: 'Hero HP %', operators: COMPARE, numeric: true },
  { type: 'targetHp', label: 'Target HP %', operators: COMPARE, numeric: true },
  { type: 'resource', label: 'Class resource', operators: COMPARE, numeric: true },
  { type: 'grace', label: 'Grace (Sacred Balance)', operators: COMPARE, numeric: true, classes: ['cleric'] },
  { type: 'wrath', label: 'Wrath (Sacred Balance)', operators: COMPARE, numeric: true, classes: ['cleric'] },
  { type: 'imbue', label: 'Imbue charges', operators: COMPARE, numeric: true, classes: ['spellblade'] },
  { type: 'enemyCount', label: 'Enemies alive', operators: COMPARE, numeric: true },
  { type: 'barrier', label: 'Hero barrier', operators: PRESENCE, numeric: false },
  { type: 'targetStatus', label: 'Target status', operators: PRESENCE, numeric: false },
  { type: 'targetStacks', label: 'Target status stacks', operators: COMPARE, numeric: true },
  { type: 'heroStatus', label: 'Hero status', operators: PRESENCE, numeric: false },
  { type: 'heroStacks', label: 'Hero status stacks', operators: COMPARE, numeric: true },
  { type: 'telegraph', label: 'Enemy telegraph', operators: PRESENCE, numeric: false },
  { type: 'telegraphWithin', label: 'Telegraph resolves within (seconds)', operators: ['atMost'], numeric: true },
  { type: 'mark', label: 'Target is marked', operators: PRESENCE, numeric: false, classes: ['assassin'] },
  { type: 'targetAssault', label: 'Target is in Assault stance', operators: PRESENCE, numeric: false },
  { type: 'targetGuard', label: 'Target is in Guard stance', operators: PRESENCE, numeric: false },
  { type: 'interruptible', label: 'Telegraph can be interrupted', operators: PRESENCE, numeric: false },
  { type: 'specialAmmo', label: 'Special arrows', operators: COMPARE, numeric: true, classes: ['ranger'] },
  { type: 'heroHpPoints', label: 'Hero HP (points)', operators: COMPARE, numeric: true },
  { type: 'targetHpPoints', label: 'Target HP (points)', operators: COMPARE, numeric: true },
  { type: 'heroMissingHp', label: 'Hero missing HP (points)', operators: COMPARE, numeric: true },
  { type: 'targetMissingHp', label: 'Target missing HP (points)', operators: COMPARE, numeric: true },
  { type: 'skillReady', label: 'Skill is ready', operators: PRESENCE, numeric: false },
  { type: 'fightTime', label: 'Fight time (seconds)', operators: COMPARE, numeric: true },
  { type: 'rank', label: 'Target echo rank', operators: COMPARE, numeric: true },
  { type: 'bossPhase', label: 'Target boss phase', operators: COMPARE, numeric: true },
]

/** Operator text for one condition type. A skill-ready check reads "is ready", not "is present". */
export function operatorLabel(type: ConditionType, operator: string): string {
  if (type === 'skillReady') return operator === 'present' ? 'is ready' : 'is not ready'
  return COMPARE_LABELS[operator] ?? operator
}

export const RESOURCE_NAMES: { [classId in HeroClass]: string } = {
  warrior: 'Fury',
  assassin: 'Advantage',
  ranger: 'Readiness',
  mage: 'Mana',
  cleric: 'Faith',
  spellblade: 'Resonance',
}

export const TARGET_LABELS: { [priority in TargetPriority]: string } = {
  current: 'Current target',
  lowestHpPercent: 'Lowest HP %',
  highestHpPercent: 'Highest HP %',
  lowestArmor: 'Lowest Armor',
  lowestResistance: 'Lowest Resistance',
  marked: 'Marked target',
  actingSoonest: 'Acting soonest',
  random: 'Random',
}

/** What the player fills in for one condition. Text fields keep what was typed. */
export type ConditionDraft = {
  type: ConditionType
  operator: string
  value: string
  statusId: string
  /** The skill a "skill is ready" condition checks. */
  skillId?: string
}

export type RowDraft = {
  skillId: string
  /** Saved conditions the editor has no control for. They are kept as they are. */
  kept?: AutomationCondition[]
  conditions: ConditionDraft[]
  /** Empty keeps the global target priority. */
  targetPriority: '' | TargetPriority
}

export const STATUS_CHOICES: readonly string[] = STATUS_IDS.filter((id) => statuses[id] !== undefined)

export function newCondition(type: ConditionType): ConditionDraft {
  const kind = CONDITION_KINDS.find((entry) => entry.type === type)
  if (kind === undefined) throw new Error(`unknown condition type ${type}`)
  return { type, operator: kind.operators[0] ?? 'atMost', value: '', statusId: STATUS_CHOICES[0] ?? 'burn' }
}

/** Kinds this hero's class can use. */
export function kindsFor(classId: HeroClass): readonly ConditionKind[] {
  return CONDITION_KINDS.filter((kind) => {
    if (kind.classes !== undefined && !kind.classes.includes(classId)) return false
    if ((kind.type === 'grace' || kind.type === 'wrath') && classId !== 'cleric') return false
    return true
  })
}

function readNumber(text: string, label: string): number | string {
  const trimmed = text.trim()
  if (trimmed.length === 0) return `${label} needs a number.`
  const value = Number(trimmed)
  if (!Number.isFinite(value)) return `${label} must be a number.`
  return value
}

/** One draft to one condition, or the message to show. The sim parser still checks the result. */
export function buildCondition(draft: ConditionDraft): AutomationCondition | string {
  const kind = CONDITION_KINDS.find((entry) => entry.type === draft.type)
  if (kind === undefined) return 'Pick a condition.'
  if (!kind.operators.includes(draft.operator)) return `${kind.label}: pick how to compare.`
  const operator = draft.operator
  if (kind.numeric) {
    const amount = readNumber(draft.value, kind.label)
    if (typeof amount === 'string') return amount
    if ((draft.type === 'heroHp' || draft.type === 'targetHp') && (amount < 0 || amount > 100)) {
      return `${kind.label} must be from 0 to 100.`
    }
    if (amount < 0) return `${kind.label} cannot be negative.`
    const compare = operator as 'atMost' | 'atLeast' | 'equal' | 'notEqual'
    switch (draft.type) {
      case 'heroHp':
        return { kind: 'hpPercent', who: 'hero', operator: compare, value: amount }
      case 'targetHp':
        return { kind: 'hpPercent', who: 'target', operator: compare, value: amount }
      case 'resource':
        return { kind: 'classResource', operator: compare, value: amount }
      case 'grace':
        return { kind: 'balance', meter: 'grace', operator: compare, value: amount }
      case 'wrath':
        return { kind: 'balance', meter: 'wrath', operator: compare, value: amount }
      case 'imbue':
        return { kind: 'imbue', operator: compare, value: amount }
      case 'enemyCount':
        return { kind: 'enemyCount', operator: compare, value: amount }
      case 'telegraphWithin':
        return { kind: 'telegraph', operator: 'atMost', value: Math.round(amount * 1000) }
      case 'heroHpPoints':
        return { kind: 'hpPoints', who: 'hero', measure: 'current', operator: compare, value: amount }
      case 'targetHpPoints':
        return { kind: 'hpPoints', who: 'target', measure: 'current', operator: compare, value: amount }
      case 'heroMissingHp':
        return { kind: 'hpPoints', who: 'hero', measure: 'missing', operator: compare, value: amount }
      case 'targetMissingHp':
        return { kind: 'hpPoints', who: 'target', measure: 'missing', operator: compare, value: amount }
      case 'fightTime':
        return { kind: 'fightTime', operator: compare, value: Math.round(amount * 1000) }
      case 'rank':
        return { kind: 'rank', operator: compare, value: amount }
      case 'bossPhase':
        return { kind: 'bossPhase', operator: compare, value: amount }
      case 'targetStacks':
        return { kind: 'status', who: 'target', statusId: draft.statusId, measure: 'stacks', operator: compare, value: amount }
      case 'heroStacks':
        return { kind: 'status', who: 'hero', statusId: draft.statusId, measure: 'stacks', operator: compare, value: amount }
      default:
        return { kind: 'specialAmmo', operator: compare, value: amount }
    }
  }
  const presence = operator as 'present' | 'absent'
  switch (draft.type) {
    case 'skillReady':
      if (draft.skillId === undefined || draft.skillId.length === 0) return `${kind.label}: pick a skill.`
      return { kind: 'skillReady', skillId: draft.skillId, operator: presence }
    case 'barrier':
      return { kind: 'barrier', operator: presence }
    case 'telegraph':
      return { kind: 'telegraph', operator: presence }
    case 'mark':
      return { kind: 'mark', operator: presence }
    case 'targetAssault':
      return { kind: 'stance', stance: 'assault', operator: presence }
    case 'targetGuard':
      return { kind: 'stance', stance: 'guard', operator: presence }
    case 'interruptible':
      return { kind: 'interruptible', operator: presence }
    default:
      return {
        kind: 'status',
        who: draft.type === 'heroStatus' ? 'hero' : 'target',
        statusId: draft.statusId,
        measure: 'presence',
        operator: presence,
      }
  }
}

/** Text for a saved condition, for showing rules back to the player. */
export function describeCondition(condition: AutomationCondition, classId: HeroClass): string {
  const op = (operator: string) => COMPARE_LABELS[operator] ?? operator
  switch (condition.kind) {
    case 'hpPercent':
      return `${condition.who === 'hero' ? 'Hero' : 'Target'} HP % ${op(condition.operator)} ${condition.value}`
    case 'classResource':
      return `${RESOURCE_NAMES[classId]} ${op(condition.operator)} ${condition.value}`
    case 'balance':
      return `${condition.meter === 'grace' ? 'Grace' : 'Wrath'} ${op(condition.operator)} ${condition.value}`
    case 'imbue':
      return `Imbue charges ${op(condition.operator)} ${condition.value}`
    case 'enemyCount':
      return `Enemies alive ${op(condition.operator)} ${condition.value}`
    case 'specialAmmo':
      return `Special arrows ${op(condition.operator)} ${condition.value}`
    case 'barrier':
      return `Hero barrier ${op(condition.operator)}`
    case 'mark':
      return `Target mark ${op(condition.operator)}`
    case 'stance':
      return `Target ${condition.stance === 'assault' ? 'Assault' : 'Guard'} stance ${op(condition.operator)}`
    case 'interruptible':
      return `Telegraph can be interrupted ${op(condition.operator)}`
    case 'telegraph':
      return condition.value === undefined
        ? `Enemy telegraph ${op(condition.operator)}`
        : `Enemy telegraph resolves within ${condition.value / 1000} s`
    case 'status':
      return condition.measure === 'stacks'
        ? `${condition.who === 'hero' ? 'Hero' : 'Target'} ${condition.statusId} stacks ${op(condition.operator)} ${condition.value}`
        : `${condition.who === 'hero' ? 'Hero' : 'Target'} ${condition.statusId} ${op(condition.operator)}`
    case 'hpPoints':
      return `${condition.who === 'hero' ? 'Hero' : 'Target'} ${condition.measure === 'missing' ? 'missing HP' : 'HP'} ${op(condition.operator)} ${condition.value}`
    case 'skillReady':
      return `${skillName(condition.skillId)} ${condition.operator === 'present' ? 'is ready' : 'is not ready'}`
    case 'fightTime':
      return `Fight time ${op(condition.operator)} ${condition.value / 1000} s`
    case 'rank':
      return `Target echo rank ${op(condition.operator)} ${condition.value}`
    case 'bossPhase':
      return `Target boss phase ${op(condition.operator)} ${condition.value}`
    case 'enemyType':
      return `Enemy type ${condition.operator === 'equal' ? 'is' : 'is not'} ${condition.value}`
  }
}

/** One plain sentence for a rule, for showing under its row. Conditions with a problem are left out. */
export function summarizeRule(draft: RowDraft, classId: HeroClass): string {
  if (draft.skillId.length === 0) return 'Pick a skill for this rule.'
  const parts: string[] = []
  for (const conditionDraft of draft.conditions) {
    const built = buildCondition(conditionDraft)
    if (typeof built !== 'string') parts.push(describeCondition(built, classId))
  }
  for (const extra of draft.kept ?? []) parts.push(describeCondition(extra, classId))
  const target = draft.targetPriority === '' ? '' : ` on ${TARGET_LABELS[draft.targetPriority].toLowerCase()}`
  const when = parts.length === 0 ? ' every time it can' : ` when ${parts.join(' and ')}`
  return `Use ${skillName(draft.skillId)}${target}${when}.`
}

function editable(condition: AutomationCondition): boolean {
  if (condition.kind === 'status') return condition.measure !== 'remaining'
  if (condition.kind === 'telegraph') return condition.value === undefined || condition.operator === 'atMost'
  return condition.kind !== 'enemyType'
}

/** Turn saved rows back into drafts, so the editor can show and change them. Unknown shapes are dropped. */
export function draftsFromRows(rows: readonly PriorityRow[]): RowDraft[] {
  return rows.map((row) => ({
    skillId: row.skillId,
    kept: (row.conditions ?? []).filter((condition) => !editable(condition)),
    targetPriority: row.targetPriority ?? '',
    conditions: (row.conditions ?? []).flatMap((condition): ConditionDraft[] => {
      const base = (type: ConditionType, operator: string, value = ''): ConditionDraft => ({
        ...newCondition(type),
        operator,
        value,
      })
      switch (condition.kind) {
        case 'hpPercent':
          return [base(condition.who === 'hero' ? 'heroHp' : 'targetHp', condition.operator, String(condition.value))]
        case 'classResource':
          return [base('resource', condition.operator, String(condition.value))]
        case 'balance':
          return [base(condition.meter, condition.operator, String(condition.value))]
        case 'imbue':
          return [base('imbue', condition.operator, String(condition.value))]
        case 'enemyCount':
          return [base('enemyCount', condition.operator, String(condition.value))]
        case 'specialAmmo':
          return [base('specialAmmo', condition.operator, String(condition.value))]
        case 'barrier':
          return [base('barrier', condition.operator)]
        case 'telegraph':
          return condition.value === undefined
            ? [base('telegraph', condition.operator)]
            : condition.operator === 'atMost'
              ? [base('telegraphWithin', 'atMost', String(condition.value / 1000))]
              : []
        case 'mark':
          return [base('mark', condition.operator)]
        case 'stance':
          return [base(condition.stance === 'assault' ? 'targetAssault' : 'targetGuard', condition.operator)]
        case 'interruptible':
          return [base('interruptible', condition.operator)]
        case 'hpPoints': {
          const type: ConditionType =
            condition.who === 'hero'
              ? condition.measure === 'missing' ? 'heroMissingHp' : 'heroHpPoints'
              : condition.measure === 'missing' ? 'targetMissingHp' : 'targetHpPoints'
          return [base(type, condition.operator, String(condition.value))]
        }
        case 'skillReady':
          return [{ ...base('skillReady', condition.operator), skillId: condition.skillId }]
        case 'fightTime':
          return [base('fightTime', condition.operator, String(condition.value / 1000))]
        case 'rank':
          return [base('rank', condition.operator, String(condition.value))]
        case 'bossPhase':
          return [base('bossPhase', condition.operator, String(condition.value))]
        case 'status':
          if (condition.measure === 'presence') {
            return [{ ...base(condition.who === 'hero' ? 'heroStatus' : 'targetStatus', condition.operator), statusId: condition.statusId }]
          }
          return condition.measure === 'stacks'
            ? [{ ...base(condition.who === 'hero' ? 'heroStacks' : 'targetStacks', condition.operator, String(condition.value)), statusId: condition.statusId }]
            : []
        default:
          return []
      }
    }),
  }))
}

/**
 * The rules a brand-new hero of this class starts with (supply rules, then the class rules), kept to the skills this
 * hero can use now, so a reset never writes a rule that the rule check would refuse.
 */
export function startingRuleDrafts(hero: SavedHero): RowDraft[] {
  const allowed = ruleSkillIds(hero)
  return draftsFromRows(startingRules(referenceLoadoutFor(hero.classId).priorityRows)).filter((row) => allowed.includes(row.skillId))
}

/** Skills a rule row may name for this hero: the equipped skills, the temporary slot skills, and the supplies a rule uses. */
export function ruleSkillIds(hero: SavedHero): string[] {
  const ids = [...hero.progress.loadout, ...RULE_SUPPLY_IDS]
  const nodes = hero.progress.allocatedNodeIds
  if (hero.classId === 'mage' && nodes.includes(NODE_ELEMENTAL_CONVERGENCE)) ids.push(...CONVERGENCE_SKILL_IDS)
  if (hero.classId === 'cleric' && nodes.includes(NODE_LIVING_SANCTUARY)) ids.push(...RELEASE_IDS)
  return ids
}

/**
 * Skills named by rules kept from an earlier life that this hero cannot use yet (Step 13.37). Derived from the saved list,
 * so an id that has become usable drops out without anyone clearing it.
 */
export function waitingSkillIds(hero: SavedHero): string[] {
  const available = ruleSkillIds(hero)
  return (hero.waitingSkillIds ?? []).filter((id) => !available.includes(id))
}

/** Every skill id that "skill is ready" conditions in a list name. */
export function conditionSkillIds(conditions: readonly AutomationCondition[] | undefined): string[] {
  const ids: string[] = []
  for (const condition of conditions ?? []) if (condition.kind === 'skillReady') ids.push(condition.skillId)
  return ids
}

/** Whether a row names a waiting skill, as its skill or in a "skill is ready" condition. */
export function rowWaits(row: PriorityRow, waiting: readonly string[]): boolean {
  if (waiting.length === 0) return false
  return waiting.includes(row.skillId) || conditionSkillIds(row.conditions).some((id) => waiting.includes(id))
}

/** The skill a waiting row is waiting for: its own skill first, else the first condition skill. Null when it is not waiting. */
export function rowWaitingFor(row: PriorityRow, waiting: readonly string[]): string | null {
  if (waiting.includes(row.skillId)) return row.skillId
  return conditionSkillIds(row.conditions).find((id) => waiting.includes(id)) ?? null
}

export function hasSacredBalance(hero: SavedHero): boolean {
  return hero.classId === 'cleric' && hero.progress.allocatedNodeIds.includes(NODE_SACRED_BALANCE)
}

export type RulesResult = { ok: true; rows: PriorityRow[] } | { ok: false; errors: string[] }

function rulesDefs(): GameDefs {
  return { enemies, skills, statuses }
}

/**
 * Check a whole rule set. Every message names its row. The sim's own parser has the last word, so
 * a set that passes here is one `setPriorityRules` accepts.
 */
export function validateRules(hero: SavedHero, drafts: readonly RowDraft[]): RulesResult {
  const errors: string[] = []
  const available = [...ruleSkillIds(hero), ...waitingSkillIds(hero)]
  if (drafts.length > MAX_PRIORITY_ROWS) {
    errors.push(`A hero can have at most ${MAX_PRIORITY_ROWS} rules, and there are ${drafts.length}.`)
  }
  const rows: PriorityRow[] = []
  drafts.forEach((draft, index) => {
    const label = `Rule ${index + 1}`
    if (draft.skillId.length === 0) {
      errors.push(`${label}: pick a skill.`)
      return
    }
    if (!available.includes(draft.skillId)) {
      errors.push(`${label}: ${skills[draft.skillId]?.name ?? draft.skillId} is not in the equipped skills.`)
      return
    }
    const conditions: AutomationCondition[] = []
    draft.conditions.forEach((conditionDraft, conditionIndex) => {
      const built = buildCondition(conditionDraft)
      if (typeof built === 'string') errors.push(`${label}, condition ${conditionIndex + 1}: ${built}`)
      else if (built.kind === 'skillReady' && !available.includes(built.skillId)) {
        errors.push(`${label}, condition ${conditionIndex + 1}: ${skillName(built.skillId)} is not in the equipped skills.`)
      } else conditions.push(built)
    })
    if (draft.targetPriority !== '' && !(TARGET_PRIORITIES as readonly string[]).includes(draft.targetPriority)) {
      errors.push(`${label}: unknown target priority.`)
    }
    for (const extra of draft.kept ?? []) conditions.push(extra)
    const row: PriorityRow = { skillId: draft.skillId }
    if (conditions.length > 0) row.conditions = conditions
    if (draft.targetPriority !== '') row.targetPriority = draft.targetPriority
    rows.push(row)
  })
  if (errors.length > 0) return { ok: false, errors }
  const parsed = parsePriorityRules({ rows }, rulesDefs())
  if (!parsed.ok) return { ok: false, errors: [parsed.reason] }
  return { ok: true, rows: parsed.rows }
}

/** Save a rule set for a hero. Invalid sets are refused and nothing changes. */
export function saveRules(save: SaveData, heroId: string, drafts: readonly RowDraft[]): RosterResult {
  const hero = save.heroes.find((entry) => entry.id === heroId)
  if (hero === undefined) return { ok: false, reason: 'That hero is not on the roster.' }
  const checked = validateRules(hero, drafts)
  if (!checked.ok) return { ok: false, reason: checked.errors.join(' ') }
  return {
    ok: true,
    save: { ...save, heroes: save.heroes.map((entry) => (entry.id === heroId ? { ...entry, priorityRows: checked.rows } : entry)) },
  }
}

/** What the player edits for one extra stack: a name, a trigger and its own rule rows. */
export type StackDraft = {
  id: string
  name: string
  /** The trigger. Empty means the stack is picked by hand only. */
  when: ConditionDraft[]
  /** Saved trigger conditions the editor has no control for. They are kept as they are. */
  keptWhen?: AutomationCondition[]
  /** No basic attack while the switch conditions pass or the stack is picked by hand. Absent means off. */
  noBasicAttack?: boolean
  rows: RowDraft[]
}

/** Turn saved stacks back into drafts. */
export function draftsFromStacks(stacks: readonly RuleStack[]): StackDraft[] {
  return stacks.map((stack) => {
    const trigger = draftsFromRows([{ skillId: '', conditions: [...stack.when] }])[0]
    return {
      id: stack.id,
      name: stack.name,
      when: trigger.conditions,
      keptWhen: trigger.kept ?? [],
      ...(stack.noBasicAttack === true ? { noBasicAttack: true } : {}),
      rows: draftsFromRows(stack.rows),
    }
  })
}

/** The first `stack-N` id no stack uses. */
export function nextStackId(stacks: readonly { id: string }[]): string {
  for (let n = 1; ; n += 1) {
    const id = `stack-${n}`
    if (!stacks.some((stack) => stack.id === id)) return id
  }
}

/** One plain line for a stack's trigger, for its tab and summary. */
export function summarizeTrigger(draft: StackDraft, classId: HeroClass): string {
  const parts: string[] = []
  for (const conditionDraft of draft.when) {
    const built = buildCondition(conditionDraft)
    if (typeof built !== 'string') parts.push(describeCondition(built, classId))
  }
  for (const extra of draft.keptWhen ?? []) parts.push(describeCondition(extra, classId))
  return parts.length === 0 ? 'Manual only' : `Auto when ${parts.join(' and ')}`
}

export type StacksResult = { ok: true; stacks: RuleStack[] } | { ok: false; errors: string[] }

/**
 * Check every stack. Each message names its stack and, for a row, the rule. The sim's parser has the
 * last word, so a set that passes here is one `setRuleStacks` accepts.
 */
export function validateStacks(hero: SavedHero, drafts: readonly StackDraft[]): StacksResult {
  const errors: string[] = []
  if (drafts.length > MAX_RULE_STACKS) {
    errors.push(`A hero can have at most ${MAX_RULE_STACKS} extra stacks, and there are ${drafts.length}.`)
  }
  const available = [...ruleSkillIds(hero), ...waitingSkillIds(hero)]
  const stacks: RuleStack[] = []
  drafts.forEach((draft, index) => {
    const label = `Stack ${draft.name.trim().length > 0 ? `"${draft.name.trim()}"` : index + 1}`
    if (draft.name.trim().length === 0 || draft.name.length > MAX_STACK_NAME_LENGTH) {
      errors.push(`${label}: the name must be 1 to ${MAX_STACK_NAME_LENGTH} characters.`)
    }
    const when: AutomationCondition[] = []
    draft.when.forEach((conditionDraft, conditionIndex) => {
      const built = buildCondition(conditionDraft)
      if (typeof built === 'string') errors.push(`${label}, trigger ${conditionIndex + 1}: ${built}`)
      else if (built.kind === 'skillReady' && !available.includes(built.skillId)) {
        errors.push(`${label}, trigger ${conditionIndex + 1}: ${skillName(built.skillId)} is not in the equipped skills.`)
      } else when.push(built)
    })
    for (const extra of draft.keptWhen ?? []) when.push(extra)
    const rules = validateRules(hero, draft.rows)
    if (!rules.ok) for (const message of rules.errors) errors.push(`${label}: ${message}`)
    else stacks.push({ id: draft.id, name: draft.name.trim(), when, rows: rules.rows, ...(draft.noBasicAttack === true ? { noBasicAttack: true } : {}) })
  })
  if (errors.length > 0) return { ok: false, errors }
  const parsed = parseRuleStacks(stacks, rulesDefs())
  if (!parsed.ok) return { ok: false, errors: [parsed.reason] }
  return { ok: true, stacks: parsed.stacks }
}

/** Save a hero's extra stacks. Invalid sets are refused and nothing changes. */
export function saveRuleStacks(save: SaveData, heroId: string, drafts: readonly StackDraft[]): RosterResult {
  const hero = save.heroes.find((entry) => entry.id === heroId)
  if (hero === undefined) return { ok: false, reason: 'That hero is not on the roster.' }
  const checked = validateStacks(hero, drafts)
  if (!checked.ok) return { ok: false, reason: checked.errors.join(' ') }
  return {
    ok: true,
    save: { ...save, heroes: save.heroes.map((entry) => (entry.id === heroId ? { ...entry, ruleStacks: checked.stacks } : entry)) },
  }
}

/**
 * Choose 1 to 4 learned skills (5 with the Fifth Skill Slot). Rules that name a skill that is no longer equipped are removed, and
 * the result says how many, so the player is never left with a rule the fight would skip.
 */
export function saveLoadout(
  save: SaveData,
  heroId: string,
  skillIds: readonly string[],
): { ok: true; save: SaveData; removedRules: number } | { ok: false; reason: string } {
  const hero = save.heroes.find((entry) => entry.id === heroId)
  if (hero === undefined) return { ok: false, reason: 'That hero is not on the roster.' }
  let progress
  try {
    progress = setLoadout(hero.progress, skillIds, loadoutSlots(hero))
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  }
  const pruned = pruneRows({ ...hero, progress })
  return {
    ok: true,
    removedRules: pruned.removedRules,
    save: { ...save, heroes: save.heroes.map((entry) => (entry.id === heroId ? pruned.hero : entry)) },
  }
}

/**
 * Remove the rules that name a skill the hero can no longer use. A rule for a skill still waiting (Step 13.37) is kept and
 * not counted. The waiting list then shrinks to the skills that are still not usable (the field goes when it is empty).
 */
export function pruneRows(hero: SavedHero): { hero: SavedHero; removedRules: number } {
  const allowed = ruleSkillIds(hero)
  const waiting = hero.waitingSkillIds ?? []
  const keep = (row: PriorityRow): boolean => allowed.includes(row.skillId) || waiting.includes(row.skillId)
  const kept = hero.priorityRows.filter(keep)
  let removedRules = hero.priorityRows.length - kept.length
  const stacks = hero.ruleStacks.map((stack) => {
    const rows = stack.rows.filter(keep)
    removedRules += stack.rows.length - rows.length
    return rows.length === stack.rows.length ? stack : { ...stack, rows }
  })
  const next: SavedHero = { ...hero, priorityRows: kept, ruleStacks: stacks }
  const still = waiting.filter((id) => !allowed.includes(id))
  if (still.length > 0) next.waitingSkillIds = still
  else delete next.waitingSkillIds
  return { hero: next, removedRules }
}

export function skillName(skillId: string): string {
  return skills[skillId]?.name ?? skillId
}
