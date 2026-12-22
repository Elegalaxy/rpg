import { describe, expect, it } from 'vitest'

import { ANTIDOTE_HURT_ROW, DEFAULT_SUPPLY_ROWS, startingRules, withAntidoteHurtRow, WARD_CHARM_ROW, WARMING_TONIC_BURN_ROW, supplyTable, type SupplyDef } from '../content/supplies.ts'
import { SMOKE_BOMB_ID, SPLINTERED_ROAD_ID } from '../sim/expedition.ts'

import { buildCondition, draftsFromRows, describeCondition, summarizeRule } from './loadout.ts'
import { checkPreparation, draftFor, packFromStash, packedCounts, clampToStash, savePreparation, stepPacked } from './preparation.ts'
import { createHero, selectHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, purseOf, serializeSave, updatePurse, type SaveData } from './save.ts'
import { supplyLock } from './crafting.ts'
import { brewSupply, buySupply } from './town.ts'
import { beginExpedition, settleExpedition } from './world.ts'

function ok(result: { ok: true; save: SaveData } | { ok: false; reason: string }): SaveData {
  if (!result.ok) throw new Error(result.reason)
  return result.save
}

function heroSave(): SaveData {
  return ok(createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' }))
}

function packed(save: SaveData, supplies: string[]): SaveData {
  const hero = save.heroes[0]!
  return ok(savePreparation(save, hero.id, { ...draftFor(hero), supplies }))
}

describe('buying supplies', () => {
  it('pays from the selected hero and stocks only that hero', () => {
    const first = ok(createHero(updatePurse(heroSave(), { gold: 50 }), { name: 'Brin', race: 'elf', classId: 'mage' }))
    const save = ok(selectHero(first, 'hero-1'))
    const bought = ok(buySupply(save, 'healing-draught', 2))
    expect(purseOf(bought).gold).toBe(20)
    expect(purseOf(bought).supplies).toEqual({ 'healing-draught': 2 })
    expect(purseOf(bought, 'hero-2').supplies).toEqual({})
    expect(buySupply(bought, SMOKE_BOMB_ID)).toEqual({ ok: true, save: expect.anything() })
    expect(buySupply(bought, 'antidote', 3)).toEqual({ ok: false, reason: 'That costs 45 gold. You have 20.' })
    expect(buySupply(bought, 'elixir')).toEqual({ ok: false, reason: 'Greyhaven does not sell that.' })
    expect(buySupply(bought, 'antidote', 0)).toEqual({ ok: false, reason: 'Buy at least 1.' })
  })
})

describe('packing supplies', () => {
  it('saves a pick per slot and refuses an unknown one', () => {
    const save = packed(heroSave(), ['healing-draught', '', 'antidote', ''])
    const hero = save.heroes[0]!
    expect(hero.packedSupplies).toEqual(['healing-draught', 'antidote'])
    expect(draftFor(hero).supplies).toEqual(['healing-draught', 'antidote', '', ''])
    expect(checkPreparation(hero, { ...draftFor(hero), supplies: ['potion', '', '', ''] })).toMatchObject({
      ok: false,
      errors: ['Pick a supply Greyhaven sells, or leave the slot empty.'],
    })
  })

  it('takes what the stash covers, returns what was not used, and keeps a used one used', () => {
    const stocked = updatePurse(packed(heroSave(), ['healing-draught', 'healing-draught', 'antidote', SMOKE_BOMB_ID]), {
      supplies: { 'healing-draught': 3, antidote: 0, [SMOKE_BOMB_ID]: 1 },
    })
    expect(packFromStash(stocked.heroes[0]!)).toEqual({
      taken: ['healing-draught', 'healing-draught', SMOKE_BOMB_ID],
      missing: ['antidote'],
    })
    const started = ok(beginExpedition(stocked, SPLINTERED_ROAD_ID, 1))
    expect(started.expedition?.supplySlots).toEqual([{ id: 'healing-draught' }, { id: 'healing-draught' }, { id: SMOKE_BOMB_ID }, null])
    expect(purseOf(started).supplies).toEqual({ 'healing-draught': 1, antidote: 0 })

    const run = started.expedition!
    run.supplySlots[0] = null
    run.consumedSupplyIds.push('healing-draught')
    run.outcome = 'defeat'
    const settled = settleExpedition(started)
    expect(purseOf(settled).supplies).toEqual({ 'healing-draught': 2, antidote: 0, [SMOKE_BOMB_ID]: 1 })
    expect(parseSave(serializeSave(settled)).ok).toBe(true)
  })
})

describe('supply rules', () => {
  it('gives a new hero the supply rules on top', () => {
    const hero = heroSave().heroes[0]!
    expect(hero.priorityRows.slice(0, 4)).toEqual([DEFAULT_SUPPLY_ROWS[0], ANTIDOTE_HURT_ROW, DEFAULT_SUPPLY_ROWS[1], DEFAULT_SUPPLY_ROWS[2]])
    expect(hero.packedSupplies).toEqual([])
    expect(purseOf(heroSave()).supplies).toEqual({})
  })

  it('adds the Antidote HP row above the Healing Draught row, and drops the Burn Tonic row when the 12 rules are full', () => {
    const classRows = [{ skillId: 'driving-blow' }]
    const rows = startingRules(classRows)
    expect(rows[1]).toEqual(ANTIDOTE_HURT_ROW)
    expect(rows[2]).toEqual(DEFAULT_SUPPLY_ROWS[1])
    expect(rows[3]).toEqual(DEFAULT_SUPPLY_ROWS[2])
    expect(ANTIDOTE_HURT_ROW.conditions).toEqual([{ kind: 'hpPercent', who: 'hero', operator: 'atMost', value: 50 }])
    expect(rows).toHaveLength(DEFAULT_SUPPLY_ROWS.length + 2)
    expect(rows).toContainEqual(WARMING_TONIC_BURN_ROW)
    const full = startingRules(Array.from({ length: 12 - DEFAULT_SUPPLY_ROWS.length }, () => ({ skillId: 'driving-blow' })))
    expect(full).toHaveLength(12)
    expect(full).toContainEqual(ANTIDOTE_HURT_ROW)
    expect(full).not.toContainEqual(WARMING_TONIC_BURN_ROW)
    expect(withAntidoteHurtRow([{ skillId: 'driving-blow' }])).toEqual([{ skillId: 'driving-blow' }])
    expect(withAntidoteHurtRow(withAntidoteHurtRow(rows)).filter((row) => row.skillId === 'antidote')).toHaveLength(2)
  })

  it('gives a new Mage the Antidote HP row in place of the Burn Tonic row', () => {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'mage' })
    if (!made.ok) throw new Error(made.reason)
    const rows = made.save.heroes[0]!.priorityRows
    expect(rows).toHaveLength(12)
    expect(rows).toContainEqual(ANTIDOTE_HURT_ROW)
    expect(rows).not.toContainEqual(WARMING_TONIC_BURN_ROW)
  })

  it('starts the Ward Charm rule on a telegraph while the hero is at 70% HP or less', () => {
    expect(WARD_CHARM_ROW.conditions).toEqual([
      { kind: 'telegraph', operator: 'present' },
      { kind: 'hpPercent', who: 'hero', operator: 'atMost', value: 70 },
    ])
    expect(DEFAULT_SUPPLY_ROWS).toContainEqual(WARD_CHARM_ROW)
    const [draft] = draftsFromRows([WARD_CHARM_ROW])
    expect(draft?.conditions.map((condition) => buildCondition(condition))).toEqual(WARD_CHARM_ROW.conditions)
    expect(summarizeRule(draft!, 'warrior')).toContain('70')
  })

  it('edits a hero status stacks condition without losing it', () => {
    const antidote = DEFAULT_SUPPLY_ROWS.find((row) => row.skillId === 'antidote')!
    const [draft] = draftsFromRows([antidote])
    expect(draft?.conditions).toEqual([{ type: 'heroStacks', operator: 'atLeast', value: '3', statusId: 'poison' }])
    expect(buildCondition(draft!.conditions[0]!)).toEqual(antidote.conditions?.[0])
    expect(describeCondition(antidote.conditions![0]!, 'warrior')).toBe('Hero poison stacks is at least 3')
  })

  it('fills the stash and packing for a save from before supplies', () => {
    const raw = JSON.parse(serializeSave(heroSave())) as { heroes: Record<string, unknown>[] }
    delete raw.heroes[0]!.packedSupplies
    delete (raw.heroes[0]!.purse as Record<string, unknown>).supplies
    const parsed = parseSave(JSON.stringify(raw))
    if (!parsed.ok) throw new Error(parsed.reason)
    expect(parsed.data.heroes[0]!.packedSupplies).toEqual([])
    expect(purseOf(parsed.data).supplies).toEqual({})
  })
})

