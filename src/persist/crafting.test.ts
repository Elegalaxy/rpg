import { describe, expect, it } from 'vitest'

import { gameDefs } from '../content/scenarios.ts'
import { newItem } from '../content/items.ts'
import { createCombat } from '../sim/combat.ts'
import { ITEM_MODIFIERS, STARTING_MODIFIER_RECIPES } from '../sim/economy.ts'

import { selectedHero } from './character.ts'
import { CRAFT_MS, UPGRADE_MS, advanceCrafting, buyRecipe, recipePrice, recipesForSale, craftCheck, grantCraftingKit, proficiencyRank, qualityRange, queueCraft, queueUpgrade, craftGold, upgradeGold, upgradedQuality, upgradeCheck, pickMaterialText, recipeLock, requirementLock, upgradeCapFor, upgradeMaterialCost, planUpgradeAll, MATERIAL_QUALITY, spendFreeUpgrade, UPGRADE_QUALITY_POINTS, SOCKET_MATERIALS, materialTemper, rareMaterialsText, temperGrade } from './crafting.ts'
import { equipFromArchive, statsFor } from './equipment.ts'
import { blueprintForHero } from './expeditionSetup.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, serializeSave, type SaveData, purseOf, updatePurse } from './save.ts'

function stocked(level = 1): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  const save = grantCraftingKit(made.save)
  return {
    ...save,
    heroes: save.heroes.map((hero) => ({ ...hero, progress: { ...hero.progress, level } })),
  }
}

function ok(result: { ok: true; save: SaveData } | { ok: false; reason: string }): SaveData {
  if (!result.ok) throw new Error(result.reason)
  return result.save
}

function hero(save: SaveData) {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

const bow = { baseId: 'weapon-one-handed', itemLevel: 1, materialId: 'shard', modifierId: null }

function finish(save: SaveData): SaveData {
  return advanceCrafting(save, CRAFT_MS * 5).save
}

describe('proficiency and quality range', () => {
  it('ranks by the square root of experience, up to 10', () => {
    expect([0, 1, 3, 4, 9, 99, 100, 400].map(proficiencyRank)).toEqual([0, 1, 1, 2, 3, 9, 10, 10])
  })

  it('raises the minimum by one point per rank and never above the maximum', () => {
    expect(qualityRange('scrap', 0)).toEqual({ low: 0.9, high: 1.0 })
    expect(qualityRange('hide', 0)).toEqual({ low: 0.95, high: 1.05 })
    expect(qualityRange('shard', 0)).toEqual({ low: 1.0, high: 1.1 })
    expect(qualityRange('scrap', 4)?.low).toBeCloseTo(0.94, 10)
    expect(qualityRange('scrap', 10)).toEqual({ low: 1.0, high: 1.0 })
    expect(qualityRange('shard', 10)).toEqual({ low: 1.1, high: 1.1 })
    expect(qualityRange('iron', 3)).toBeNull()
  })

  it('charges 3 gold per item level for an upgrade, against 5 for a craft', () => {
    expect([1, 2, 10, 19].map(upgradeGold)).toEqual([3, 6, 30, 57])
    expect([1, 2, 10, 19].map(craftGold)).toEqual([5, 10, 50, 95])
  })
})

describe('queueing a craft', () => {
  it('takes 6 material and item level × 5 gold, and adds a 30 second job', () => {
    const save = stocked(4)
    const next = ok(queueCraft(save, 'hero-1', { ...bow, itemLevel: 3 }))
    expect(purseOf(next).materials.shard).toBe(24)
    expect(purseOf(next).gold).toBe(300 - 15)
    expect(purseOf(next).craftQueue).toHaveLength(1)
    expect(purseOf(next).craftQueue[0]).toMatchObject({ kind: 'craft', remainingMs: 30_000, seedIndex: 0, rank: 0 })
    expect(purseOf(next).craftCounter).toBe(1)
    expect(() => assertSaveData(next)).not.toThrow()
  })

  it('has no queue limit, and refuses too little material or gold and a level above the hero', () => {
    let save = stocked(2)
    for (let index = 0; index < 5; index += 1) save = ok(queueCraft(save, 'hero-1', { ...bow, materialId: 'scrap' }))
    expect(purseOf(save).craftQueue).toHaveLength(5)
    expect(() => assertSaveData(save)).not.toThrow()
    const poor = updatePurse(stocked(), { materials: { shard: 5 } })
    expect(queueCraft(poor, 'hero-1', bow)).toEqual({ ok: false, reason: 'That needs 6 shard. You have 5.' })
    const broke = updatePurse(stocked(), { gold: 4 })
    expect(queueCraft(broke, 'hero-1', bow)).toEqual({ ok: false, reason: 'That costs 5 gold. You have 4.' })
    expect(queueCraft(stocked(2), 'hero-1', { ...bow, itemLevel: 3 })).toEqual({
      ok: false,
      reason: 'Item level 3 needs hero level 3. This hero is level 2.',
    })
    expect(queueCraft(stocked(), 'hero-1', { ...bow, baseId: 'nothing' }).ok).toBe(false)
    expect(queueCraft(stocked(), 'hero-1', { ...bow, baseId: 'weapon-bow' })).toEqual({ ok: false, reason: 'Bow cannot be used by a warrior.' })
    expect(queueCraft(stocked(), 'hero-1', { ...bow, materialId: 'iron' }).ok).toBe(false)
    expect(queueCraft(stocked(), 'hero-1', { ...bow, itemLevel: 0 }).ok).toBe(false)
    expect(queueCraft(stocked(), 'nobody', bow).ok).toBe(false)
  })

  it('checks the modifier recipe and its level', () => {
    const fresh = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!fresh.ok) throw new Error(fresh.reason)
    const save = updatePurse(fresh.save, { gold: 100, materials: { shard: 20 } })
    expect(fresh.save.account.recipes).toEqual([...STARTING_MODIFIER_RECIPES])
    expect(craftCheck(save, hero(save), { ...bow, modifierId: 'keen' })).toBeNull()
    expect(craftCheck(save, hero(save), { ...bow, modifierId: 'nimble' })).toBe('You have not learned the Nimble recipe.')
    expect(craftCheck(save, hero(save), { ...bow, modifierId: 'bogus' })).toBe('Unknown modifier.')
    expect(craftCheck(save, hero(save), { ...bow, baseId: 'accessory-ring' })).toBe('Pick something to craft.')
    expect(craftCheck(save, hero(save), { ...bow, baseId: 'accessory-charm' })).toBe('Pick something to craft.')
    expect(craftCheck(save, hero(save), { ...bow, baseId: 'accessory-amulet' })).toBeNull()
    expect(craftCheck(save, hero(save), { ...bow, baseId: 'accessory-talisman' })).toBeNull()
    const learned = stocked(2)
    expect(craftCheck(learned, hero(learned), { ...bow, modifierId: 'nimble' })).toBe('Nimble needs level 3. This hero is level 2.')
    expect(craftCheck(stocked(3), hero(stocked(3)), { ...bow, modifierId: 'nimble' })).toBe('Nimble can only go on armor and accessories.')
    expect(craftCheck(stocked(3), hero(stocked(3)), { ...bow, baseId: 'armor-heavy-chest', modifierId: 'nimble' })).toBeNull()
    expect(Object.keys(ITEM_MODIFIERS)).toHaveLength(22)
  })

  it('is closed while an expedition runs', () => {
    const save = { ...stocked(), expedition: {} as never }
    expect(queueCraft(save, 'hero-1', bow)).toEqual({ ok: false, reason: 'Crafting is closed while an expedition is running.' })
    expect(advanceCrafting(ok(queueCraft(stocked(), 'hero-1', bow)), 0).finished).toEqual([])
  })
})

