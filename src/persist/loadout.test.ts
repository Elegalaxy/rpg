import { describe, expect, it } from 'vitest'

import { gameDefs, setupForScenario } from '../content/scenarios.ts'
import { RULE_SUPPLY_IDS } from '../content/supplies.ts'
import { chooseHeroAction, setPriorityRules } from '../sim/automation.ts'
import { NODE_SACRED_BALANCE } from '../sim/classes/clericAdjust.ts'
import { createCombat, runCombat } from '../sim/combat.ts'
import { HERO_CLASSES } from '../sim/constants.ts'

import { grantPoints, selectedHero } from './character.ts'
import {
  MAX_PRIORITY_ROWS,
  buildCondition,
  describeCondition,
  draftsFromRows,
  kindsFor,
  newCondition,
  ruleSkillIds,
  saveLoadout,
  saveRules,
  skillName,
  startingRuleDrafts,
  summarizeRule,
  validateRules,
  type RowDraft,
} from './loadout.ts'
import { FIFTH_SLOT_COST } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, type SaveData } from './save.ts'
import { loadoutSlots } from './skillSlots.ts'

function heroSave(classId: (typeof HERO_CLASSES)[number] = 'assassin'): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId })
  if (!made.ok) throw new Error(made.reason)
  return grantPoints(made.save, 'hero-1', 0, 0)
}