describe('packing with steppers', () => {
  it('limits a saved pick to what the stash holds when the screen opens', () => {
    expect(clampToStash(['healing-draught', 'healing-draught', 'smoke-bomb', 'smoke-bomb'], { 'healing-draught': 1, antidote: 4 })).toEqual([
      'healing-draught',
      '',
      '',
      '',
    ])
  })

  const empty = ['', '', '', '']

  it('adds and removes one at a time, filling from the left', () => {
    let slots = stepPacked(empty, 'healing-draught', 1, 3)
    slots = stepPacked(slots, 'antidote', 1, 2)
    slots = stepPacked(slots, 'healing-draught', 1, 3)
    expect(slots).toEqual(['healing-draught', 'antidote', 'healing-draught', ''])
    expect(packedCounts(slots)).toEqual({ 'healing-draught': 2, antidote: 1 })
    expect(stepPacked(slots, 'healing-draught', -1, 3)).toEqual(['healing-draught', 'antidote', '', ''])
    expect(stepPacked(empty, 'antidote', -1, 3)).toEqual(empty)
  })

  it('stops at what the stash holds and at four slots', () => {
    expect(stepPacked(['antidote', '', '', ''], 'antidote', 1, 1)).toEqual(['antidote', '', '', ''])
    const full = ['healing-draught', 'healing-draught', 'healing-draught', 'healing-draught']
    expect(stepPacked(full, 'antidote', 1, 5)).toEqual(full)
  })
})