describe('crafting time', () => {
  it('advances only the first job, keeps the leftover time, and finishes in order', () => {
    let save = stocked()
    save = ok(queueCraft(save, 'hero-1', bow))
    save = ok(queueCraft(save, 'hero-1', { ...bow, baseId: 'weapon-two-handed' }))
    const half = advanceCrafting(save, 10_000)
    expect(half.finished).toEqual([])
    expect(purseOf(half.save).craftQueue.map((job) => job.remainingMs)).toEqual([20_000, 30_000])
    const first = advanceCrafting(half.save, 25_000)
    expect(first.finished).toHaveLength(1)
    expect(purseOf(first.save).craftQueue.map((job) => job.remainingMs)).toEqual([25_000])
    expect(purseOf(first.save).archive.map((item) => item.baseId)).toEqual(['weapon-one-handed'])
    const both = advanceCrafting(first.save, 25_000)
    expect(both.finished).toHaveLength(1)
    expect(purseOf(both.save).archive.map((item) => item.baseId)).toEqual(['weapon-one-handed', 'weapon-two-handed'])
    expect(purseOf(both.save).craftQueue).toEqual([])
    expect(advanceCrafting(both.save, 1000).finished).toEqual([])
    const one = advanceCrafting(save, 70_000)
    expect(one.finished).toHaveLength(2)
    expect(purseOf(one.save).craftQueue).toEqual([])
  })

  it('makes an item in the visible range with its modifier, and adds 1 experience', () => {
    const save = ok(queueCraft(stocked(), 'hero-1', { ...bow, materialId: 'hide', modifierId: 'keen' }))
    const done = finish(save)
    const item = purseOf(done).archive[0]!
    expect(item).toMatchObject({ id: 'craft-hero-1-1', baseId: 'weapon-one-handed', itemLevel: 1, modifiers: ['keen'], durability: 100 })
    expect(item.quality).toBeGreaterThanOrEqual(0.95)
    expect(item.quality).toBeLessThanOrEqual(1.05)
    expect(hero(done).craftXp).toBe(1)
    expect(() => assertSaveData(done)).not.toThrow()
    expect(parseSave(serializeSave(done)).ok).toBe(true)
  })

  it('rolls the same quality for the same seed, and favors the middle of the range', () => {
    const roll = (index: number) => {
      const base = ok(queueCraft(updatePurse(stocked(), { craftCounter: index }), 'hero-1', bow))
      return purseOf(finish(base)).archive[0]!.quality
    }
    expect(roll(7)).toBe(roll(7))
    const values = Array.from({ length: 300 }, (_, index) => roll(index))
    expect(Math.min(...values)).toBeGreaterThanOrEqual(1.0)
    expect(Math.max(...values)).toBeLessThanOrEqual(1.1)
    const middle = values.filter((value) => value >= 1.025 && value <= 1.075).length
    expect(middle / values.length).toBeGreaterThan(0.6)
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    expect(mean).toBeGreaterThan(1.04)
    expect(mean).toBeLessThan(1.06)
  })

  it('narrows the range as the hero gains rank, using the rank held when the job was queued', () => {
    let save = stocked()
    save = { ...save, heroes: save.heroes.map((h) => ({ ...h, craftXp: 100 })) }
    const queued = ok(queueCraft(save, 'hero-1', { ...bow, materialId: 'scrap' }))
    expect(purseOf(queued).craftQueue[0]).toMatchObject({ rank: 10 })
    expect(purseOf(finish(queued)).archive[0]!.quality).toBe(1)
    const lower = ok(queueCraft({ ...stocked(), heroes: stocked().heroes.map((h) => ({ ...h, craftXp: 25 })) }, 'hero-1', { ...bow, materialId: 'scrap' }))
    const quality = purseOf(finish(lower)).archive[0]!.quality
    expect(quality).toBeGreaterThanOrEqual(0.95)
    expect(quality).toBeLessThanOrEqual(1)
  })
})

describe('upgrades', () => {
  function withItem(level: number, counter: number): SaveData {
    const save = stocked(level + 3)
    return updatePurse(save, { craftCounter: counter, archive: [newItem('old', 'weapon-bow', level, 1.05)] })
  }

  it('holds the item while it works, charges 3 material and item level × 3 gold, and always adds 1 level', () => {
    for (let counter = 0; counter < 40; counter += 1) {
      const queued = ok(queueUpgrade(withItem(2, counter), 'hero-1', 'old', 'scrap'))
      expect(purseOf(queued).archive).toEqual([])
      expect(purseOf(queued).materials.scrap).toBe(27)
      expect(purseOf(queued).gold).toBe(300 - 6)
      expect(purseOf(queued).craftQueue[0]).toMatchObject({ kind: 'upgrade', materialId: 'scrap', remainingMs: UPGRADE_MS })
      expect(advanceCrafting(queued, UPGRADE_MS - 1).finished).toEqual([])
      const done = advanceCrafting(queued, UPGRADE_MS)
      const item = purseOf(done.save).archive[0]!
      expect(item).toEqual(newItem('old', 'weapon-bow', 3, 1.05))
      expect(done.finished[0]?.text).toMatch(/upgraded to item level 3/)
      expect(hero(done.save).craftXp).toBe(1)
    }
  })

  it('keeps a deep item upgrading, since there is no failure chance', () => {
    const queued = ok(queueUpgrade(withItem(16, 0), 'hero-1', 'old', 'shard'))
    expect(purseOf(queued).gold).toBe(300 - 48)
    expect(purseOf(advanceCrafting(queued, CRAFT_MS).save).archive[0]?.itemLevel).toBe(17)
  })

  it('refuses items above the hero or in the wrong place', () => {
    const save = withItem(2, 0)
    const capped = { ...save, heroes: save.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 2 } })) }
    expect(queueUpgrade(capped, 'hero-1', 'old', 'scrap')).toEqual({
      ok: false,
      reason: "This hero is level 2. An item cannot go above the hero's level.",
    })
    expect(queueUpgrade(save, 'hero-1', 'nothing', 'scrap')).toEqual({ ok: false, reason: 'That item is not in the archive or worn by this hero.' })
    expect(queueUpgrade(save, 'hero-1', 'old', 'iron').ok).toBe(false)
    let busy = save
    for (let index = 0; index < 4; index += 1) busy = ok(queueCraft(busy, 'hero-1', { ...bow, materialId: 'scrap' }))
    expect(queueUpgrade(busy, 'hero-1', 'old', 'scrap').ok).toBe(true)
  })
})