function hero(save: SaveData) {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

function draft(skillId: string, partial: Partial<RowDraft> = {}): RowDraft {
  return { skillId, conditions: [], targetPriority: '', ...partial }
}

describe('condition drafts', () => {
  it('builds each kind into the sim shape', () => {
    const cases: [ReturnType<typeof newCondition>, object][] = [
      [{ ...newCondition('heroHp'), operator: 'atMost', value: '40' }, { kind: 'hpPercent', who: 'hero', operator: 'atMost', value: 40 }],
      [{ ...newCondition('targetHp'), operator: 'atLeast', value: '90' }, { kind: 'hpPercent', who: 'target', operator: 'atLeast', value: 90 }],
      [{ ...newCondition('resource'), operator: 'atLeast', value: '3' }, { kind: 'classResource', operator: 'atLeast', value: 3 }],
      [{ ...newCondition('wrath'), operator: 'atLeast', value: '25' }, { kind: 'balance', meter: 'wrath', operator: 'atLeast', value: 25 }],
      [{ ...newCondition('grace'), operator: 'atMost', value: '10' }, { kind: 'balance', meter: 'grace', operator: 'atMost', value: 10 }],
      [{ ...newCondition('enemyCount'), operator: 'atLeast', value: '2' }, { kind: 'enemyCount', operator: 'atLeast', value: 2 }],
      [{ ...newCondition('specialAmmo'), operator: 'atLeast', value: '1' }, { kind: 'specialAmmo', operator: 'atLeast', value: 1 }],
      [{ ...newCondition('barrier'), operator: 'absent' }, { kind: 'barrier', operator: 'absent' }],
      [{ ...newCondition('telegraph'), operator: 'present' }, { kind: 'telegraph', operator: 'present' }],
      [{ ...newCondition('mark'), operator: 'absent' }, { kind: 'mark', operator: 'absent' }],
      [{ ...newCondition('targetAssault'), operator: 'present' }, { kind: 'stance', stance: 'assault', operator: 'present' }],
      [{ ...newCondition('targetGuard'), operator: 'absent' }, { kind: 'stance', stance: 'guard', operator: 'absent' }],
      [{ ...newCondition('interruptible'), operator: 'present' }, { kind: 'interruptible', operator: 'present' }],
      [
        { ...newCondition('targetStatus'), statusId: 'poison', operator: 'absent' },
        { kind: 'status', who: 'target', statusId: 'poison', measure: 'presence', operator: 'absent' },
      ],
      [
        { ...newCondition('heroStatus'), statusId: 'chill', operator: 'present' },
        { kind: 'status', who: 'hero', statusId: 'chill', measure: 'presence', operator: 'present' },
      ],
    ]
    for (const [input, expected] of cases) expect(buildCondition(input)).toEqual(expected)
  })

  it('names what is wrong with a bad condition', () => {
    expect(buildCondition({ ...newCondition('heroHp'), value: '' })).toBe('Hero HP % needs a number.')
    expect(buildCondition({ ...newCondition('heroHp'), value: 'abc' })).toBe('Hero HP % must be a number.')
    expect(buildCondition({ ...newCondition('heroHp'), value: '101' })).toBe('Hero HP % must be from 0 to 100.')
    expect(buildCondition({ ...newCondition('heroHp'), value: '-1' })).toBe('Hero HP % must be from 0 to 100.')
    expect(buildCondition({ ...newCondition('resource'), value: '-2' })).toBe('Class resource cannot be negative.')
    expect(buildCondition({ ...newCondition('barrier'), operator: 'atMost' })).toBe('Hero barrier: pick how to compare.')
  })

  it('offers only the kinds a class can use', () => {
    const types = (classId: (typeof HERO_CLASSES)[number]) => kindsFor(classId).map((kind) => kind.type)
    expect(types('assassin')).toContain('mark')
    expect(types('warrior')).not.toContain('mark')
    expect(types('ranger')).toContain('specialAmmo')
    expect(types('mage')).not.toContain('specialAmmo')
    expect(types('cleric')).toEqual(expect.arrayContaining(['grace', 'wrath']))
    expect(types('warrior')).not.toContain('wrath')
  })

  it('describes saved conditions in plain words', () => {
    expect(describeCondition({ kind: 'classResource', operator: 'atLeast', value: 3 }, 'assassin')).toBe('Advantage is at least 3')
    expect(describeCondition({ kind: 'balance', meter: 'wrath', operator: 'atLeast', value: 25 }, 'cleric')).toBe('Wrath is at least 25')
    expect(describeCondition({ kind: 'stance', stance: 'assault', operator: 'present' }, 'warrior')).toBe('Target Assault stance is present')
    expect(describeCondition({ kind: 'interruptible', operator: 'present' }, 'warrior')).toBe('Telegraph can be interrupted is present')
  })
})

describe('rule validation', () => {
  it('rejects bad sets and names the row', () => {
    const saved = hero(heroSave())
    const none = validateRules(saved, [draft('')])
    expect(none).toEqual({ ok: false, errors: ['Rule 1: pick a skill.'] })
    const unequipped = validateRules(saved, [draft('smite')])
    expect(unequipped).toEqual({ ok: false, errors: ['Rule 1: Smite is not in the equipped skills.'] })
    const badValue = validateRules(saved, [draft('execute', { conditions: [{ ...newCondition('heroHp'), value: '500' }] })])
    expect(badValue).toEqual({ ok: false, errors: ['Rule 1, condition 1: Hero HP % must be from 0 to 100.'] })
    const many = validateRules(saved, Array.from({ length: MAX_PRIORITY_ROWS + 1 }, () => draft('execute')))
    expect(many.ok).toBe(false)
    if (!many.ok) expect(many.errors[0]).toMatch(/at most 12 rules/)
    const ok = validateRules(saved, Array.from({ length: MAX_PRIORITY_ROWS }, () => draft('execute')))
    expect(ok.ok).toBe(true)
  })

  it('refuses to save an invalid set and leaves the hero unchanged', () => {
    const save = heroSave()
    const before = JSON.stringify(save)
    const refused = saveRules(save, 'hero-1', [draft('smite')])
    expect(refused).toEqual({ ok: false, reason: 'Rule 1: Smite is not in the equipped skills.' })
    expect(JSON.stringify(save)).toBe(before)
    expect(saveRules(save, 'nobody', []).ok).toBe(false)
  })

  it('round trips the starting rules of every class through the editor', () => {
    for (const classId of HERO_CLASSES) {
      const save = heroSave(classId)
      const rows = hero(save).priorityRows
      const result = validateRules(hero(save), draftsFromRows(rows))
      expect(result, classId).toEqual({ ok: true, rows })
    }
  })

  it('saves a valid set per hero and keeps the save valid', () => {
    const save = heroSave()
    const result = saveRules(save, 'hero-1', [
      draft('execute', { conditions: [{ ...newCondition('resource'), operator: 'atLeast', value: '3' }], targetPriority: 'lowestHpPercent' }),
      draft('shadow-cut'),
    ])
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).priorityRows).toEqual([
      { skillId: 'execute', conditions: [{ kind: 'classResource', operator: 'atLeast', value: 3 }], targetPriority: 'lowestHpPercent' },
      { skillId: 'shadow-cut' },
    ])
    expect(() => assertSaveData(result.save)).not.toThrow()
  })

  it('gives Mage and Cleric their slot skills only with the node', () => {
    const mage = hero(heroSave('mage'))
    expect(ruleSkillIds(mage)).not.toContain('thermal-rupture')
    const withNode = { ...mage, progress: { ...mage.progress, allocatedNodeIds: ['mage-elemental-convergence'] } }
    expect(ruleSkillIds(withNode)).toContain('thermal-rupture')
    const cleric = hero(heroSave('cleric'))
    expect(ruleSkillIds(cleric)).not.toContain('sanctuary-release-heal')
    const living = { ...cleric, progress: { ...cleric.progress, allocatedNodeIds: ['cleric-living-sanctuary'] } }
    expect(ruleSkillIds(living)).toContain('sanctuary-release-heal')
  })
})

