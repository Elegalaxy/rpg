import { describe, expect, it } from 'vitest'

import { createCombat, runCombat, stepCombat } from '../combat.ts'
import type { CombatSetup, CombatState, DamageEvent, EnemyDef, GameDefs, PriorityRow, SkillDef } from '../types.ts'
import { normalizeBasicAttackResource, spiritResourceFactor } from './resources.ts'
import { RESONANCE_RESOURCE_ID, spellbladeClass } from './spellblade.ts'
import {
  IMBUE_CHARGES,
  NODE_ARCANE_BULWARK,
  NODE_KEEN_EDGE,
  NODE_SPELL_ECHO,
  NODE_SPELLSURGE,
  NODE_TWIN_EDGE,
  RESONANCE_MAXIMUM,
  RESONANCE_PER_WEAPON_HIT,
  RIDER_COEFFICIENT,
  SPELL_TAG,
  STATE_IMBUE,
  WEAPON_TAG,
  riderSkill,
} from './spellbladeAdjust.ts'

const ITEM_LEVEL = 20
const QUALITY = 1

function armor(slot: 'head' | 'chest' | 'hands' | 'feet') {
  return { id: `ref-medium-${slot}`, slot, category: 'medium' as const, itemLevel: ITEM_LEVEL, quality: QUALITY }
}

function setup(options?: {
  nodes?: readonly string[]
  rows?: readonly PriorityRow[]
  equipped?: readonly string[]
  startingResource?: number
}): CombatSetup {
  return {
    hero: {
      id: 'ref-human-spellblade',
      name: 'Spellblade',
      level: 20,
      classId: 'spellblade',
      attributes: { strength: 24, vitality: 18, agility: 12, intellect: 24, spirit: 10 },
      gear: {
        mainHand: { id: 'ref-one-handed', kind: 'oneHanded', itemLevel: ITEM_LEVEL, quality: QUALITY },
        offHand: { id: 'ref-focus', kind: 'focus', itemLevel: ITEM_LEVEL, quality: QUALITY },
        head: armor('head'),
        chest: armor('chest'),
        hands: armor('hands'),
        feet: armor('feet'),
        accessories: [
          { id: 'ref-accessory-a', itemLevel: ITEM_LEVEL, quality: QUALITY },
          { id: 'ref-accessory-b', itemLevel: ITEM_LEVEL, quality: QUALITY },
        ],
      },
      allocatedNodeIds: options?.nodes ? [...options.nodes] : [],
      equippedSkillIds: options?.equipped ? [...options.equipped] : ['arcane-edge', 'runic-strike'],
      priorityRows: options?.rows ? [...options.rows] : [],
      ...(options?.startingResource !== undefined ? { startingResource: options.startingResource, carryResource: true } : {}),
    },
    enemies: [{ defId: 'dummy', slot: 0 }],
  }
}

function dummy(overrides: EnemyDef['overrides'] = {}): EnemyDef {
  return { id: 'dummy', name: 'Dummy', level: 20, archetype: 'standard', school: 'physical', overrides }
}

const arcaneEdge: SkillDef = {
  id: 'arcane-edge',
  name: 'Arcane Edge',
  cost: 25,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'attack', SPELL_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1.5 }],
}

const runicStrike: SkillDef = {
  id: 'runic-strike',
  name: 'Runic Strike',
  cost: 0,
  cooldownSeconds: 3,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack', WEAPON_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.2 }],
}

function defsFor(): GameDefs {
  return {
    enemies: { dummy: dummy({ maxHp: 1_000_000, power: 0 }) },
    skills: { [arcaneEdge.id]: arcaneEdge, [runicStrike.id]: runicStrike },
    statuses: {},
  }
}

const castWhenPlain: PriorityRow = {
  skillId: 'arcane-edge',
  conditions: [
    { kind: 'classResource', operator: 'atLeast', value: 25 },
    { kind: 'imbue', operator: 'equal', value: 0 },
  ],
}

