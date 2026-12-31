import { describe, expect, it } from 'vitest'
import { dealsIn, placeTable } from '../content/places.ts'

import { encounters, toExpeditionEncounter } from '../content/encounters.ts'
import { gameDefs } from '../content/scenarios.ts'
import { newItem } from '../content/items.ts'
import { BUYABLE_MATERIALS, MATERIAL_BUY_PRICE, MATERIAL_SELL_PRICE, itemBuyPrice, itemSellPrice, repairCost, shopStock } from '../content/shop.ts'
import { stepExpedition } from '../sim/expedition.ts'

import { selectedHero } from './character.ts'
import { startExpedition } from './expeditionSetup.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, type SaveData, purseOf, updatePurse } from './save.ts'
import { reincarnate } from './reincarnation.ts'
import { buyItem, payDebt, repairAll, repairAllCost, repairOne, sellItem, sellMaterial, sellPriceFor, wearGear, buyMaterial } from './town.ts'
import { beginExpedition, settleExpedition } from './world.ts'

function heroSave(gold = 0): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return updatePurse(made.save, { gold })
}

function hero(save: SaveData) {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

function ok(result: { ok: true; save: SaveData } | { ok: false; reason: string }): SaveData {
  if (!result.ok) throw new Error(result.reason)
  return result.save
}

describe('prices', () => {
  it('follows the decided formulas', () => {
    expect(MATERIAL_SELL_PRICE).toEqual({ shard: 3, hide: 3, scrap: 2, witherbark: 4, oathsteel: 4, riftglass: 5, duskiron: 8, cinderite: 10, bloodstone: 12, rimesteel: 14, gloamsilver: 16, tollbrass: 18, heartresin: 20 })
    expect(itemSellPrice(newItem('a', 'weapon-bow', 1))).toBe(5)
    expect(itemSellPrice(newItem('a', 'weapon-bow', 3, 1.1))).toBe(17)
    expect(itemSellPrice(newItem('a', 'weapon-bow', 1, 0.9))).toBe(5)
    expect(itemSellPrice(newItem('a', 'weapon-bow', 5, 0.9))).toBe(23)
    expect(itemBuyPrice(1)).toBe(10)
    expect(itemBuyPrice(20)).toBe(200)
    const worn = (level: number, durability: number) => ({ ...newItem('r', 'weapon-bow', level), durability })
    expect(repairCost(worn(1, 100))).toBe(0)
    expect(repairCost(worn(1, 10))).toBe(14)
    expect(repairCost(worn(20, 90))).toBe(11)
    expect(repairCost(worn(5, 0))).toBe(35)
    expect(shopStock(7).every((entry) => entry.price === 70 && entry.itemLevel === 7)).toBe(true)
    expect(shopStock(1).map((entry) => entry.baseId)).toContain('weapon-two-handed')
  })
})

describe('selling and buying', () => {
  it('sells materials one at a time or all, and keeps the account valid', () => {
    const save = updatePurse(heroSave(), { materials: { shard: 4, scrap: 3 } })
    const one = ok(sellMaterial(save, 'shard', 1))
    expect(purseOf(one).gold).toBe(3)
    expect(purseOf(one).materials).toEqual({ shard: 3, scrap: 3 })
    const all = ok(sellMaterial(one, 'scrap', 3))
    expect(purseOf(all).gold).toBe(9)
    expect(purseOf(all).materials).toEqual({ shard: 3 })
    expect(() => assertSaveData(all)).not.toThrow()
    expect(sellMaterial(save, 'shard', 5)).toEqual({ ok: false, reason: 'You only have 4 shard.' })
    expect(sellMaterial(save, 'iron', 1)).toEqual({ ok: false, reason: 'Greyhaven does not buy that.' })
    const glass = ok(sellMaterial(updatePurse(heroSave(), { materials: { riftglass: 3 } }), 'riftglass', 2))
    expect(purseOf(glass).gold).toBe(10)
    expect(purseOf(glass).materials).toEqual({ riftglass: 1 })
    const ore = ok(sellMaterial(updatePurse(heroSave(), { materials: { duskiron: 3 } }), 'duskiron', 2))
    expect(purseOf(ore).gold).toBe(16)
    expect(purseOf(ore).materials).toEqual({ duskiron: 1 })
    const cinders = ok(sellMaterial(updatePurse(heroSave(), { materials: { cinderite: 3 } }), 'cinderite', 2))
    expect(purseOf(cinders).gold).toBe(20)
    expect(purseOf(cinders).materials).toEqual({ cinderite: 1 })
    for (const id of ['witherbark', 'oathsteel']) {
      const sold = ok(sellMaterial(updatePurse(heroSave(), { materials: { [id]: 3 } }), id, 2))
      expect(purseOf(sold).gold).toBe(8)
      expect(purseOf(sold).materials).toEqual({ [id]: 1 })
    }
    expect(sellMaterial(save, 'shard', 0).ok).toBe(false)
    expect(sellMaterial(save, 'shard', 1.5).ok).toBe(false)
  })

  it('sells only archive items', () => {
    const item = newItem('x', 'weapon-bow', 3, 1.1)
    const save = updatePurse(heroSave(), { archive: [item] })
    const sold = ok(sellItem(save, 'x'))
    expect(purseOf(sold).gold).toBe(17)
    expect(purseOf(sold).archive).toEqual([])
    const worn = ok(sellItem(save, 'hero-1-mainHand'))
    expect(selectedHero(worn)?.equipment.mainHand).toBeNull()
    expect(purseOf(worn).gold).toBeGreaterThan(purseOf(save).gold)
    expect(sellItem(save, 'nothing')).toEqual({ ok: false, reason: 'That item is not in the archive or worn by the selected hero.' })
  })

  it('buys a base item at the hero level and 100% quality into the archive', () => {
    const save = heroSave(25)
    const boughtResult = buyItem(save, 'hero-1', 'weapon-one-handed')
    expect(boughtResult.ok).toBe(true)
    if (!boughtResult.ok) throw new Error(boughtResult.reason)
    expect(boughtResult.itemId).toBe('shop-1')
    const bought = boughtResult.save
    expect(purseOf(bought).gold).toBe(15)
    expect(purseOf(bought).archive[0]).toMatchObject({ id: boughtResult.itemId, baseId: 'weapon-one-handed', itemLevel: 1, quality: 1, durability: 100 })
    const again = ok(buyItem(bought, 'hero-1', 'offhand-shield'))
    expect(purseOf(again).archive.map((item) => item.id)).toEqual(['shop-1', 'shop-2'])
    expect(buyItem(save, 'hero-1', 'nothing')).toEqual({ ok: false, reason: 'Greyhaven does not sell that.' })
    expect(buyItem(save, 'hero-1', 'accessory-ring')).toEqual({ ok: false, reason: 'Greyhaven does not sell that.' })
    expect(buyItem(save, 'hero-1', 'accessory-charm')).toEqual({ ok: false, reason: 'Greyhaven does not sell that.' })
    expect(buyItem(save, 'hero-1', 'accessory-amulet').ok).toBe(true)
    expect(buyItem(save, 'hero-1', 'accessory-talisman').ok).toBe(true)
    expect(buyItem(heroSave(9), 'hero-1', 'weapon-one-handed')).toEqual({ ok: false, reason: 'That costs 10 gold. You have 9.' })
    expect(buyItem(save, 'hero-1', 'weapon-bow')).toEqual({ ok: false, reason: 'Bow cannot be used by a warrior.' })
    expect(buyItem(save, 'nobody', 'weapon-one-handed').ok).toBe(false)
    expect(() => assertSaveData(again)).not.toThrow()
  })
})

describe('repair', () => {
  it('repairs one item, equipped or in the archive, for the formula cost', () => {
    const worn = wearGear(heroSave(100), 'hero-1')
    expect(hero(worn).equipment.mainHand?.durability).toBe(70)
    expect(repairAllCost(hero(worn))).toBe(8 * repairCost({ ...newItem('r', 'weapon-bow', 1), durability: 70 }))
    const one = ok(repairOne(worn, 'hero-1-mainHand'))
    expect(hero(one).equipment.mainHand?.durability).toBe(100)
    expect(purseOf(one).gold).toBe(100 - 5)
    const stored = updatePurse(worn, { gold: 300, archive: [{ ...newItem('old', 'weapon-bow', 20), durability: 0 }] })
    const fixed = ok(repairOne(stored, 'old'))
    expect(purseOf(fixed).archive[0]?.durability).toBe(100)
    expect(purseOf(fixed).gold).toBe(300 - 110)
  })

  it('refuses a repair it cannot afford, an undamaged item, and an unknown item', () => {
    const worn = wearGear(heroSave(2), 'hero-1')
    expect(repairOne(worn, 'hero-1-mainHand')).toEqual({ ok: false, reason: 'Repair costs 5 gold. You have 2.' })
    expect(repairOne(heroSave(50), 'hero-1-mainHand')).toEqual({ ok: false, reason: 'That item is not damaged.' })
    expect(repairOne(worn, 'ghost')).toEqual({ ok: false, reason: 'That item is not here.' })
  })

  it('repairs everything equipped, or nothing when the gold is short', () => {
    const worn = wearGear(heroSave(100), 'hero-1')
    const cost = repairAllCost(hero(worn))
    expect(cost).toBe(40)
    const repaired = ok(repairAll(worn, 'hero-1'))
    expect(purseOf(repaired).gold).toBe(100 - cost)
    expect(Object.values(hero(repaired).equipment).every((item) => item?.durability === 100)).toBe(true)
    expect(repairAll(updatePurse(worn, { gold: cost - 1 }), 'hero-1')).toEqual({
      ok: false,
      reason: `Repairing everything costs ${cost} gold. You have ${cost - 1}.`,
    })
    expect(repairAll(heroSave(100), 'hero-1')).toEqual({ ok: false, reason: 'Nothing equipped is damaged.' })
  })

  it('repairs only the items one shop deals in when asked', () => {
    const worn = wearGear(heroSave(100), 'hero-1')
    const weapons = (item: { baseId: string }) => dealsIn(placeTable.weaponsmith, item.baseId)
    const cost = repairAllCost(hero(worn), weapons)
    expect(cost).toBeGreaterThan(0)
    expect(cost).toBeLessThan(repairAllCost(hero(worn)))
    const repaired = ok(repairAll(worn, 'hero-1', weapons))
    expect(purseOf(repaired).gold).toBe(100 - cost)
    for (const item of Object.values(hero(repaired).equipment)) {
      if (item !== null) expect(item.durability === 100).toBe(weapons(item))
    }
  })
})

describe('debt', () => {
  const indebted = (debt: number, gold: number): SaveData => (updatePurse(heroSave(gold), { debt }))

  it('pays any amount up to what is owed and held', () => {
    const part = ok(payDebt(indebted(25, 100), 10))
    expect(purseOf(part)).toMatchObject({ debt: 15, gold: 90 })
    expect(purseOf(ok(payDebt(part, 15)))).toMatchObject({ debt: 0, gold: 75 })
    expect(purseOf(ok(payDebt(indebted(25, 100), 26)))).toMatchObject({ debt: 0, gold: 75 })
    expect(payDebt(indebted(25, 5), 6)).toEqual({ ok: false, reason: 'You have 5 gold.' })
    expect(payDebt(indebted(0, 5), 1)).toEqual({ ok: false, reason: 'You owe nothing.' })
    expect(payDebt(indebted(25, 100), 0).ok).toBe(false)
    expect(payDebt(indebted(25, 100), 1.5).ok).toBe(false)
  })
})

describe('gold on the road', () => {
  it('gives each enemy level × 2 gold, and level × 3 to an elite or the boss', () => {
    const gold = (id: string) => toExpeditionEncounter(encounters[id]!).enemies.map((enemy) => enemy.gold)
    expect(gold('shardling-pair')).toEqual([6, 6])
    expect(gold('wolf-pair')).toEqual([12, 12])
    expect(gold('rootmaw-stalker')).toEqual([42])
    expect(gold('echo-knight')).toEqual([48])
    expect(gold('fractured-warden')).toEqual([60])
  })

  it('carries the chosen gold, earns gold from a won fight, and brings it home', () => {
    let won = false
    for (let seed = 1; seed < 40 && !won; seed += 1) {
      const save = ok(beginExpedition(heroSave(100), 'splintered-road', seed))
      expect(purseOf(save).gold).toBe(0)
      const run = save.expedition!
      expect(run.carriedGold).toBe(25)
      expect(run.depositedGold).toBe(75)
      const defs = gameDefs()
      let guard = 0
      while (run.history.length === 0 && run.outcome === 'ongoing' && guard < 100_000) {
        stepExpedition(run, defs)
        guard += 1
      }
      if (run.history[0]?.outcome !== 'victory') continue
      won = true
      expect(run.carriedGold).toBe(25 + 12)
      run.returning = true
      run.outcome = 'returned'
      const settled = settleExpedition(save)
      expect(purseOf(settled).gold).toBe(75 + 25 + 12)
      expect(purseOf(settled).debt).toBe(0)
    }
    expect(won).toBe(true)
  })

  it('carries at most the gold the account holds, and keeps a defeat from touching deposited gold', () => {
    const poor = ok(beginExpedition(heroSave(10), 'splintered-road', 1))
    expect(poor.expedition?.carriedGold).toBe(10)
    expect(poor.expedition?.depositedGold).toBe(0)
    const save = ok(beginExpedition(heroSave(100), 'splintered-road', 1))
    const run = save.expedition!
    run.outcome = 'defeat'
    run.carriedGold = 0
    run.debt = 15
    run.history = [{ index: 0, encounterId: 'shardling-pair', seed: 1, outcome: 'defeat', durationMs: 1 }]
    const settled = settleExpedition(save)
    expect(purseOf(settled).gold).toBe(75)
    expect(purseOf(settled).debt).toBe(15)
    expect(() => assertSaveData(settled)).not.toThrow()
    const withDebt = ok(payDebt(updatePurse(settled, { gold: 20 }), 15))
    expect(purseOf(withDebt)).toMatchObject({ gold: 5, debt: 0 })
  })

  it('closes the town while an expedition runs', () => {
    const save = updatePurse(heroSave(100), { materials: { shard: 2 } })
    const running = { ...save, expedition: startExpedition(hero(save), 'splintered-road', 1) }
    const shut = { ok: false, reason: 'Town services are closed while an expedition is running.' }
    expect(sellMaterial(running, 'shard', 1)).toEqual(shut)
    expect(buyItem(running, 'hero-1', 'weapon-bow')).toEqual(shut)
    expect(repairOne(running, 'hero-1-mainHand')).toEqual(shut)
    expect(payDebt(running, 1)).toEqual(shut)
  })
})

describe('buying materials at the Trading Post', () => {
  it('prices common materials at five times the sell price, always above it', () => {
    expect(MATERIAL_BUY_PRICE).toEqual({ scrap: 10, hide: 15, shard: 15, witherbark: 20, oathsteel: 20 })
    for (const id of BUYABLE_MATERIALS) expect(MATERIAL_BUY_PRICE[id]).toBeGreaterThan(MATERIAL_SELL_PRICE[id] ?? Infinity)
  })

  it('spends the exact gold and adds the materials', () => {
    const save = updatePurse(heroSave(500), { materials: { shard: 2 } })
    const bought = ok(buyMaterial(save, 'shard', 10))
    expect(purseOf(bought).gold).toBe(500 - 150)
    expect(purseOf(bought).materials).toEqual({ shard: 12 })
    const fresh = ok(buyMaterial(save, 'scrap', 1))
    expect(purseOf(fresh).gold).toBe(490)
    expect(purseOf(fresh).materials).toEqual({ shard: 2, scrap: 1 })
  })

  it('refuses rare or unknown materials, bad quantities and short gold', () => {
    const save = heroSave(100)
    for (const id of ['riftglass', 'duskiron', 'cinderite', 'bloodstone', 'rimesteel', 'gloamsilver', 'tollbrass', 'nonsense']) expect(buyMaterial(save, id, 1).ok).toBe(false)
    expect(buyMaterial(save, 'scrap', 0).ok).toBe(false)
    expect(buyMaterial(save, 'scrap', 1.5).ok).toBe(false)
    const short = buyMaterial(save, 'scrap', 11)
    expect(short.ok).toBe(false)
    if (!short.ok) expect(short.reason).toBe('That costs 110 gold. You have 100.')
    expect(buyMaterial(newSave(), 'scrap', 1).ok).toBe(false)
  })

  it('is closed during an expedition', () => {
    const save = heroSave(500)
    const running = { ...save, expedition: startExpedition(hero(save), 'splintered-road', 1) }
    expect(buyMaterial(running, 'scrap', 1)).toEqual({ ok: false, reason: 'Town services are closed while an expedition is running.' })
  })
})

describe('earlier-life gear (Step 13.31)', () => {
  function armed(gold: number, stockpile = 0): SaveData {
    const base = heroSave(gold)
    return { ...base, heroes: base.heroes.map((h) => ({ ...h, bossLossThisLife: true, purchases: { ...h.purchases, stockpile } })) }
  }

  it('sells earlier-life items at the carried share and prunes the id when sold', () => {
    const item = newItem('old-1', 'weapon-bow', 10, 1)
    const fresh = newItem('new-1', 'weapon-bow', 10, 1)
    const next = ok(reincarnate(updatePurse(armed(0), { archive: [item] }), 'hero-1', null))
    const withNew = updatePurse(next, { archive: [...purseOf(next).archive, fresh] })
    expect(hero(withNew).pastLifeItemIds).toContain('old-1')
    expect(sellPriceFor(hero(withNew), item)).toBe(Math.floor((itemSellPrice(item) * 20) / 100))
    expect(sellPriceFor(hero(withNew), fresh)).toBe(itemSellPrice(fresh))
    const sold = ok(sellItem(withNew, 'old-1'))
    expect(purseOf(sold).gold).toBe(purseOf(withNew).gold + 10)
    expect(hero(sold).pastLifeItemIds).not.toContain('old-1')
    // A new item that reuses the id sells in full.
    const reused = updatePurse(sold, { archive: [...purseOf(sold).archive, newItem('old-1', 'weapon-bow', 10, 1)] })
    expect(sellPriceFor(hero(reused), purseOf(reused).archive.find((entry) => entry.id === 'old-1')!)).toBe(itemSellPrice(item))
  })

  it('follows Stockpile for the sell share', () => {
    const item = newItem('old-1', 'weapon-bow', 10, 1)
    const base = armed(0, 3)
    const flagged = { ...base, heroes: base.heroes.map((h) => ({ ...h, pastLifeItemIds: ['old-1'] })) }
    expect(sellPriceFor(hero(flagged), item)).toBe(Math.floor(itemSellPrice(item) / 2))
  })

  it('cannot launder gold: buy shop gear, reincarnate and sell it all, and end with no more than the share of the gold', () => {
    for (const stockpile of [0, 1, 2, 3]) {
      const percent = [20, 30, 40, 50][stockpile]!
      let save = armed(2000, stockpile)
      for (let count = 0; count < 500; count += 1) {
        const bought = buyItem(save, 'hero-1', 'weapon-one-handed')
        if (!bought.ok) break
        save = bought.save
      }
      expect(purseOf(save).archive.length).toBeGreaterThan(100)
      save = ok(reincarnate(save, 'hero-1', null))
      for (const item of [...purseOf(save).archive]) {
        const sold = sellItem(save, item.id)
        if (sold.ok) save = sold.save
      }
      expect(purseOf(save).gold).toBeLessThanOrEqual(Math.floor((2000 * percent) / 100))
    }
  })
})