describe('loadout', () => {
  it('chooses 1 to 4 learned skills and removes rules for skills it unequips', () => {
    const save = heroSave()
    const keep = ['mark-for-death', 'shadow-cut']
    const result = saveLoadout(save, 'hero-1', keep)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).progress.loadout).toEqual(keep)
    const rowsBefore = hero(save).priorityRows
    const kept = rowsBefore.filter((row) => keep.includes(row.skillId) || RULE_SUPPLY_IDS.includes(row.skillId))
    expect(hero(result.save).priorityRows).toEqual(kept)
    expect(kept.slice(0, 3).map((row) => row.skillId)).toEqual(['greater-draught', 'antidote', 'healing-draught'])
    expect(result.removedRules).toBe(rowsBefore.length - kept.length)
    expect(result.removedRules).toBeGreaterThan(0)
    expect(() => assertSaveData(result.save)).not.toThrow()
  })

  it('refuses none, five, duplicates, and skills the hero has not learned', () => {
    const save = heroSave()
    expect(saveLoadout(save, 'hero-1', []).ok).toBe(false)
    expect(saveLoadout(save, 'hero-1', ['mark-for-death', 'shadow-cut', 'fan-of-knives', 'execute', 'smite']).ok).toBe(false)
    expect(saveLoadout(save, 'hero-1', ['execute', 'execute']).ok).toBe(false)
    expect(saveLoadout(save, 'hero-1', ['smite'])).toEqual({ ok: false, reason: expect.stringMatching(/unlearned/) })
    expect(saveLoadout(save, 'nobody', ['execute']).ok).toBe(false)
  })
})