describe('brewing supplies', () => {
  it('turns a hero\'s own materials and a little gold into supplies, at once', () => {
    const stocked = updatePurse(heroSave(), { gold: 30, materials: { hide: 7, shard: 5, scrap: 3 } })
    const draught = ok(brewSupply(stocked, 'healing-draught', 2))
    expect(purseOf(draught)).toMatchObject({ gold: 20, materials: { hide: 1, shard: 5, scrap: 3 }, supplies: { 'healing-draught': 2 } })
    const charm = ok(brewSupply(draught, 'ward-charm'))
    expect(purseOf(charm)).toMatchObject({ gold: 12, materials: { hide: 1, shard: 2, scrap: 3 }, supplies: { 'healing-draught': 2, 'ward-charm': 1 } })
    const bomb = ok(brewSupply(charm, SMOKE_BOMB_ID))
    expect(purseOf(bomb).materials).toEqual({ hide: 1, shard: 2 })
    expect(parseSave(serializeSave(bomb)).ok).toBe(true)
  })

  it('refuses without the materials or the gold, and for something it cannot brew', () => {
    const poor = updatePurse(heroSave(), { gold: 1, materials: { hide: 3 } })
    expect(brewSupply(poor, 'healing-draught')).toEqual({ ok: false, reason: 'That costs 5 gold. You have 1.' })
    expect(brewSupply(updatePurse(poor, { gold: 50 }), 'antidote')).toEqual({ ok: false, reason: 'That needs 2 shard. You have 0.' })
    expect(brewSupply(poor, 'elixir')).toEqual({ ok: false, reason: 'The Potion Shop cannot brew that.' })
    expect(brewSupply(poor, 'antidote', 0)).toEqual({ ok: false, reason: 'Brew at least 1.' })
  })
})