function fight(options: Parameters<typeof setup>[0], seed: number, ms: number, resonance?: number): CombatState {
  const defs = defsFor()
  const state = createCombat(setup(options), defs, seed)
  if (resonance !== undefined) state.hero.classResource = resonance
  runCombat(state, defs, ms)
  return state
}

/** Run to `ms` and leave the fight open, so the live Imbue charges can be read. */
function openFight(options: Parameters<typeof setup>[0], seed: number, ms: number, resonance: number): CombatState {
  const defs = defsFor()
  const state = createCombat(setup(options), defs, seed)
  state.hero.classResource = resonance
  while (state.outcome === 'ongoing' && state.timeMs < ms) stepCombat(state, defs)
  return state
}

function heroDamage(state: CombatState): DamageEvent[] {
  return state.log.filter((event): event is DamageEvent => event.type === 'damage' && event.actorId === state.hero.id)
}

function riders(state: CombatState): DamageEvent[] {
  return heroDamage(state).filter((event) => event.coefficient === RIDER_COEFFICIENT && event.school === 'magical')
}

describe('spellblade resonance', () => {
  it('starts every fight at 0 on a 0-100 encounter meter, even with a carried amount', () => {
    const defs = defsFor()
    const state = createCombat(setup({ startingResource: 60 }), defs, 1)
    expect(state.hero.classResourceId).toBe(RESONANCE_RESOURCE_ID)
    expect(state.hero.classResourceMax).toBe(RESONANCE_MAXIMUM)
    expect(state.hero.classResourceScope).toBe('encounter')
    expect(state.hero.classResource).toBe(0)
    expect(state.hero.classState[STATE_IMBUE]).toBe(0)
  })

  it('gives 12 base Resonance, normalized and with Spirit, for a basic attack that deals damage', () => {
    const state = fight({ rows: [], equipped: [] }, 3, 4000)
    const gains = state.log.filter((event) => event.type === 'resource' && event.reason === 'basicAttack')
    expect(gains.length).toBeGreaterThan(0)
    const first = gains[0]
    if (first === undefined || first.type !== 'resource') throw new Error('missing gain')
    const base = normalizeBasicAttackResource(RESONANCE_PER_WEAPON_HIT, state.hero.baseActionSeconds)
    expect(first.generated).toBeCloseTo(base * spiritResourceFactor(state.hero.spirit), 10)
  })

  it('raises the gain 10% with Keen Edge', () => {
    const plain = fight({ rows: [], equipped: [] }, 3, 2500)
    const keen = fight({ rows: [], equipped: [], nodes: [NODE_KEEN_EDGE] }, 3, 2500)
    const gain = (state: CombatState) => {
      const event = state.log.find((entry) => entry.type === 'resource' && entry.reason === 'basicAttack')
      return event !== undefined && event.type === 'resource' ? event.generated : 0
    }
    expect(gain(keen)).toBeCloseTo(gain(plain) * 1.1, 10)
  })
})