describe('chained upgrades and Queue all', () => {
  function chainSave(level = 6, itemLevel = 2): SaveData {
    return updatePurse(stocked(level), { gold: 1000, materials: { scrap: 40, shard: 40, hide: 40 }, archive: [newItem('old', 'weapon-bow', itemLevel, 1.05)] })
  }

  it('two chained jobs give the same item as two upgrades one after the other', () => {
    const chained = ok(queueUpgrade(ok(queueUpgrade(chainSave(), 'hero-1', 'old', 'hide')), 'hero-1', 'old', 'shard'))
    const queue = purseOf(chained).craftQueue
    expect(queue).toHaveLength(2)
    expect(queue[0]).toMatchObject({ kind: 'upgrade', chained: true })
    expect(queue[1]).toMatchObject({ kind: 'upgrade', item: { itemLevel: 3 } })
    expect(queue[1]).not.toHaveProperty('chained')
    expect(purseOf(chained).gold).toBe(1000 - upgradeGold(2) - upgradeGold(3))
    expect(() => assertSaveData(chained)).not.toThrow()
    expect(parseSave(serializeSave(chained)).ok).toBe(true)

    const first = advanceCrafting(chained, UPGRADE_MS)
    expect(purseOf(first.save).archive).toEqual([])
    expect(hero(first.save).craftXp).toBe(1)
    const both = advanceCrafting(first.save, UPGRADE_MS)
    const sequential = finish(ok(queueUpgrade(finish(ok(queueUpgrade(chainSave(), 'hero-1', 'old', 'hide'))), 'hero-1', 'old', 'shard')))
    expect(purseOf(both.save).archive).toEqual(purseOf(sequential).archive)
    expect(purseOf(both.save).archive[0]).toMatchObject({ itemLevel: 4 })
    expect(hero(both.save).craftXp).toBe(2)
  })

  it('refuses a chained upgrade that would pass the hero level, using the level it will have', () => {
    let save = chainSave(4, 2)
    save = ok(queueUpgrade(save, 'hero-1', 'old', 'scrap'))
    save = ok(queueUpgrade(save, 'hero-1', 'old', 'scrap'))
    expect(queueUpgrade(save, 'hero-1', 'old', 'scrap')).toEqual({
      ok: false,
      reason: "This hero is level 4. An item cannot go above the hero's level.",
    })
  })

  it('chains a worn item and returns it to its slot only at the end', () => {
    const base = updatePurse(stocked(6), { gold: 1000, materials: { scrap: 40 } })
    let save = ok(queueUpgrade(base, 'hero-1', 'hero-1-mainHand', 'scrap'))
    save = ok(queueUpgrade(save, 'hero-1', 'hero-1-mainHand', 'scrap'))
    expect(purseOf(save).craftQueue.map((job) => job.kind === 'upgrade' && job.slot)).toEqual(['mainHand', 'mainHand'])
    const middle = advanceCrafting(save, UPGRADE_MS).save
    expect(hero(middle).equipment.mainHand).toBeNull()
    const end = finish(save)
    expect(hero(end).equipment.mainHand?.itemLevel).toBe(hero(base).equipment.mainHand!.itemLevel + 2)
    expect(hero(end).purse.archive.some((item) => item.id === 'hero-1-mainHand')).toBe(false)
  })

  it('plans Queue all lowest level first and stops at the gold or material limit', () => {
    const base = updatePurse(stocked(4), { gold: 1000, materials: { scrap: 40 } })
    const wearer = hero(base)
    const plan = planUpgradeAll(base, wearer, 'scrap')
    expect(plan.jobs.length).toBeGreaterThan(0)
    const levels = plan.jobs.map((job) => job.fromLevel)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
    expect(plan.jobs.every((job) => job.toLevel === job.fromLevel + 1 && job.toLevel <= 4)).toBe(true)
    expect(plan.gold).toBe(plan.jobs.reduce((sum, job) => sum + upgradeGold(job.fromLevel), 0))
    expect(plan.material).toBe(plan.jobs.length * upgradeMaterialCost('scrap'))

    const fewMaterials = updatePurse(base, { materials: { scrap: 7 } })
    expect(planUpgradeAll(fewMaterials, hero(fewMaterials), 'scrap').jobs).toHaveLength(2)
    const noGold = updatePurse(base, { gold: 0 })
    expect(planUpgradeAll(noGold, hero(noGold), 'scrap').jobs).toEqual([])

    let queued = base
    for (const job of plan.jobs) queued = ok(queueUpgrade(queued, 'hero-1', job.itemId, 'scrap'))
    expect(purseOf(queued).craftQueue).toHaveLength(plan.jobs.length)
    expect(purseOf(queued).gold).toBe(1000 - plan.gold)
    expect(planUpgradeAll(queued, hero(queued), 'scrap').jobs).toEqual([])
    const done = advanceCrafting(queued, CRAFT_MS * plan.jobs.length).save
    for (const item of Object.values(hero(done).equipment)) if (item !== null) expect(item.itemLevel).toBeLessThanOrEqual(4)
  })

  it('loads an old save without the chained field and upgrades as before', () => {
    const queued = ok(queueUpgrade(chainSave(), 'hero-1', 'old', 'scrap'))
    const raw = JSON.parse(serializeSave(queued)) as { heroes: { purse: { craftQueue: Record<string, unknown>[] } }[] }
    expect(raw.heroes[0]!.purse.craftQueue[0]).not.toHaveProperty('chained')
    const parsed = parseSave(JSON.stringify(raw))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(purseOf(finish(parsed.data)).archive[0]).toMatchObject({ itemLevel: 3 })
    raw.heroes[0]!.purse.craftQueue[0]!.chained = 'yes'
    expect(parseSave(JSON.stringify(raw)).ok).toBe(false)
  })
})