describe('rules reach the fight', () => {
  it('logs a rulesChanged line when a valid set is applied mid-combat, and an unapplied one when it is not', () => {
    const defs = gameDefs()
    const state = createCombat(setupForScenario('assassin-vs-standard'), defs, 3)
    const checked = validateRules(hero(heroSave()), [
      draft('execute', { conditions: [{ ...newCondition('resource'), operator: 'atLeast', value: '3' }] }),
      draft('shadow-cut'),
    ])
    if (!checked.ok) throw new Error(checked.errors.join(' '))
    setPriorityRules(state, { rows: checked.rows }, defs)
    const changed = state.log.filter((event) => event.type === 'rulesChanged')
    expect(changed).toHaveLength(1)
    expect(changed[0]).toMatchObject({ applied: true, rowCount: 2, reason: null })
    expect(state.hero.priorityRows).toEqual(checked.rows)
    setPriorityRules(state, { rows: [{ skillId: 'nope' }] }, defs)
    expect(state.log.filter((event) => event.type === 'rulesChanged')[1]).toMatchObject({ applied: false })
    expect(state.hero.priorityRows).toEqual(checked.rows)
  })

  it('uses an Execute row at Advantage 3 or more', () => {
    const defs = gameDefs()
    const state = createCombat(setupForScenario('assassin-vs-standard'), defs, 3)
    const checked = validateRules(hero(heroSave()), [
      draft('execute', { conditions: [{ ...newCondition('resource'), operator: 'atLeast', value: '3' }] }),
      draft('shadow-cut'),
    ])
    if (!checked.ok) throw new Error(checked.errors.join(' '))
    setPriorityRules(state, { rows: checked.rows }, defs)
    runCombat(state, defs, 120_000)
    const uses = state.log.filter((event) => event.type === 'priority' && event.decision === 'use' && event.skillId === 'execute')
    expect(uses.length).toBeGreaterThan(0)
    for (const use of uses) {
      if (use.type !== 'priority') continue
      expect(use.rowIndex).toBe(0)
    }
  })

  it('reads Grace and Wrath for a Sacred Balance Cleric', () => {
    const defs = gameDefs()
    const setup = setupForScenario('cleric-vs-standard')
    const state = createCombat({ ...setup, hero: { ...setup.hero, allocatedNodeIds: [NODE_SACRED_BALANCE] } }, defs, 1)
    const rows = validateRules(hero(heroSave('cleric')), [
      draft('mend', { conditions: [{ ...newCondition('wrath'), operator: 'atLeast', value: '25' }] }),
    ])
    if (!rows.ok) throw new Error(rows.errors.join(' '))
    setPriorityRules(state, { rows: rows.rows }, defs)
    state.hero.classState = { ...state.hero.classState, wrath: 10 }
    expect(chooseHeroAction(state, defs, state.hero, state.timeMs).kind).toBe('basicAttack')
    state.hero.classState = { ...state.hero.classState, wrath: 30 }
    const choice = chooseHeroAction(state, defs, state.hero, state.timeMs)
    expect(choice.kind === 'skill' && choice.skill.id).toBe('mend')
    const plain = createCombat(setupForScenario('cleric-vs-standard'), defs, 1)
    setPriorityRules(plain, { rows: rows.rows }, defs)
    expect(chooseHeroAction(plain, defs, plain.hero, plain.timeMs).kind).toBe('basicAttack')
  })
})

describe('conditions the editor cannot change', () => {
  it('keeps them through an edit instead of dropping them', () => {
    const save = heroSave()
    const kept = [
      { kind: 'enemyType' as const, operator: 'equal' as const, value: 'dummy-standard-20' },
      { kind: 'status' as const, who: 'target' as const, statusId: 'poison', measure: 'remaining' as const, operator: 'atLeast' as const, value: 2000 },
    ]
    const rows = [{ skillId: 'execute', conditions: [{ kind: 'classResource' as const, operator: 'atLeast' as const, value: 3 }, ...kept] }]
    const drafts = draftsFromRows(rows)
    expect(drafts[0]?.conditions).toHaveLength(1)
    expect(drafts[0]?.kept).toEqual(kept)
    const result = validateRules(hero(save), drafts)
    expect(result).toEqual({ ok: true, rows })
    const editedFirst = validateRules(hero(save), [{ ...drafts[0]!, conditions: [] }])
    expect(editedFirst).toEqual({ ok: true, rows: [{ skillId: 'execute', conditions: kept }] })
  })
})