describe('spellblade imbue', () => {
  it('a spell sets 3 charges and each of the next three weapon hits adds one Magical rider', () => {
    const state = fight({ rows: [castWhenPlain] }, 5, 12_000, 100)
    const casts = state.log.filter((event) => event.type === 'action' && event.skillId === 'arcane-edge').length
    expect(casts).toBeGreaterThan(1)
    const found = riders(state)
    expect(found.length).toBeGreaterThanOrEqual((IMBUE_CHARGES - 1) * (casts - 1))
    expect(found.length).toBeLessThanOrEqual(IMBUE_CHARGES * casts)
    // Every rider sits right behind a hero physical hit on the same target, at the same instant.
    const all = heroDamage(state)
    for (const rider of found) {
      const index = all.indexOf(rider)
      const before = all[index - 1]
      expect(before?.school).toBe('physical')
      expect(before?.timeMs).toBe(rider.timeMs)
      expect(before?.targetId).toBe(rider.targetId)
    }
  })

  it('never adds a rider without charges, and clears the charges when the fight ends', () => {
    const none = fight({ rows: [] }, 5, 6000)
    expect(riders(none)).toHaveLength(0)
    const defs = defsFor()
    const state = createCombat(setup({ rows: [castWhenPlain] }), defs, 5)
    state.hero.classResource = 100
    runCombat(state, defs, 600_000)
    expect(state.outcome).not.toBe('ongoing')
    expect(state.hero.classState[STATE_IMBUE]).toBeUndefined()
    expect(state.hero.classResource).toBe(0)
  })

  it('Twin Edge makes spells give 4 charges instead of 3', () => {
    const plain = openFight({ rows: [castWhenPlain] }, 5, 2000, 100)
    const twin = openFight({ rows: [castWhenPlain], nodes: [NODE_TWIN_EDGE] }, 5, 2000, 100)
    expect(plain.hero.classState[STATE_IMBUE]).toBe(IMBUE_CHARGES)
    expect(twin.hero.classState[STATE_IMBUE]).toBe(4)
  })

  it('a missed basic attack spends a charge and adds no rider, and Arcane Bulwark keeps it', () => {
    const plain = openFight({ rows: [castWhenPlain] }, 5, 6000, 100)
    // Seed 5: the first two basic attacks after the cast miss the Dummy, so one of three charges is left.
    expect(plain.hero.classState[STATE_IMBUE]).toBe(IMBUE_CHARGES - 2)
    const kept = openFight({ rows: [castWhenPlain], nodes: [NODE_ARCANE_BULWARK] }, 5, 6000, 100)
    expect(kept.hero.classState[STATE_IMBUE]).toBe(IMBUE_CHARGES)
  })

  it('riders cannot crit without Twin Edge', () => {
    expect(riderSkill('', false).effects[0]).toMatchObject({ kind: 'damage', noCrit: true })
    expect(riderSkill('', true).effects[0]).not.toHaveProperty('noCrit')
    expect(riderSkill('frost', false).effects.map((effect) => effect.kind)).toEqual(['damage', 'applyStatus'])
  })

  it('Spell Echo takes 20% off a spell cast while Imbued, and Spellsurge makes a full-meter spell free and 40% stronger', () => {
    const echo = fight({ rows: [{ skillId: 'arcane-edge', conditions: [{ kind: 'classResource', operator: 'atLeast', value: 25 }] }], nodes: [NODE_SPELL_ECHO] }, 5, 4000, 100)
    const payments = echo.log.filter((event) => event.type === 'resource' && event.reason === 'payment')
    const amounts = payments.map((event) => (event.type === 'resource' ? -event.generated : 0))
    expect(amounts[0]).toBe(25)
    expect(amounts.some((amount) => Math.abs(amount - 20) < 1e-9)).toBe(true)
    const surge = fight({ rows: [castWhenPlain], nodes: [NODE_SPELLSURGE] }, 5, 3000, 100)
    expect(surge.log.filter((event) => event.type === 'resource' && event.reason === 'payment')).toHaveLength(0)
    const first = heroDamage(surge).find((event) => event.school === 'magical')
    expect(first?.outgoingModifier).toBeCloseTo(1.4, 10)
  })

  it('Arcane Bulwark takes 10% off damage while Imbued', () => {
    const defs = defsFor()
    const state = createCombat(setup({ nodes: [NODE_ARCANE_BULWARK] }), defs, 1)
    const incoming = spellbladeClass.incomingModifiers
    if (incoming === undefined) throw new Error('missing hook')
    const query = { school: 'physical' as const, skill: null }
    expect(incoming(state, query)).toBe(1)
    state.hero.classState = { ...state.hero.classState, [STATE_IMBUE]: 1 }
    expect(incoming(state, query)).toBeCloseTo(0.9, 10)
  })
})