describe('modifiers in play', () => {
  /** Scrap has temper grade 0, so these checks see the plain modifier numbers. */
  function crafted(modifierId: string, level: number, materialId = 'scrap'): SaveData {
    const queued = ok(queueCraft(stocked(level), 'hero-1', { ...bow, baseId: 'weapon-one-handed', itemLevel: 1, materialId, modifierId }))
    return finish(queued)
  }

  it('binds the craft material grade as slot 0 temper, and never writes a zero temper', () => {
    const plain = purseOf(crafted('keen', 1)).archive[0]!
    expect(plain).not.toHaveProperty('modifierTempers')
    expect(purseOf(crafted('keen', 1, 'cinderite')).archive[0]!.modifierTempers).toEqual([5])
    expect(purseOf(crafted('keen', 1, 'shard')).archive[0]!.modifierTempers).toEqual([2])
    expect(purseOf(finish(ok(queueCraft(stocked(1), 'hero-1', { ...bow, materialId: 'cinderite' })))).archive[0]).not.toHaveProperty('modifierTempers')
    // Hauler has no numbers to raise, so no temper is stored.
    expect(purseOf(finish(ok(queueCraft(stocked(4), 'hero-1', { ...bow, baseId: 'armor-heavy-chest', itemLevel: 4, materialId: 'cinderite', modifierId: 'hauler' })))).archive[0]).not.toHaveProperty('modifierTempers')
  })

  it('a tempered craft hits harder when worn: Keen with cinderite is +3.5 points', () => {
    const save = crafted('keen', 1, 'cinderite')
    const before = statsFor(hero(save))!
    const after = statsFor(hero(ok(equipFromArchive(save, 'hero-1', 'craft-hero-1-1'))))!
    expect(after.critChance - before.critChance).toBeCloseTo(0.035, 10)
  })

  it('adds a modifier bonus to the derived stats when the item is equipped', () => {
    const save = crafted('keen', 1)
    const before = statsFor(hero(save))!
    const equipped = ok(equipFromArchive(save, 'hero-1', 'craft-hero-1-1'))
    const after = statsFor(hero(equipped))!
    expect(after.critChance - before.critChance).toBeCloseTo(0.02, 10)
    const precise = ok(equipFromArchive(crafted('precise', 1), 'hero-1', 'craft-hero-1-1'))
    expect(statsFor(hero(precise))!.accuracy - before.accuracy).toBe(3)
  })

  it('reaches the fight, so a crafted weapon changes the next one (criterion 8)', () => {
    const save = ok(equipFromArchive(crafted('keen', 1), 'hero-1', 'craft-hero-1-1'))
    const plain = ok(equipFromArchive(updatePurse(save, { archive: [newItem('p', 'weapon-one-handed', 1)] }), 'hero-1', 'p'))
    const fight = (s: SaveData) => {
      const setup = blueprintForHero(hero(s), 'splintered-road').hero
      const defs = gameDefs()
      return createCombat({ hero: setup, enemies: [{ defId: 'fracture-shardling', slot: 0, level: 3 }] }, defs, 1).hero
    }
    expect(fight(save).critChance - fight(plain).critChance).toBeCloseTo(0.02, 10)
    expect(blueprintForHero(hero(save), 'splintered-road').hero.statBonuses).toEqual({ critChanceBonus: 0.02 })
  })

  it('adds modifiers on different items together and needs the level to wear them', () => {
    const quick = crafted('quick', 9)
    const low = { ...quick, heroes: quick.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 5 } })) }
    expect(equipFromArchive(low, 'hero-1', 'craft-hero-1-1')).toEqual({ ok: false, reason: 'Quick needs level 9. This hero is level 5.' })
    expect(equipFromArchive(quick, 'hero-1', 'craft-hero-1-1').ok).toBe(true)
    const both = ok(equipFromArchive(crafted('keen', 1), 'hero-1', 'craft-hero-1-1'))
    const keenOnRing = {
      ...both,
      heroes: both.heroes.map((h) => ({
        ...h,
        equipment: { ...h.equipment, accessory0: { ...h.equipment.accessory0!, modifiers: ['keen'] } },
      })),
    }
    const stats = statsFor(hero(keenOnRing))!
    const base = statsFor(hero(ok(equipFromArchive(crafted('precise', 1), 'hero-1', 'craft-hero-1-1'))))!
    expect(stats.critChance - base.critChance).toBeCloseTo(0.04, 10)
  })

  it('rejects an unknown modifier or a broken job in a save', () => {
    const save = ok(queueCraft(stocked(), 'hero-1', { ...bow, modifierId: 'keen' }))
    const raw = JSON.parse(serializeSave(save)) as { heroes: { purse: { craftQueue: Record<string, unknown>[] } }[] }
    raw.heroes[0]!.purse.craftQueue[0]!.modifierId = 'bogus'
    expect(parseSave(JSON.stringify(raw))).toMatchObject({ ok: false, reason: expect.stringMatching(/unknown modifier/) })
    raw.heroes[0]!.purse.craftQueue[0]!.modifierId = 'keen'
    raw.heroes[0]!.purse.craftQueue[0]!.kind = 'brew'
    expect(parseSave(JSON.stringify(raw))).toMatchObject({ ok: false })
    const again = JSON.parse(serializeSave(save)) as { heroes: { purse: { craftQueue: unknown[] } }[] }
    again.heroes[0]!.purse.craftQueue = [1, 2, 3, 4]
    expect(parseSave(JSON.stringify(again))).toMatchObject({ ok: false, reason: expect.stringMatching(/craft job/) })
  })
})

describe('worn items and recipes', () => {
  function levelled(): SaveData {
    const save = stocked(4)
    return { ...save, heroes: save.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 4 } })) }
  }

  it('upgrades a worn item, holding it away from its slot and returning it to the same slot', () => {
    let kept = false
    for (let counter = 0; counter < 40 && !kept; counter += 1) {
      const base = levelled()
      const start = updatePurse(base, { craftCounter: counter })
      const queued = ok(queueUpgrade(start, 'hero-1', 'hero-1-mainHand', 'scrap'))
      expect(hero(queued).equipment.mainHand).toBeNull()
      expect(purseOf(queued).craftQueue[0]).toMatchObject({ kind: 'upgrade', slot: 'mainHand' })
      const done = finish(queued)
      expect(hero(done).equipment.mainHand?.id).toBe('hero-1-mainHand')
      expect(purseOf(done).archive.some((item) => item.id === 'hero-1-mainHand')).toBe(false)
      expect(() => assertSaveData(queued)).not.toThrow()
      expect(parseSave(serializeSave(queued)).ok).toBe(true)
      kept = true
    }
    expect(kept).toBe(true)
  })

  it('returns a worn item to the archive when its slot was refilled meanwhile', () => {
    const queued = ok(queueUpgrade(levelled(), 'hero-1', 'hero-1-mainHand', 'scrap'))
    const refilled = { ...queued, heroes: queued.heroes.map((h) => ({ ...h, equipment: { ...h.equipment, mainHand: newItem('other', 'weapon-one-handed', 1) } })) }
    const done = finish(refilled)
    expect(hero(done).equipment.mainHand?.id).toBe('other')
    expect(purseOf(done).archive.some((item) => item.id === 'hero-1-mainHand')).toBe(true)
  })

  it('sells the unknown recipes for 25 gold per required level, once', () => {
    const base = levelled()
    const grown = { ...base, heroes: base.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 12 } })) }
    const save = { ...updatePurse(grown, { gold: 300 }), account: { ...base.account, recipes: [...STARTING_MODIFIER_RECIPES] } }
    expect(recipesForSale(save).map((entry) => entry.modifierId).sort()).toEqual(['bloodbound', 'devout', 'emberward', 'hallowed', 'hauler', 'ironbound', 'kindled', 'mending', 'nimble', 'piercing', 'quick', 'rending', 'ruthless', 'siphoning', 'stalwart', 'staunch', 'sturdy', 'swift', 'tempered', 'vicious'])
    expect(recipePrice('nimble')).toBe(75)
    expect(recipePrice('quick')).toBe(225)
    expect(recipePrice('vicious')).toBe(75)
    expect(recipePrice('hauler')).toBe(100)
    expect(recipePrice('sturdy')).toBe(150)
    const bought = ok(buyRecipe(save, 'nimble'))
    expect(bought.account.recipes).toContain('nimble')
    expect(purseOf(bought).gold).toBe(purseOf(save).gold - 75)
    expect(buyRecipe(bought, 'nimble')).toEqual({ ok: false, reason: 'You already know the Nimble recipe.' })
    const poor = updatePurse(save, { gold: 10 })
    expect(buyRecipe(poor, 'quick')).toEqual({ ok: false, reason: `The Quick recipe costs 225 gold. You have 10.` })
    expect(buyRecipe(save, 'bogus')).toEqual({ ok: false, reason: 'Unknown recipe.' })
  })

  it('refuses a recipe the selected hero is too low level to learn', () => {
    const base = levelled()
    const low = { ...updatePurse(base, { gold: 1000 }), account: { ...base.account, recipes: [...STARTING_MODIFIER_RECIPES] }, heroes: base.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 6 } })) }
    expect(buyRecipe(low, 'quick')).toEqual({ ok: false, reason: 'The Quick recipe needs level 9. This hero is level 6.' })
  })
})

describe('upgrade quality', () => {
  it('adds 0, 1, or 2 points by material and never passes 110%', () => {
    expect(upgradedQuality(1, 'scrap')).toBe(1)
    expect(upgradedQuality(1, 'hide')).toBeCloseTo(1.01)
    expect(upgradedQuality(1, 'shard')).toBeCloseTo(1.02)
    expect(upgradedQuality(1.09, 'shard')).toBe(1.1)
    expect(upgradedQuality(1.1, 'shard')).toBe(1.1)
    expect(upgradedQuality(0.95, 'unknown')).toBe(0.95)
  })
})

