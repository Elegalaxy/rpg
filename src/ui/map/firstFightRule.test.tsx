import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { selectedHero } from '../../persist/character.ts'
import { newSave, type SavedHero } from '../../persist/save.ts'
import type { PriorityRow } from '../../sim/types.ts'
import { Rules } from '../character/Rules.tsx'
import {
  advanceExpedition, advanceTutorial, commitSave, createHeroFromUi, expeditionWaiting,
  getFinishedFights, getSaveStatus, pickStackFromUi, pushOnFromUi, returnFromUi, startExpeditionFromUi,
} from '../store.ts'
import { ExpeditionPanel } from './ExpeditionPanel.tsx'
import { explainFirstFightRule, findFirstFightRule } from './firstFightRule.ts'

const driving: PriorityRow = { skillId: 'driving-blow', conditions: [{ kind: 'enemyCount', operator: 'atLeast', value: 1 }] }
const another: PriorityRow = { skillId: 'driving-blow', conditions: [{ kind: 'enemyCount', operator: 'atLeast', value: 20 }] }

function currentHero() {
  return selectedHero(getSaveStatus().save)!
}

function start(patch: Partial<SavedHero> = {}, legacy = false): void {
  commitSave(newSave(), 'test reset', false)
  expect(createHeroFromUi({ name: 'Ash', race: 'human', classId: 'warrior' })).toBeNull()
  const { save } = getSaveStatus()
  const account = { ...save.account }
  if (legacy) delete account.tutorial
  commitSave({ ...save, heroes: [{ ...currentHero(), ...patch }], account }, 'test setup', false)
  expect(startExpeditionFromUi('splintered-road')).toBeNull()
}

function expedition() {
  return getSaveStatus().save.expedition!
}

function advanceUntil(predicate: () => boolean): void {
  for (let steps = 0; steps < 100 && !predicate(); steps += 1) advanceExpedition(100)
  expect(predicate()).toBe(true)
}

function panel(): string {
  return renderToStaticMarkup(<ExpeditionPanel onInspectRule={vi.fn()} />)
}

describe('first expedition rule explanation', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(((array: Uint32Array) => {
      array[0] = 5
      return array
    }) as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('uses the logged stack at the first road decision and opens the matching editor row after a reorder', () => {
    const stack = { id: 'one-foe', name: 'One foe', when: [], rows: [another, driving] }
    start({ ruleStacks: [stack] })
    expect(panel()).not.toContain('first-fight-rule')
    advanceUntil(() => expedition().combat !== null)
    expect(panel()).not.toContain('first-fight-rule')
    pickStackFromUi(stack.id)
    advanceUntil(expeditionWaiting)

    const html = panel()
    const controls = html.slice(html.indexOf('aria-label="Run controls"'), html.indexOf('data-testid="contract-track"'))
    expect(controls).toContain('Automation chose Driving Blow.')
    expect(controls).toContain('Its conditions passed: Enemies alive is at least 1.')
    expect(controls).toContain('See this rule')
    expect(html).toContain('Fights of this run')
    const used = explainFirstFightRule(getFinishedFights()[0]!.combat)!
    expect(used).toMatchObject({ stackId: stack.id, rowIndex: 1 })

    const { save } = getSaveStatus()
    const hero = { ...currentHero(), ruleStacks: [{ ...stack, rows: [driving, another] }] }
    commitSave({ ...save, heroes: [hero] }, 'reordered rules', false)
    const rowIndex = findFirstFightRule(hero, used)!
    expect(rowIndex).toBe(0)
    expect(findFirstFightRule({ ...hero, ruleStacks: [{ ...stack, rows: [driving, driving] }] }, used)).toBeNull()
    const editor = renderToStaticMarkup(<Rules inspectedRule={{ heroId: hero.id, stackId: used.stackId, rowIndex }} />)
    expect(editor).toContain(`id="stack-tab-${stack.id}" aria-selected="true"`)
    expect(editor).toContain('aria-expanded="true" aria-controls="rc-edit-0"')

    commitSave({ ...getSaveStatus().save, heroes: [{ ...hero, ruleStacks: [{ ...stack, rows: [another] }] }] }, 'edited rule', false)
    expect(panel()).toContain('Automation chose Driving Blow.')
    expect(panel()).not.toContain('See this rule')
    expect(returnFromUi()).toBeNull()
    expect(panel()).not.toContain('first-fight-rule')
  })

  it('does not repeat once the player pushes on or for an older save without the coach', () => {
    start()
    advanceUntil(expeditionWaiting)
    expect(panel()).toContain('See this rule')
    pushOnFromUi()
    expect(panel()).not.toContain('first-fight-rule')
    advanceUntil(() => expedition().history.length === 2)
    expect(panel()).not.toContain('first-fight-rule')

    start({}, true)
    advanceUntil(expeditionWaiting)
    expect(panel()).not.toContain('first-fight-rule')
  })

  it('keeps the first example after defeat when the coach moves to the rescue fee', () => {
    start({ retreatAtMost: null })
    advanceUntil(() => expedition().combat?.log.some((event) => event.type === 'priority' && event.decision === 'use') === true)
    expedition().combat!.hero.hp = 1
    for (const enemy of expedition().combat!.enemies) enemy.hp = enemy.maxHp = 100_000
    advanceUntil(() => expedition().outcome === 'defeat')
    expect(getSaveStatus().save.account.tutorial).toBe('fee')
    expect(panel()).toContain('See this rule')
    advanceTutorial('done')
    expect(panel()).not.toContain('first-fight-rule')
  })

  it('does not guess at identical rules or at a configuration replaced after the use', () => {
    start({ priorityRows: [driving, driving] })
    advanceUntil(expeditionWaiting)
    const combat = getFinishedFights()[0]!.combat
    const used = explainFirstFightRule(combat)!
    expect(used.unique).toBe(false)
    expect(findFirstFightRule({ ...currentHero(), priorityRows: [driving] }, used)).toBeNull()
    expect(panel()).not.toContain('See this rule')
    combat.log.push({
      type: 'rulesChanged', actorId: combat.hero.id, actorName: combat.hero.name,
      timeMs: combat.timeMs, applied: true, reason: null, rowCount: 2, targetPriority: null,
    })
    expect(explainFirstFightRule(combat)).toBeNull()
  })

  it('ignores manually queued skills and basic attacks when no rule fires', () => {
    start({ priorityRows: [another] })
    advanceUntil(() => expedition().combat !== null)
    expedition().combat!.queuedSkillId = driving.skillId
    advanceUntil(expeditionWaiting)
    const combat = getFinishedFights()[0]!.combat
    expect(combat.log).toContainEqual(expect.objectContaining({ type: 'manual', result: 'use' }))
    expect(combat.log).toContainEqual(expect.objectContaining({ type: 'priority', decision: 'fallback' }))
    expect(explainFirstFightRule(combat)).toBeNull()
    expect(panel()).not.toContain('first-fight-rule')
  })
})