describe('Batch C rule conditions', () => {
  it('builds the new kinds into the sim shape', () => {
    const cases: [ReturnType<typeof newCondition>, object][] = [
      [{ ...newCondition('heroHpPoints'), operator: 'atMost', value: '80' }, { kind: 'hpPoints', who: 'hero', measure: 'current', operator: 'atMost', value: 80 }],
      [{ ...newCondition('targetHpPoints'), operator: 'atLeast', value: '500' }, { kind: 'hpPoints', who: 'target', measure: 'current', operator: 'atLeast', value: 500 }],
      [{ ...newCondition('heroMissingHp'), operator: 'atLeast', value: '30' }, { kind: 'hpPoints', who: 'hero', measure: 'missing', operator: 'atLeast', value: 30 }],
      [{ ...newCondition('targetMissingHp'), operator: 'atMost', value: '5' }, { kind: 'hpPoints', who: 'target', measure: 'missing', operator: 'atMost', value: 5 }],
      [{ ...newCondition('fightTime'), operator: 'atLeast', value: '2.5' }, { kind: 'fightTime', operator: 'atLeast', value: 2500 }],
      [{ ...newCondition('rank'), operator: 'equal', value: '1' }, { kind: 'rank', operator: 'equal', value: 1 }],
      [{ ...newCondition('bossPhase'), operator: 'atLeast', value: '2' }, { kind: 'bossPhase', operator: 'atLeast', value: 2 }],
      [{ ...newCondition('skillReady'), skillId: 'strike', operator: 'absent' }, { kind: 'skillReady', skillId: 'strike', operator: 'absent' }],
    ]
    for (const [input, expected] of cases) expect(buildCondition(input)).toEqual(expected)
    expect(buildCondition(newCondition('skillReady'))).toBe('Skill is ready: pick a skill.')
    expect(buildCondition({ ...newCondition('heroMissingHp'), value: '-1' })).toBe('Hero missing HP (points) cannot be negative.')
  })

  it('round-trips each new kind through drafts and keeps it editable', () => {
    const rows = [
      {
        skillId: 'strike',
        conditions: [
          { kind: 'hpPoints', who: 'target', measure: 'missing', operator: 'atLeast', value: 40 },
          { kind: 'skillReady', skillId: 'strike', operator: 'present' },
          { kind: 'fightTime', operator: 'atMost', value: 4000 },
          { kind: 'rank', operator: 'atLeast', value: 1 },
          { kind: 'bossPhase', operator: 'equal', value: 2 },
        ],
      },
    ] as const
    const drafts = draftsFromRows(rows as never)
    expect(drafts[0]?.kept).toEqual([])
    expect(drafts[0]?.conditions.map((c) => c.type)).toEqual(['targetMissingHp', 'skillReady', 'fightTime', 'rank', 'bossPhase'])
    expect(drafts[0]?.conditions[2]?.value).toBe('4')
    const rebuilt = drafts[0]!.conditions.map((c) => buildCondition(c))
    expect(rebuilt).toEqual(rows[0].conditions)
  })

  it('validates a skill-ready condition against the equipped skills', () => {
    const save = heroSave('warrior')
    const h = hero(save)
    const [first] = ruleSkillIds(h)
    const ok = validateRules(h, [draft(first!, { conditions: [{ ...newCondition('skillReady'), skillId: first!, operator: 'present' }] })])
    expect(ok.ok).toBe(true)
    const bad = validateRules(h, [draft(first!, { conditions: [{ ...newCondition('skillReady'), skillId: 'fireball', operator: 'present' }] })])
    expect(bad.ok).toBe(false)
    const unset = validateRules(h, [draft(first!, { conditions: [newCondition('skillReady')] })])
    expect(unset.ok).toBe(false)
  })

  it('writes a plain sentence for a rule', () => {
    const save = heroSave('warrior')
    const [first] = ruleSkillIds(hero(save))
    const name = skillName(first!)
    expect(summarizeRule(draft(first!), 'warrior')).toBe(`Use ${name} every time it can.`)
    expect(summarizeRule(draft(''), 'warrior')).toBe('Pick a skill for this rule.')
    const text = summarizeRule(
      draft(first!, {
        targetPriority: 'lowestHpPercent',
        conditions: [
          { ...newCondition('heroMissingHp'), operator: 'atLeast', value: '30' },
          { ...newCondition('fightTime'), operator: 'atMost', value: '10' },
        ],
      }),
      'warrior',
    )
    expect(text).toBe(`Use ${name} on lowest hp % when Hero missing HP is at least 30 and Fight time is at most 10 s.`)
  })

  it('keeps old saved rules valid and accepts 12 rules but not 13', () => {
    const save = heroSave('warrior')
    const h = hero(save)
    const [first] = ruleSkillIds(h)
    const rows = Array.from({ length: MAX_PRIORITY_ROWS }, () => draft(first!))
    expect(validateRules(h, rows).ok).toBe(true)
    expect(validateRules(h, [...rows, draft(first!)]).ok).toBe(false)
    expect(validateRules(h, draftsFromRows(h.priorityRows)).ok).toBe(true)
  })
})