function upgradeCheckText(save: SaveData): string | null {
  const item = newItem('t-1', 'weapon-one-handed', 0)
  return upgradeCheck(save, hero(save), item, 'iron')
}

describe('riftglass', () => {
  it('is the best craft material: 102% to 112%, rank raises the minimum up to the maximum', () => {
    expect(qualityRange('riftglass', 0)).toEqual({ low: 1.02, high: 1.12 })
    expect(qualityRange('riftglass', 5)?.low).toBeCloseTo(1.07, 10)
    expect(qualityRange('riftglass', 10)?.low).toBeCloseTo(1.12, 10)
    expect(qualityRange('riftglass', 10)?.high).toBe(1.12)
    expect(Object.keys(MATERIAL_QUALITY)).toEqual(['scrap', 'hide', 'shard', 'witherbark', 'oathsteel', 'riftglass', 'duskiron', 'cinderite', 'bloodstone', 'rimesteel', 'gloamsilver', 'tollbrass', 'heartresin'])
  })

  it('adds 3 upgrade points up to 112%, while other materials keep 110% and never lower quality', () => {
    expect(UPGRADE_QUALITY_POINTS.riftglass).toBe(3)
    expect(upgradedQuality(1, 'riftglass')).toBeCloseTo(1.03)
    expect(upgradedQuality(1.1, 'riftglass')).toBe(1.12)
    expect(upgradedQuality(1.12, 'riftglass')).toBe(1.12)
    expect(upgradedQuality(1.115, 'shard')).toBe(1.115)
    expect(upgradedQuality(1.09, 'shard')).toBe(1.1)
    expect(upgradeCapFor('riftglass')).toBe(1.12)
    expect(upgradeCapFor('shard')).toBe(1.1)
  })

  it('lists every material in the pick-a-material message, from the table', () => {
    expect(pickMaterialText()).toBe('Pick scrap, hide, shard, witherbark, oathsteel, riftglass, duskiron, cinderite, bloodstone, rimesteel, gloamsilver, tollbrass, or heartresin.')
    const save = stocked()
    expect(craftCheck(save, hero(save), { ...bow, materialId: 'iron' })).toBe(pickMaterialText())
    expect(upgradeCheckText(save)).toBe(pickMaterialText())
  })

  it('crafts with riftglass, and a hero with none sees it as 0 and cannot craft', () => {
    const save = updatePurse(stocked(), { materials: { riftglass: 6 } })
    const done = finish(ok(queueCraft(save, 'hero-1', { ...bow, materialId: 'riftglass' })))
    const made = purseOf(done).archive.at(-1)
    expect(made?.quality).toBeGreaterThanOrEqual(1.02)
    expect(made?.quality).toBeLessThanOrEqual(1.12)
    const none = updatePurse(stocked(), { materials: { shard: 20 } })
    expect(purseOf(none).materials.riftglass ?? 0).toBe(0)
    expect(craftCheck(none, hero(none), { ...bow, materialId: 'riftglass' })).toBe('That needs 6 riftglass. You have 0.')
  })
})

describe('witherbark and oathsteel', () => {
  it('roll 99% to 109% and 101% to 111% before rank', () => {
    expect(qualityRange('witherbark', 0)).toEqual({ low: 0.99, high: 1.09 })
    expect(qualityRange('oathsteel', 0)).toEqual({ low: 1.01, high: 1.11 })
    expect(qualityRange('oathsteel', 10)?.high).toBe(1.11)
  })

  it('add 2 upgrade points with caps of 110% and 111%, and keep a higher quality', () => {
    expect(UPGRADE_QUALITY_POINTS.witherbark).toBe(2)
    expect(UPGRADE_QUALITY_POINTS.oathsteel).toBe(2)
    expect(upgradedQuality(1.09, 'oathsteel')).toBe(1.11)
    expect(upgradedQuality(1.11, 'oathsteel')).toBe(1.11)
    expect(upgradedQuality(1.09, 'witherbark')).toBe(1.1)
    expect(upgradedQuality(1.115, 'oathsteel')).toBe(1.115)
    expect(upgradeCapFor('witherbark')).toBe(1.1)
    expect(upgradeCapFor('oathsteel')).toBe(1.11)
  })

  it('charge 2 witherbark per upgrade and 3 of the others', () => {
    expect(upgradeMaterialCost('witherbark')).toBe(2)
    expect(['scrap', 'hide', 'shard', 'oathsteel', 'riftglass'].map(upgradeMaterialCost)).toEqual([3, 3, 3, 3, 3])
    const wood = ok(queueUpgrade(updatePurse(stocked(5), { craftCounter: 0, archive: [newItem('old', 'weapon-bow', 2, 1.05)] }), 'hero-1', 'old', 'witherbark'))
    expect(purseOf(wood).materials.witherbark).toBe(28)
    const steel = ok(queueUpgrade(updatePurse(stocked(5), { craftCounter: 0, archive: [newItem('old', 'weapon-bow', 2, 1.05)] }), 'hero-1', 'old', 'oathsteel'))
    expect(purseOf(steel).materials.oathsteel).toBe(27)
  })

  it('need 2 witherbark to upgrade and 6 to craft', () => {
    const base = stocked(5)
    const one = updatePurse(base, { materials: { witherbark: 1 }, craftCounter: 0, archive: [newItem('old', 'weapon-bow', 2, 1.05)] })
    const item = purseOf(one).archive[0]
    expect(upgradeCheck(one, hero(one), item, 'witherbark')).toBe('That needs 2 witherbark. You have 1.')
    expect(craftCheck(one, hero(one), { ...bow, materialId: 'oathsteel' })).toBe('That needs 6 oathsteel. You have 0.')
  })
})

describe('duskiron', () => {
  it('is the best craft material: 106% to 116%, rank raises the minimum up to the maximum', () => {
    expect(qualityRange('duskiron', 0)).toEqual({ low: 1.06, high: 1.16 })
    expect(qualityRange('duskiron', 5)?.low).toBeCloseTo(1.11, 10)
    expect(qualityRange('duskiron', 10)?.low).toBeCloseTo(1.16, 10)
    expect(qualityRange('duskiron', 10)?.high).toBe(1.16)
  })

  it('adds 4 upgrade points up to 116%, and costs 3 like most materials', () => {
    expect(UPGRADE_QUALITY_POINTS.duskiron).toBe(4)
    expect(upgradedQuality(1, 'duskiron')).toBeCloseTo(1.04)
    expect(upgradedQuality(1.14, 'duskiron')).toBe(1.16)
    expect(upgradedQuality(1.16, 'duskiron')).toBe(1.16)
    expect(upgradedQuality(1.17, 'duskiron')).toBe(1.17)
    expect(upgradeCapFor('duskiron')).toBe(1.16)
    expect(upgradeMaterialCost('duskiron')).toBe(3)
  })

  it('crafts with duskiron, and a hero with none sees it as 0 and cannot craft', () => {
    const save = updatePurse(stocked(), { materials: { duskiron: 6 } })
    const done = finish(ok(queueCraft(save, 'hero-1', { ...bow, materialId: 'duskiron' })))
    const made = purseOf(done).archive.at(-1)
    expect(made?.quality).toBeGreaterThanOrEqual(1.06)
    expect(made?.quality).toBeLessThanOrEqual(1.16)
    const none = updatePurse(stocked(), { materials: { shard: 20 } })
    expect(purseOf(none).materials.duskiron ?? 0).toBe(0)
    expect(craftCheck(none, hero(none), { ...bow, materialId: 'duskiron' })).toBe('That needs 6 duskiron. You have 0.')
  })
})