describe('brew-only and locked supplies (stand-in supply)', () => {
  const standIn: SupplyDef = {
    id: 'stand-in',
    name: 'Stand-in',
    price: null,
    effect: 'Test only.',
    ruleUsed: false,
    brew: { materialId: 'hide', quantity: 1, gold: 1 },
    requires: { discoveryId: 'node:drowned-causeway' },
  }
  const table = supplyTable as { [id: string]: SupplyDef }

  function withStandIn(run: () => void): void {
    table[standIn.id] = standIn
    try {
      run()
    } finally {
      delete table[standIn.id]
    }
  }

  it('cannot be bought', () => {
    withStandIn(() => {
      const save = updatePurse(heroSave(), { gold: 100 })
      expect(buySupply(save, 'stand-in')).toEqual({ ok: false, reason: 'Greyhaven does not sell that. Brew it at the Potion Shop.' })
    })
  })

  it('cannot be brewed while locked, and can once the requirement is met', () => {
    withStandIn(() => {
      const save = updatePurse(heroSave(), { gold: 100, materials: { hide: 3 } })
      expect(supplyLock(save, 'stand-in')).toBe('Discover Drowned Causeway first.')
      expect(brewSupply(save, 'stand-in')).toEqual({ ok: false, reason: 'The Stand-in is locked. Discover Drowned Causeway first.' })
      const found = { ...save, account: { ...save.account, discoveries: [...save.account.discoveries, 'node:drowned-causeway'] } }
      expect(supplyLock(found, 'stand-in')).toBeNull()
      expect(purseOf(ok(brewSupply(found, 'stand-in'))).supplies['stand-in']).toBe(1)
    })
  })

  it('leaves supplies with no requirement open', () => {
    expect(supplyLock(heroSave(), 'healing-draught')).toBeNull()
  })
})

describe('crafted supplies in town and saves', () => {
  const stocked = () => updatePurse(heroSave(), { gold: 200, materials: { riftglass: 4 } })

  it('Greater Draught is brew only and locked until the Drowned Causeway is discovered', () => {
    expect(buySupply(stocked(), 'greater-draught')).toEqual({ ok: false, reason: 'Greyhaven does not sell that. Brew it at the Potion Shop.' })
    expect(brewSupply(stocked(), 'greater-draught')).toEqual({ ok: false, reason: 'The Greater Draught is locked. Discover Drowned Causeway first.' })
    const found = { ...stocked(), account: { ...stocked().account, discoveries: ['node:drowned-causeway'] } }
    const brewed = purseOf(ok(brewSupply(found, 'greater-draught', 2)))
    expect(brewed.supplies['greater-draught']).toBe(2)
    expect(brewed.materials.riftglass).toBeUndefined()
    expect(brewed.gold).toBe(200 - 20)
  })

  it('Riftglass Ward is locked until any hero has beaten the Tidebound Colossus', () => {
    expect(brewSupply(stocked(), 'riftglass-ward')).toEqual({ ok: false, reason: 'The Riftglass Ward is locked. Defeat Tidebound Colossus with any hero first.' })
    const base = stocked()
    const beaten = { ...base, heroes: base.heroes.map((hero) => ({ ...hero, defeatedEnemyIds: ['tidebound-colossus'] })) }
    expect(purseOf(ok(brewSupply(beaten, 'riftglass-ward'))).supplies['riftglass-ward']).toBe(1)
    const kept = { ...base, account: { ...base.account, discoveries: ['defeated:tidebound-colossus'] } }
    expect(purseOf(ok(brewSupply(kept, 'riftglass-ward'))).gold).toBe(188)
  })

  it('a save holding the crafted supplies in the stash and packed validates', () => {
    const save = updatePurse(heroSave(), { supplies: { 'greater-draught': 2, 'riftglass-ward': 1, 'warming-tonic': 3 } })
    const packedSave = packed(save, ['greater-draught', 'riftglass-ward', 'warming-tonic', ''])
    expect(() => assertSaveData(JSON.parse(serializeSave(packedSave)))).not.toThrow()
    expect(parseSave(serializeSave(packedSave)).ok).toBe(true)
  })
})