describe('starting rules for a reset', () => {
  it('gives every class its starting rules, all valid for a fresh hero', () => {
    for (const classId of HERO_CLASSES) {
      const save = heroSave(classId)
      const hero = selectedHero(save)
      if (hero === null) throw new Error('no hero')
      const drafts = startingRuleDrafts(hero)
      expect(drafts.length, classId).toBeGreaterThan(0)
      expect(draftsFromRows(hero.priorityRows), classId).toEqual(drafts)
      expect(validateRules(hero, drafts).ok, classId).toBe(true)
    }
  })

  it('keeps only rules whose skills the hero can use', () => {
    const save = heroSave('warrior')
    const hero = selectedHero(save)
    if (hero === null) throw new Error('no hero')
    const drafts = startingRuleDrafts(hero)
    const allowed = ruleSkillIds(hero)
    expect(drafts.every((row) => allowed.includes(row.skillId))).toBe(true)
  })
})

describe('fifth skill slot', () => {
  /** An assassin who knows a fifth skill and holds the given purchase. */
  function fiveSkills(bought: boolean) {
    const save = heroSave()
    const base = hero(save)
    // The Assassin starts with three skills, so a fourth skill fills the plain slots and `smite` is the fifth.
    const fourth = 'cleave'
    const fifth = 'smite'
    const learned = [...new Set([...base.progress.learnedSkillIds, fourth, fifth])]
    const ids = [...base.progress.loadout, fourth, fifth]
    const heroes = save.heroes.map((entry) => ({
      ...entry,
      progress: { ...entry.progress, learnedSkillIds: learned },
      purchases: { ...entry.purchases, ...(bought ? { fifthSlot: true } : {}) },
    }))
    return { save: { ...save, heroes }, ids, fifth }
  }

  it('refuses five skills without the purchase and saves them with it', () => {
    const without = fiveSkills(false)
    expect(loadoutSlots(hero(without.save))).toBe(4)
    expect(without.ids).toHaveLength(5)
    expect(saveLoadout(without.save, 'hero-1', without.ids).ok).toBe(false)
    const withIt = fiveSkills(true)
    expect(loadoutSlots(hero(withIt.save))).toBe(5)
    const result = saveLoadout(withIt.save, 'hero-1', withIt.ids)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).progress.loadout).toEqual(withIt.ids)
    expect(() => assertSaveData(result.save)).not.toThrow()
    expect(saveLoadout(withIt.save, 'hero-1', [...withIt.ids, 'fade-back']).ok).toBe(false)
    expect(FIFTH_SLOT_COST).toBe(90)
  })

  it('lets a rule name the fifth skill', () => {
    const { save, ids, fifth } = fiveSkills(true)
    const result = saveLoadout(save, 'hero-1', ids)
    if (!result.ok) throw new Error(result.reason)
    expect(ruleSkillIds(hero(result.save))).toContain(fifth)
    expect(validateRules(hero(result.save), [draft(fifth)]).ok).toBe(true)
  })
})