describe('cinderite', () => {
  it('is the best craft material: 110% to 120%, rank raises the minimum up to the maximum', () => {
    expect(qualityRange('cinderite', 0)).toEqual({ low: 1.1, high: 1.2 })
    expect(qualityRange('cinderite', 5)?.low).toBeCloseTo(1.15, 10)
    expect(qualityRange('cinderite', 10)?.low).toBeCloseTo(1.2, 10)
    expect(qualityRange('cinderite', 10)?.high).toBe(1.2)
  })

  it('adds 5 upgrade points up to 120%, and costs 3 like most materials', () => {
    expect(UPGRADE_QUALITY_POINTS.cinderite).toBe(5)
    expect(upgradedQuality(1, 'cinderite')).toBeCloseTo(1.05)
    expect(upgradedQuality(1.17, 'cinderite')).toBe(1.2)
    expect(upgradedQuality(1.2, 'cinderite')).toBe(1.2)
    expect(upgradedQuality(1.21, 'cinderite')).toBe(1.21)
    expect(upgradeCapFor('cinderite')).toBe(1.2)
    expect(upgradeMaterialCost('cinderite')).toBe(3)
  })

  it('crafts with cinderite, and a hero with none sees it as 0 and cannot craft', () => {
    const save = updatePurse(stocked(), { materials: { cinderite: 6 } })
    const done = finish(ok(queueCraft(save, 'hero-1', { ...bow, materialId: 'cinderite' })))
    const made = purseOf(done).archive.at(-1)
    expect(made?.quality).toBeGreaterThanOrEqual(1.1)
    expect(made?.quality).toBeLessThanOrEqual(1.2)
    const none = updatePurse(stocked(), { materials: { shard: 20 } })
    expect(purseOf(none).materials.cinderite ?? 0).toBe(0)
    expect(craftCheck(none, hero(none), { ...bow, materialId: 'cinderite' })).toBe('That needs 6 cinderite. You have 0.')
  })
})

describe('bloodstone', () => {
  it('is the best craft material: 114% to 124%, rank raises the minimum up to the maximum', () => {
    expect(qualityRange('bloodstone', 0)).toEqual({ low: 1.14, high: 1.24 })
    expect(qualityRange('bloodstone', 5)?.low).toBeCloseTo(1.19, 10)
    expect(qualityRange('bloodstone', 10)?.low).toBeCloseTo(1.24, 10)
    expect(qualityRange('bloodstone', 10)?.high).toBe(1.24)
  })

  it('adds 6 upgrade points up to 124%, and costs 3 like most materials', () => {
    expect(UPGRADE_QUALITY_POINTS.bloodstone).toBe(6)
    expect(upgradedQuality(1, 'bloodstone')).toBeCloseTo(1.06)
    expect(upgradedQuality(1.2, 'bloodstone')).toBe(1.24)
    expect(upgradedQuality(1.24, 'bloodstone')).toBe(1.24)
    expect(upgradedQuality(1.25, 'bloodstone')).toBe(1.25)
    expect(upgradeCapFor('bloodstone')).toBe(1.24)
    expect(upgradeMaterialCost('bloodstone')).toBe(3)
  })

  it('binds temper 5, never 6, so the save still validates', () => {
    expect(materialTemper('bloodstone')).toBe(5)
    expect(materialTemper('cinderite')).toBe(5)
    expect(materialTemper('shard')).toBe(2)
    expect(temperGrade('keen', 'bloodstone')).toBe(5)
    expect(temperGrade('hauler', 'bloodstone')).toBe(0)
    const save = updatePurse(stocked(1), { materials: { bloodstone: 6 } })
    const done = finish(ok(queueCraft(save, 'hero-1', { ...bow, baseId: 'weapon-one-handed', itemLevel: 1, materialId: 'bloodstone', modifierId: 'keen' })))
    expect(purseOf(done).archive.at(-1)?.modifierTempers).toEqual([5])
    expect(purseOf(done).archive.at(-1)?.quality).toBeGreaterThanOrEqual(1.14)
    expect(purseOf(done).archive.at(-1)?.quality).toBeLessThanOrEqual(1.24)
  })

  it('opens sockets and names every rare material in the reason', () => {
    expect(SOCKET_MATERIALS).toContain('bloodstone')
    expect(rareMaterialsText()).toBe('riftglass, duskiron, cinderite, bloodstone, rimesteel, gloamsilver, tollbrass or heartresin')
  })

  it('a hero with none sees it as 0 and cannot craft', () => {
    const none = updatePurse(stocked(), { materials: { shard: 20 } })
    expect(craftCheck(none, hero(none), { ...bow, materialId: 'bloodstone' })).toBe('That needs 6 bloodstone. You have 0.')
  })
})

describe('rimesteel', () => {
  it('is the best craft material: 118% to 128%, rank raises the minimum up to the maximum', () => {
    expect(qualityRange('rimesteel', 0)).toEqual({ low: 1.18, high: 1.28 })
    expect(qualityRange('rimesteel', 5)?.low).toBeCloseTo(1.23, 10)
    expect(qualityRange('rimesteel', 10)?.low).toBeCloseTo(1.28, 10)
    expect(qualityRange('rimesteel', 10)?.high).toBe(1.28)
  })

  it('adds 7 upgrade points up to 128%, and costs 3 like most materials', () => {
    expect(UPGRADE_QUALITY_POINTS.rimesteel).toBe(7)
    expect(upgradedQuality(1, 'rimesteel')).toBeCloseTo(1.07)
    expect(upgradedQuality(1.24, 'rimesteel')).toBe(1.28)
    expect(upgradedQuality(1.28, 'rimesteel')).toBe(1.28)
    expect(upgradedQuality(1.29, 'rimesteel')).toBe(1.29)
    expect(upgradeCapFor('rimesteel')).toBe(1.28)
    expect(upgradeMaterialCost('rimesteel')).toBe(3)
  })

  it('binds temper 5, never 7, and opens sockets', () => {
    expect(materialTemper('rimesteel')).toBe(5)
    expect(temperGrade('keen', 'rimesteel')).toBe(5)
    expect(temperGrade('hauler', 'rimesteel')).toBe(0)
    expect(SOCKET_MATERIALS).toContain('rimesteel')
    const save = updatePurse(stocked(1), { materials: { rimesteel: 6 } })
    const done = finish(ok(queueCraft(save, 'hero-1', { ...bow, baseId: 'weapon-one-handed', itemLevel: 1, materialId: 'rimesteel', modifierId: 'keen' })))
    expect(purseOf(done).archive.at(-1)?.modifierTempers).toEqual([5])
    expect(purseOf(done).archive.at(-1)?.quality).toBeGreaterThanOrEqual(1.18)
    expect(purseOf(done).archive.at(-1)?.quality).toBeLessThanOrEqual(1.28)
  })
})

