import { describe, expect, it } from 'vitest'

import { createCombat, runCombat } from '../sim/combat.ts'
import {
  ARCANE_EDGE_NODE_COEFFICIENT,
  NODE_ARCANE_EDGE,
  NODE_BLADE_WARD,
  NODE_FLAME_BRAND,
  NODE_FROST_BRAND,
  NODE_RUNIC_STRIKE,
  NODE_SPELL_PARRY,
  NODE_SUNDERING_RUNE,
  NODE_WARDING_RUNE,
  RUNIC_STRIKE_NODE_COEFFICIENT,
  RUNIC_STRIKE_NODE_COOLDOWN,
  SPELL_PARRY_NODE_COEFFICIENT,
  SPELL_TAG,
  WARDING_RUNE_FACTOR,
  WEAPON_TAG,
} from '../sim/classes/spellbladeAdjust.ts'
import { heroSkill } from '../sim/classes/starterNodes.ts'
import { assertSkillDef } from '../sim/skills.ts'

import { referenceLoadoutFor, gameDefs, setupForScenario } from './scenarios.ts'
import { skills } from './skills.ts'
import { classWebs } from './webs/index.ts'

const web = classWebs.spellblade

function skillOf(id: string) {
  const skill = skills[id]
  if (skill === undefined) throw new Error(`missing skill ${id}`)
  return skill
}

describe('spellblade web', () => {
  it('has 3 clusters of 5 chained nodes with one keystone each, and three starting skills', () => {
    expect(web.nodes).toHaveLength(15)
    expect(web.startingSkillIds).toEqual(['runic-strike', 'arcane-edge', 'spell-parry'])
    for (const cluster of ['Blade', 'Weave', 'Aegis']) {
      const nodes = web.nodes.filter((node) => node.cluster === cluster)
      expect(nodes.map((node) => node.index)).toEqual([1, 2, 3, 4, 5])
      expect(nodes.map((node) => node.keystone)).toEqual([false, false, false, false, true])
      expect(nodes[0]?.requires).toBeNull()
      nodes.slice(1).forEach((node, position) => expect(node.requires).toBe(nodes[position]?.id))
    }
  })

  it('unlocks the four learnable skills from their nodes', () => {
    const unlocks = Object.fromEntries(web.nodes.filter((node) => node.unlocksSkillId !== null).map((node) => [node.id, node.unlocksSkillId]))
    expect(unlocks).toEqual({
      [NODE_SUNDERING_RUNE]: 'sundering-rune',
      [NODE_FROST_BRAND]: 'frost-brand',
      [NODE_FLAME_BRAND]: 'flame-brand',
      [NODE_BLADE_WARD]: 'blade-ward',
    })
  })
})

describe('spellblade skills', () => {
  it('are valid, and split into weapon skills and spells by tag', () => {
    for (const id of ['runic-strike', 'arcane-edge', 'sundering-rune', 'frost-brand', 'flame-brand', 'spell-parry', 'blade-ward']) {
      assertSkillDef(skillOf(id))
    }
    for (const id of ['runic-strike', 'sundering-rune', 'blade-ward']) expect(skillOf(id).tags).toContain(WEAPON_TAG)
    for (const id of ['arcane-edge', 'frost-brand', 'flame-brand', 'spell-parry']) expect(skillOf(id).tags).toContain(SPELL_TAG)
    expect(skillOf('arcane-edge').cost).toBe(25)
    expect(skillOf('spell-parry').cost).toBe(20)
  })

  it('improve with their first nodes, and Spell Parry stacks Warding Rune on its own node', () => {
    const runic = heroSkill({ allocatedNodeIds: [NODE_RUNIC_STRIKE] }, skillOf('runic-strike'))
    expect(runic.cooldownSeconds).toBe(RUNIC_STRIKE_NODE_COOLDOWN)
    expect(runic.effects[0]).toMatchObject({ kind: 'damage', coefficient: RUNIC_STRIKE_NODE_COEFFICIENT })
    const edge = heroSkill({ allocatedNodeIds: [NODE_ARCANE_EDGE] }, skillOf('arcane-edge'))
    expect(edge.effects[0]).toMatchObject({ coefficient: ARCANE_EDGE_NODE_COEFFICIENT })
    const parry = skillOf('spell-parry')
    expect(parry.effects[0]).toMatchObject({ kind: 'barrier', coefficient: 0.65 })
    const first = heroSkill({ allocatedNodeIds: [NODE_SPELL_PARRY] }, parry)
    expect(first.effects[0]).toMatchObject({ coefficient: SPELL_PARRY_NODE_COEFFICIENT })
    const both = heroSkill({ allocatedNodeIds: [NODE_SPELL_PARRY, NODE_WARDING_RUNE] }, parry)
    const barrier = both.effects[0]
    expect(barrier?.kind === 'barrier' ? barrier.coefficient : 0).toBeCloseTo(SPELL_PARRY_NODE_COEFFICIENT * WARDING_RUNE_FACTOR, 10)
    expect(heroSkill({ allocatedNodeIds: [NODE_SPELL_PARRY, NODE_WARDING_RUNE] }, parry)).toBe(both)
  })
})

describe('spellblade reference hero', () => {
  it('uses the three starting skills and the four reference rows', () => {
    const loadout = referenceLoadoutFor('spellblade')
    expect(loadout.equippedSkillIds).toEqual(['runic-strike', 'arcane-edge', 'spell-parry'])
    expect(loadout.priorityRows.map((row) => row.skillId)).toEqual(['spell-parry', 'spell-parry', 'arcane-edge', 'runic-strike'])
  })

  it('finishes the duel, rides an Imbue rider and ends with the meter at 0', () => {
    const defs = gameDefs()
    const state = createCombat(setupForScenario('ref-spellblade-wolf'), defs, 1)
    runCombat(state, defs, 120_000)
    expect(state.outcome).toBe('victory')
    expect(state.hero.classResourceId).toBe('resonance')
    expect(state.hero.classResource).toBe(0)
    expect(state.log.some((event) => event.type === 'action' && event.skillId === 'arcane-edge')).toBe(true)
  })
})