describe('gated recipes', () => {
  function withGold(level: number, discoveries: string[] = [], defeated: string[] = []): SaveData {
    const base = stocked()
    const grown = {
      ...base,
      account: { ...base.account, recipes: [...STARTING_MODIFIER_RECIPES], discoveries: [...base.account.discoveries, ...discoveries] },
      heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: defeated, progress: { ...h.progress, level } })),
    }
    return updatePurse(grown, { gold: 5000 })
  }

  it('prices the three at 400, 450 and 500 gold', () => {
    expect([recipePrice('hallowed'), recipePrice('rending'), recipePrice('siphoning')]).toEqual([400, 450, 500])
  })

  it('locks Hallowed and Rending until the Causeway is discovered, with the reason shown', () => {
    const save = withGold(25)
    const rows = recipesForSale(save)
    expect(rows.find((row) => row.modifierId === 'hallowed')?.locked).toBe('Discover Drowned Causeway first.')
    expect(rows.find((row) => row.modifierId === 'nimble')?.locked).toBeNull()
    expect(buyRecipe(save, 'hallowed')).toEqual({ ok: false, reason: 'The Hallowed recipe is locked. Discover Drowned Causeway first.' })
    const found = withGold(25, ['node:drowned-causeway'])
    expect(recipeLock(found, 'rending')).toBeNull()
    expect(ok(buyRecipe(found, 'rending')).account.recipes).toContain('rending')
    expect(purseOf(ok(buyRecipe(found, 'hallowed'))).gold).toBe(5000 - 400)
  })

  it('locks Siphoning until any hero has defeated the Tidebound Colossus', () => {
    const save = withGold(25, ['node:drowned-causeway'])
    expect(buyRecipe(save, 'siphoning')).toEqual({ ok: false, reason: 'The Siphoning recipe is locked. Defeat Tidebound Colossus with any hero first.' })
    expect(ok(buyRecipe(withGold(25, ['node:drowned-causeway'], ['tidebound-colossus']), 'siphoning')).account.recipes).toContain('siphoning')
    const kept = withGold(25, ['node:drowned-causeway', 'defeated:tidebound-colossus'])
    expect(recipeLock(kept, 'siphoning')).toBeNull()
  })

  it('requirementLock is open with no requirement and explains discovery and defeat locks', () => {
    const save = withGold(25)
    expect(requirementLock(save, undefined)).toBeNull()
    expect(requirementLock(save, { discoveryId: 'node:drowned-causeway' })).toBe('Discover Drowned Causeway first.')
    expect(requirementLock(save, { enemyId: 'tidebound-colossus' })).toBe('Defeat Tidebound Colossus with any hero first.')
  })

  it('still needs the hero level once unlocked', () => {
    const save = withGold(15, ['node:drowned-causeway'])
    expect(buyRecipe(save, 'hallowed')).toEqual({ ok: false, reason: 'The Hallowed recipe needs level 16. This hero is level 15.' })
  })
})

describe('Rift Hollows recipes', () => {
  function withGold(level: number, discoveries: string[] = [], defeated: string[] = []): SaveData {
    const base = stocked()
    const grown = {
      ...base,
      account: { ...base.account, recipes: [...STARTING_MODIFIER_RECIPES], discoveries: [...base.account.discoveries, ...discoveries] },
      heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: defeated, progress: { ...h.progress, level } })),
    }
    return updatePurse(grown, { gold: 5000 })
  }

  it('prices the three at 550, 550 and 650 gold', () => {
    expect([recipePrice('stalwart'), recipePrice('devout'), recipePrice('bloodbound')]).toEqual([550, 550, 650])
  })

  it('locks Stalwart and Devout until the Hollows are discovered, with the reason shown', () => {
    const save = withGold(28)
    const rows = recipesForSale(save)
    expect(rows.find((row) => row.modifierId === 'stalwart')?.locked).toBe('Discover Rift Hollows first.')
    expect(rows.find((row) => row.modifierId === 'devout')?.locked).toBe('Discover Rift Hollows first.')
    expect(buyRecipe(save, 'stalwart')).toEqual({ ok: false, reason: 'The Stalwart recipe is locked. Discover Rift Hollows first.' })
    const found = withGold(28, ['node:rift-hollows'])
    expect(recipeLock(found, 'devout')).toBeNull()
    expect(purseOf(ok(buyRecipe(found, 'stalwart'))).gold).toBe(5000 - 550)
    expect(ok(buyRecipe(found, 'devout')).account.recipes).toContain('devout')
  })

  it('locks Bloodbound until any hero has defeated the Hollowmaw Reaver', () => {
    const save = withGold(28, ['node:rift-hollows'])
    expect(buyRecipe(save, 'bloodbound')).toEqual({ ok: false, reason: 'The Bloodbound recipe is locked. Defeat Hollowmaw Reaver with any hero first.' })
    const bought = ok(buyRecipe(withGold(28, ['node:rift-hollows'], ['hollowmaw-reaver']), 'bloodbound'))
    expect(bought.account.recipes).toContain('bloodbound')
    expect(purseOf(bought).gold).toBe(5000 - 650)
    expect(recipeLock(withGold(28, [], []), 'bloodbound')).toBe('Defeat Hollowmaw Reaver with any hero first.')
    expect(recipeLock(withGold(28, ['defeated:hollowmaw-reaver']), 'bloodbound')).toBeNull()
  })

  it('still needs the hero level once unlocked', () => {
    const save = withGold(21, ['node:rift-hollows'])
    expect(buyRecipe(save, 'stalwart')).toEqual({ ok: false, reason: 'The Stalwart recipe needs level 22. This hero is level 21.' })
    const mid = withGold(23, ['node:rift-hollows'], ['hollowmaw-reaver'])
    expect(buyRecipe(mid, 'bloodbound')).toEqual({ ok: false, reason: 'The Bloodbound recipe needs level 24. This hero is level 23.' })
  })
})

describe('Cinder Scar recipes', () => {
  function withGold(level: number, discoveries: string[] = [], defeated: string[] = []): SaveData {
    const base = stocked()
    const grown = {
      ...base,
      account: { ...base.account, recipes: [...STARTING_MODIFIER_RECIPES], discoveries: [...base.account.discoveries, ...discoveries] },
      heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: defeated, progress: { ...h.progress, level } })),
    }
    return updatePurse(grown, { gold: 5000 })
  }

  it('prices the three at 700, 700 and 800 gold', () => {
    expect([recipePrice('emberward'), recipePrice('tempered'), recipePrice('kindled')]).toEqual([700, 700, 800])
  })

  it('locks Emberward and Tempered until the Cinder Scar is discovered, with the reason shown', () => {
    const save = withGold(34)
    const rows = recipesForSale(save)
    expect(rows.find((row) => row.modifierId === 'emberward')?.locked).toBe('Discover Cinder Scar first.')
    expect(rows.find((row) => row.modifierId === 'tempered')?.locked).toBe('Discover Cinder Scar first.')
    expect(buyRecipe(save, 'emberward')).toEqual({ ok: false, reason: 'The Emberward recipe is locked. Discover Cinder Scar first.' })
    const found = withGold(34, ['node:cinder-scar'])
    expect(recipeLock(found, 'tempered')).toBeNull()
    expect(purseOf(ok(buyRecipe(found, 'emberward'))).gold).toBe(5000 - 700)
    expect(ok(buyRecipe(found, 'tempered')).account.recipes).toContain('tempered')
  })

  it('locks Swift behind the Briar Matriarch while Staunch, Ruthless and Ironbound stay on the Tyrant', () => {
    const tyrantOnly = withGold(40, ['node:cinder-scar', 'node:bloodthorn-barrens'], ['emberwrought-tyrant'])
    expect(buyRecipe(tyrantOnly, 'swift')).toEqual({ ok: false, reason: 'The Swift recipe is locked. Defeat Briar Matriarch with any hero first.' })
    expect(recipeLock(tyrantOnly, 'staunch')).toBeNull()
    expect(recipeLock(tyrantOnly, 'ruthless')).toBeNull()
    expect(recipeLock(tyrantOnly, 'ironbound')).toBeNull()
    const matriarch = withGold(40, ['node:bloodthorn-barrens'], ['briar-matriarch'])
    expect(recipeLock(matriarch, 'swift')).toBeNull()
    expect(purseOf(ok(buyRecipe(matriarch, 'swift'))).gold).toBe(5000 - 1000)
    expect(recipeLock(withGold(40, ['defeated:briar-matriarch']), 'swift')).toBeNull()
  })

  it('keeps a learned Swift recipe learned', () => {
    const base = withGold(40, [], [])
    const learned = { ...base, account: { ...base.account, recipes: [...base.account.recipes, 'swift'] } }
    expect(recipesForSale(learned).some((row) => row.modifierId === 'swift')).toBe(false)
  })

  it('locks Kindled until any hero has defeated the Emberwrought Tyrant', () => {
    const save = withGold(34, ['node:cinder-scar'])
    expect(buyRecipe(save, 'kindled')).toEqual({ ok: false, reason: 'The Kindled recipe is locked. Defeat Emberwrought Tyrant with any hero first.' })
    const bought = ok(buyRecipe(withGold(34, ['node:cinder-scar'], ['emberwrought-tyrant']), 'kindled'))
    expect(bought.account.recipes).toContain('kindled')
    expect(purseOf(bought).gold).toBe(5000 - 800)
    expect(recipeLock(withGold(34, ['defeated:emberwrought-tyrant']), 'kindled')).toBeNull()
  })

  it('still needs the hero level once unlocked', () => {
    const save = withGold(27, ['node:cinder-scar'])
    expect(buyRecipe(save, 'emberward')).toEqual({ ok: false, reason: 'The Emberward recipe needs level 28. This hero is level 27.' })
    const mid = withGold(29, ['node:cinder-scar'], ['emberwrought-tyrant'])
    expect(buyRecipe(mid, 'kindled')).toEqual({ ok: false, reason: 'The Kindled recipe needs level 30. This hero is level 29.' })
  })
})

describe('free upgrades (Step 13.24)', () => {
  const heirloomBow = (extra: Partial<ReturnType<typeof newItem>> = {}) => ({ ...newItem('bow', 'weapon-bow', 12), modifiers: ['keen'], ...extra })
  function tokened(level: number, item: ReturnType<typeof newItem>, tokens = 1): SaveData {
    const base = updatePurse(stocked(level), { archive: [item], gold: 0, materials: {} })
    return { ...base, heroes: base.heroes.map((hero) => ({ ...hero, freeUpgrades: tokens })) }
  }

  it('opens a socket for nothing, keeps quality, ranks, tempers and heirloom, and takes one token', () => {
    const item = heirloomBow({ quality: 1.07, modifierRanks: [2], modifierTempers: [3], heirloom: { heroId: 'hero-1', cap: 12 } })
    const result = ok(spendFreeUpgrade(tokened(10, item, 2), 'hero-1', 'bow', { kind: 'socket' }))
    const hero = selectedHero(result)!
    const after = hero.purse.archive[0]!
    expect(after).toEqual({ ...item, socketed: true })
    expect(hero.freeUpgrades).toBe(1)
    expect(hero.purse.gold).toBe(0)
    expect(hero.purse.craftQueue).toHaveLength(0)
    expect(hero.craftXp).toBe(selectedHero(tokened(10, item))!.craftXp)
  })

  it('opens a socket on a worn item in place', () => {
    const save = tokened(10, { ...newItem('bow', 'weapon-one-handed', 10), modifiers: ['keen'] })
    const worn = ok(equipFromArchive(save, 'hero-1', 'bow'))
    const hero = { ...selectedHero(worn)!, freeUpgrades: 1 }
    const result = ok(spendFreeUpgrade({ ...worn, heroes: [hero] }, 'hero-1', 'bow', { kind: 'socket' }))
    expect(selectedHero(result)!.equipment.mainHand?.socketed).toBe(true)
  })

  it('ranks a modifier I to II and leaves the temper', () => {
    const item = heirloomBow({ modifierTempers: [4] })
    const hero = selectedHero(ok(spendFreeUpgrade(tokened(17, item), 'hero-1', 'bow', { kind: 'rank', index: 0 })))!
    expect(hero.purse.archive[0]!.modifierRanks).toEqual([2])
    expect(hero.purse.archive[0]!.modifierTempers).toEqual([4])
    expect(hero.freeUpgrades).toBe(0)
  })

  it('refuses II to III, and every other bad case', () => {
    expect(spendFreeUpgrade(tokened(17, heirloomBow({ modifierRanks: [2] })), 'hero-1', 'bow', { kind: 'rank', index: 0 })).toEqual({ ok: false, reason: 'A free upgrade ranks up to II only.' })
    expect(spendFreeUpgrade(tokened(10, heirloomBow(), 0), 'hero-1', 'bow', { kind: 'socket' }).ok).toBe(false)
    expect(spendFreeUpgrade(tokened(9, heirloomBow()), 'hero-1', 'bow', { kind: 'socket' }).ok).toBe(false)
    expect(spendFreeUpgrade(tokened(10, heirloomBow({ socketed: true })), 'hero-1', 'bow', { kind: 'socket' }).ok).toBe(false)
    expect(spendFreeUpgrade(tokened(10, heirloomBow()), 'hero-1', 'missing', { kind: 'socket' }).ok).toBe(false)
    const running = { ...tokened(10, heirloomBow()), expedition: {} as never }
    expect(spendFreeUpgrade(running, 'hero-1', 'bow', { kind: 'socket' })).toEqual({ ok: false, reason: 'Crafting is closed while an expedition is running.' })
  })

  it('refuses an item held by a queued job', () => {
    const save = tokened(17, heirloomBow())
    const queued = ok(queueUpgrade(updatePurse(save, { gold: 5000, materials: { scrap: 20 } }), 'hero-1', 'bow', 'scrap'))
    const withToken = { ...queued, heroes: queued.heroes.map((hero) => ({ ...hero, freeUpgrades: 1 })) }
    expect(spendFreeUpgrade(withToken, 'hero-1', 'bow', { kind: 'socket' }).ok).toBe(false)
  })
})

describe('gloamsilver', () => {
  it('crafts at 122% to 132%, upgrades by 8 up to 132% and binds temper 5', () => {
    expect(qualityRange('gloamsilver', 0)).toEqual({ low: 1.22, high: 1.32 })
    expect(UPGRADE_QUALITY_POINTS.gloamsilver).toBe(8)
    expect(upgradedQuality(1.2, 'gloamsilver')).toBeCloseTo(1.28)
    expect(upgradedQuality(1.3, 'gloamsilver')).toBe(1.32)
    expect(materialTemper('gloamsilver')).toBe(5)
    expect(SOCKET_MATERIALS).toContain('gloamsilver')
  })
})

describe('tollbrass', () => {
  it('crafts at 126% to 136%, upgrades by 9 up to 136% for 3 units and binds temper 5', () => {
    expect(qualityRange('tollbrass', 0)).toEqual({ low: 1.26, high: 1.36 })
    expect(UPGRADE_QUALITY_POINTS.tollbrass).toBe(9)
    expect(upgradedQuality(1.25, 'tollbrass')).toBeCloseTo(1.34)
    expect(upgradedQuality(1.34, 'tollbrass')).toBe(1.36)
    expect(materialTemper('tollbrass')).toBe(5)
    expect(SOCKET_MATERIALS).toContain('tollbrass')
  })
})
