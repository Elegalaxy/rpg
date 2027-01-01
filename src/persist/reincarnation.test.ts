import { describe, expect, it } from 'vitest'

import { newItem } from '../content/items.ts'
import { racialStartingAttributes } from '../content/heroes.ts'
import { gameDefs } from '../content/scenarios.ts'
import { classWebs } from '../content/webs/index.ts'
import { legacyFromProgress, awardXp, xpFromEnemies, createProgress } from '../sim/progression.ts'
import { stepExpedition } from '../sim/expedition.ts'
import { cumulativeXpToReachLevel } from '../sim/stats.ts'

import { selectedHero } from './character.ts'
import { DEEP_POCKETS_COST } from './bag.ts'
import { collectContract } from './contracts.ts'
import { equipFromArchive } from './equipment.ts'
import { startExpedition } from './expeditionSetup.ts'
import { createHero } from './roster.ts'
import {
  ATTRIBUTE_SEED_COST,
  HEAD_START_COSTS,
  HEAD_START_LEVELS,
  FIFTH_SLOT_COST,
  SECOND_HEIRLOOM_COST,
  SKILL_SEED_COSTS,
  bonusesDue,
  buyPurchase,
  claimHeirloom,
  claimableItems,
  freeHeirloomSlots,
  headStartCost,
  headStartLevel,
  heirloomAllowance,
  heirloomLevel,
  legacyPreview,
  masteryRank,
  masteryXpFactor,
  nextLifePreview,
  LEGACY_ZONES,
  recallNeed,
  recallTarget,
  recallXp,
  reincarnate,
  reincarnationBlock,
  scaleHeirlooms,
  stageNextLife,
  type PlannedPurchase,
} from './reincarnation.ts'
import { assertSaveData, newSave, parseSave, serializeSave, type SaveData, type SavedHero, purseOf, updatePurse } from './save.ts'
import { outcomeStats, outcomeSummary, settleExpedition } from './world.ts'

function heroSave(race: 'human' | 'elf' = 'human'): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race, classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return made.save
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

/** A hero deep into a life, who has lost to a boss, ready to reincarnate. */
function veteran(): SaveData {
  const save = heroSave()
  const progress = awardXp(
    { ...hero(save).progress, allocatedNodeIds: ['warrior-driving-blow'], unspentSkillPoints: 2, unspentAttributePoints: 4 },
    1000,
  )
  const purse = {
    ...save.heroes[0]!.purse,
    gold: 77,
    materials: { shard: 5 },
    contracts: [{ contractId: 'cull-the-pack', progress: 2 }],
    archive: [newItem('spare', 'weapon-bow', 1, 1.07)],
  }
  const withWork: SaveData = {
    ...save,
    account: {
      ...save.account,
      recipes: ['keen', 'precise', 'nimble'],
      discoveries: [...save.account.discoveries, 'node:withered-grove'],
    },
    heroes: save.heroes.map((h) => ({
      ...h,
      purse,
      progress,
      craftXp: 9,
      bossLossThisLife: true,
      echoRank: 2,
      fightRank: 1,
      defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'fractured-warden'],
      clearedNodeIds: ['splintered-road', 'withered-grove'],
      priorityRows: [{ skillId: 'cleave' }],
      ruleStacks: [{ id: 'stack-1', name: 'Pack', when: [], rows: [{ skillId: 'cleave' }] }],
    })),
  }
  return withWork
}

describe('eligibility and currency', () => {
  it('needs a boss faced this life and no running expedition', () => {
    const fresh = heroSave()
    expect(reincarnationBlock(fresh, hero(fresh))).toMatch(/Face a boss first/)
    expect(reincarnate(fresh, 'hero-1', null).ok).toBe(false)
    const lost = veteran()
    expect(reincarnationBlock(lost, hero(lost))).toBeNull()
    const running = { ...lost, expedition: startExpedition(hero(lost), 'splintered-road', 1) }
    expect(reincarnationBlock(running, hero(running))).toBe('Finish the expedition first.')
    expect(reincarnate(lost, 'nobody', null)).toEqual({ ok: false, reason: 'That hero is not on the roster.' })
  })

  it('converts level and XP: 2 x (level - 1) plus a fifth-step share of the XP into the level', () => {
    const at = (level: number, xp: number) => legacyFromProgress({ ...createProgress('human', racialStartingAttributes.human), level, xp })
    expect(at(1, 0)).toBe(0)
    expect(at(1, 49)).toBe(4)
    expect(at(5, 0)).toBe(8)
    expect(at(20, 0)).toBe(38)
    expect(legacyFromProgress(hero(veteran()).progress)).toBeGreaterThan(0)
  })

  it('pays each milestone bonus once, the first time the hero reaches it', () => {
    const lost = veteran()
    const due = bonusesDue(hero(lost))
    expect(due.map((bonus) => [bonus.id, bonus.amount])).toEqual([
      ['elite:rootmaw-stalker', 3],
      ['elite:echo-knight', 3],
      ['boss:fractured-warden', 20],
      ['rank:1', 5],
      ['rank:2', 5],
    ])
    const preview = legacyPreview(hero(lost))
    expect(preview.total).toBe(preview.fromLevel + 36)
    const first = ok(reincarnate(lost, 'hero-1', null))
    expect(hero(first).legacy).toBe(preview.total)
    expect(hero(first).claimedBonuses).toEqual(['elite:rootmaw-stalker', 'elite:echo-knight', 'boss:fractured-warden', 'rank:1', 'rank:2'])
    const again = {
      ...first,
      heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true, defeatedEnemyIds: ['echo-knight'], echoRank: 3 })),
    }
    expect(bonusesDue(hero(again)).map((bonus) => bonus.id)).toEqual(['rank:3'])
    // Rank 3 is a milestone: 15 Legacy instead of 5.
    expect(bonusesDue(hero(again)).map((bonus) => bonus.amount)).toEqual([15])
  })
})

describe('what reincarnation resets', () => {
  const after = () => ok(reincarnate(veteran(), 'hero-1', null))

  it('resets level, XP, attributes, the skill web, and points', () => {
    const next = hero(after())
    expect(next.progress.level).toBe(1)
    expect(next.progress.xp).toBe(0)
    expect(next.progress.attributes).toEqual(racialStartingAttributes.human)
    expect(next.progress.allocatedNodeIds).toEqual([])
    expect(next.progress.unspentAttributePoints).toBe(0)
    expect(next.progress.unspentSkillPoints).toBe(0)
    expect(next.progress.learnedSkillIds).toEqual([...classWebs.warrior.startingSkillIds])
    expect(next.progress.loadout).toEqual([...classWebs.warrior.startingSkillIds])
    // Step 13.37: the combat setup is kept, not reset.
    expect(next.priorityRows).toEqual([{ skillId: 'cleave' }])
    expect(next.ruleStacks).toEqual([{ id: 'stack-1', name: 'Pack', when: [], rows: [{ skillId: 'cleave' }] }])
    expect(next.pastLoadouts).toEqual([[...classWebs.warrior.startingSkillIds]])
    expect(next.pastLoadout).toBeUndefined()
    // Cleave is not a starting skill, so the kept rules that use it wait.
    expect(next.waitingSkillIds).toEqual(['cleave'])
  })

  it('resets personal world gates, Echo ranks, the boss loss flag, and the account contracts', () => {
    const save = after()
    const next = hero(save)
    expect(next.defeatedEnemyIds).toEqual([])
    expect(next.clearedNodeIds).toEqual([])
    expect([next.echoRank, next.fightRank, next.bossLossThisLife]).toEqual([0, 0, false])
    expect(purseOf(save).contracts).toEqual([])
  })

  it('keeps mastery, purchases, Legacy, discoveries, recipes, crafting experience, a share of gold and materials, and the archive', () => {
    const before = veteran()
    const save = ok(reincarnate(before, 'hero-1', null))
    const next = hero(save)
    expect(next.lives).toBe(1)
    expect(masteryRank(next)).toBe(1)
    expect(next.purchases).toEqual(hero(before).purchases)
    expect(next.legacy).toBeGreaterThan(0)
    expect(save.account.discoveries).toEqual(before.account.discoveries)
    expect(save.account.recipes).toEqual(['keen', 'precise', 'nimble'])
    expect(next.craftXp).toBe(9)
    expect(purseOf(save).gold).toBe(15)
    expect(purseOf(save).materials).toEqual({ shard: 1 })
    expect(purseOf(save).archive.find((item) => item.id === 'spare')).toEqual(purseOf(before).archive[0])
    expect(next.vow).toBe(hero(before).vow)
    expect(next.name).toBe('Ash')
  })

  it('archives all worn gear and gives fresh starter gear with new ids', () => {
    const before = veteran()
    const save = ok(reincarnate(before, 'hero-1', null))
    const worn = Object.values(hero(before).equipment).map((item) => item!.id)
    const archived = purseOf(save).archive.map((item) => item.id)
    for (const id of worn) expect(archived).toContain(id)
    const fresh = Object.values(hero(save).equipment).map((item) => item!.id)
    expect(new Set(fresh).size).toBe(8)
    for (const id of fresh) expect(worn).not.toContain(id)
    expect(fresh[0]).toBe('hero-1-L1-mainHand')
    const wornDown = {
      ...before,
      heroes: before.heroes.map((h) => ({
        ...h,
        equipment: { ...h.equipment, mainHand: { ...h.equipment.mainHand!, durability: 12 } },
        purse: { ...h.purse, archive: h.purse.archive.map((item) => ({ ...item, durability: 3 })) },
      })),
    }
    const restored = ok(reincarnate(wornDown, 'hero-1', null))
    for (const item of Object.values(hero(restored).equipment)) expect(item?.durability).toBe(item?.maxDurability)
    for (const item of purseOf(restored).archive) expect(item.durability).toBe(item.maxDurability)
    expect(() => assertSaveData(save)).not.toThrow()
    expect(parseSave(serializeSave(save)).ok).toBe(true)
    const twice = ok(reincarnate({ ...save, heroes: save.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }, 'hero-1', null))
    expect(Object.values(hero(twice).equipment)[0]!.id).toBe('hero-1-L2-mainHand')
    expect(() => assertSaveData(twice)).not.toThrow()
  })

  it('opens the first-reincarnation slot once', () => {
    const save = after()
    expect(save.account.milestones).toContain('first-reincarnation')
    expect(save.account.slots).toBe(3)
    const second = ok(reincarnate({ ...save, heroes: save.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }, 'hero-1', null))
    expect(second.account.slots).toBe(3)
  })
})

describe('the heirloom', () => {
  it('flags the chosen item for its hero, caps it at the level it had, and scales it to level 1', () => {
    const lost = veteran()
    const strong = { ...lost, heroes: lost.heroes.map((h) => ({ ...h, equipment: { ...h.equipment, mainHand: { ...h.equipment.mainHand!, itemLevel: 1, quality: 1.08 } } })) }
    const level7 = updatePurse(strong, { archive: [newItem('blade', 'weapon-one-handed', 7, 1.09)] })
    const next = ok(reincarnate(level7, 'hero-1', 'blade'))
    const blade = hero(next).equipment.mainHand!
    expect(blade.id).toBe('blade')
    expect(blade.heirloom).toEqual({ heroId: 'hero-1', cap: 7 })
    expect(blade.itemLevel).toBe(1)
    expect(blade.quality).toBe(1.09)
  })

  it('grows with the hero up to its cap, and no further', () => {
    const lost = veteran()
    const level7 = updatePurse(lost, { archive: [newItem('blade', 'weapon-one-handed', 7, 1.09)] })
    let save = ok(reincarnate(level7, 'hero-1', 'blade'))
    const at = (level: number) => {
      save = { ...save, heroes: save.heroes.map((h) => ({ ...h, progress: { ...h.progress, level } })) }
      save = scaleHeirlooms(save, 'hero-1')
      return hero(save).equipment.mainHand!.itemLevel
    }
    expect([at(1), at(4), at(7), at(12)]).toEqual([1, 4, 7, 7])
    expect(heirloomLevel(newItem('x', 'weapon-bow', 9), 3)).toBe(3)
    expect(heirloomLevel({ ...newItem('x', 'weapon-bow', 1), heirloom: { heroId: 'h', cap: 6 } }, 20)).toBe(6)
  })

  it('can be equipped by its hero at the scaled level, and by no one else', () => {
    const lost = veteran()
    const save = ok(reincarnate(updatePurse(lost, { archive: [newItem('blade', 'weapon-one-handed', 7)] }), 'hero-1', 'blade'))
    expect(hero(save).equipment.mainHand?.id).toBe('blade')
    expect(hero(save).equipment.mainHand?.itemLevel).toBe(1)
    expect(hero(save).equipment.mainHand?.durability).toBe(100)
    const other = createHero(save, { name: 'Cinder', race: 'elf', classId: 'mage' })
    if (!other.ok) throw new Error(other.reason)
    const shared = { ...other.save, account: { ...other.save.account, slots: 3 } }
    expect(equipFromArchive(shared, 'hero-2', 'blade')).toEqual({ ok: false, reason: 'That item is not in the archive.' })
  })

  it('keeps one heirloom, or two with the Second Heirloom, and releases an older one at its cap', () => {
    const lost = veteran()
    const first = ok(reincarnate(updatePurse(lost, { archive: [newItem('a', 'weapon-bow', 5)] }), 'hero-1', 'a'))
    const stocked = updatePurse(first, { archive: [...purseOf(first).archive, newItem('b', 'weapon-dagger', 6)] })
    const armed = { ...stocked, heroes: stocked.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    const one = ok(reincarnate(armed, 'hero-1', 'b'))
    const flagged = (save: SaveData) => {
      const worn = Object.values(hero(save).equipment).flatMap((item) => (item?.heirloom === undefined ? [] : [item]))
      return [...purseOf(save).archive.filter((item) => item.heirloom !== undefined), ...worn].map((item) => item.id).sort()
    }
    expect(flagged(one)).toEqual(['b'])
    expect(purseOf(one).archive.find((item) => item.id === 'a')).toMatchObject({ itemLevel: 5 })
    expect(purseOf(one).archive.find((item) => item.id === 'a')?.heirloom).toBeUndefined()
    const second = { ...armed, heroes: armed.heroes.map((h) => ({ ...h, purchases: { ...h.purchases, secondHeirloom: true } })) }
    expect(flagged(ok(reincarnate(second, 'hero-1', 'b')))).toEqual(['a', 'b'])
    const both = ok(reincarnate(updatePurse(second, { archive: [...purseOf(second).archive, newItem('c', 'weapon-one-handed', 4)] }), 'hero-1', ['b', 'c']))
    expect(flagged(both)).toEqual(['b', 'c'])
    expect(reincarnate(second, 'hero-1', ['b', 'c', 'a'])).toEqual({ ok: false, reason: 'You can keep 2 heirlooms.' })
    expect(reincarnate(lost, 'hero-1', 'nothing')).toEqual({ ok: false, reason: 'That item is not yours to keep.' })
    const holding = {
      ...lost,
      heroes: lost.heroes.map((h) => ({ ...h, equipment: { ...h.equipment, mainHand: newItem('kept', 'weapon-one-handed', 6) } })),
    }
    const worn = ok(reincarnate(holding, 'hero-1', 'kept'))
    expect(hero(worn).equipment.mainHand?.id).toBe('kept')
    const crowded = updatePurse(worn, { archive: [...purseOf(worn).archive, newItem('spare-blade', 'weapon-one-handed', 4)] })
    const again = { ...crowded, heroes: crowded.heroes.map((h) => ({ ...h, bossLossThisLife: true, purchases: { ...h.purchases, secondHeirloom: true } })) }
    const two = ok(reincarnate(again, 'hero-1', ['kept', 'spare-blade']))
    expect(hero(two).equipment.mainHand?.id).toBe('kept')
    expect(purseOf(two).archive.some((item) => item.id === 'spare-blade' && item.heirloom !== undefined)).toBe(true)
    const bow = ok(reincarnate(updatePurse({ ...lost, heroes: lost.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }, { archive: [newItem('bow', 'weapon-bow', 4)] }), 'hero-1', 'bow'))
    expect(hero(bow).equipment.mainHand?.id).not.toBe('bow')
    expect(purseOf(bow).archive.find((item) => item.id === 'bow')?.heirloom?.heroId).toBe('hero-1')
  })
})

describe('purchases', () => {
  const rich = (): SaveData => ({ ...heroSave(), heroes: heroSave().heroes.map((h) => ({ ...h, legacy: 200 })) })

  it('Attribute Seed costs 3, adds one to the starting attribute, and stops at 10', () => {
    let save = rich()
    for (let index = 0; index < 10; index += 1) save = ok(buyPurchase(save, 'hero-1', 'attribute', index < 6 ? 'strength' : 'vitality'))
    expect(hero(save).legacy).toBe(200 - 10 * ATTRIBUTE_SEED_COST)
    expect(hero(save).purchases.attributeSeeds).toMatchObject({ strength: 6, vitality: 4 })
    expect(buyPurchase(save, 'hero-1', 'attribute', 'agility')).toEqual({ ok: false, reason: 'You already have 10 attribute seeds.' })
    expect(buyPurchase(rich(), 'hero-1', 'attribute').ok).toBe(false)
    const lost = { ...save, heroes: save.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    const next = hero(ok(reincarnate(lost, 'hero-1', null)))
    expect(next.progress.attributes.strength).toBe(racialStartingAttributes.human.strength + 6)
    expect(next.progress.attributes.vitality).toBe(racialStartingAttributes.human.vitality + 4)
    expect(next.progress.attributes.agility).toBe(racialStartingAttributes.human.agility)
  })

  it('Deep Pockets costs 15 Legacy, can be bought once, and survives reincarnation', () => {
    expect(DEEP_POCKETS_COST).toBe(15)
    expect(hero(rich()).purchases.deepPockets).toBe(false)
    const bought = ok(buyPurchase(rich(), 'hero-1', 'pockets'))
    expect(hero(bought).legacy).toBe(200 - DEEP_POCKETS_COST)
    expect(hero(bought).purchases.deepPockets).toBe(true)
    expect(buyPurchase(bought, 'hero-1', 'pockets')).toEqual({ ok: false, reason: 'You already have Deep Pockets.' })
    const poor = { ...heroSave(), heroes: heroSave().heroes.map((h) => ({ ...h, legacy: 14 })) }
    expect(buyPurchase(poor, 'hero-1', 'pockets').ok).toBe(false)
    const lost = { ...bought, heroes: bought.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    expect(hero(ok(reincarnate(lost, 'hero-1', null))).purchases.deepPockets).toBe(true)
  })

  it('Skill Point Seed costs 8, 12, then 16, and gives an unallocated point each life', () => {
    expect(SKILL_SEED_COSTS).toEqual([8, 12, 16])
    let save = rich()
    for (let index = 0; index < 3; index += 1) save = ok(buyPurchase(save, 'hero-1', 'skill'))
    expect(hero(save).legacy).toBe(200 - 36)
    expect(buyPurchase(save, 'hero-1', 'skill')).toEqual({ ok: false, reason: 'You already have all 3 skill point seeds.' })
    const lost = { ...save, heroes: save.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    expect(hero(ok(reincarnate(lost, 'hero-1', null))).progress.legacySkillPoints).toBe(3)
  })

  it('Second Heirloom costs 25 and is bought once', () => {
    const save = ok(buyPurchase(rich(), 'hero-1', 'heirloom'))
    expect(hero(save).legacy).toBe(200 - SECOND_HEIRLOOM_COST)
    expect(hero(save).purchases.secondHeirloom).toBe(true)
    const third = ok(buyPurchase(save, 'hero-1', 'heirloom'))
    expect(hero(third).purchases.thirdHeirloom).toBe(true)
    expect(buyPurchase(third, 'hero-1', 'heirloom')).toEqual({ ok: false, reason: 'You already have every heirloom slot.' })
  })

  describe('apply to the current life (Step 13.30)', () => {
    const base = racialStartingAttributes.human
    const lose = (save: SaveData): SaveData => ({ ...save, heroes: save.heroes.map((h) => ({ ...h, bossLossThisLife: true })) })
    const at = (save: SaveData, xp: number): SaveData => ({
      ...save,
      heroes: save.heroes.map((h) => ({ ...h, progress: awardXp(h.progress, xp) })),
    })

    it('Attribute Seed adds one to the current attribute exactly once, and the next life is unchanged', () => {
      const before = hero(rich()).progress
      const save = ok(buyPurchase(rich(), 'hero-1', 'attribute', 'vitality'))
      expect(hero(save).progress.attributes.vitality).toBe(before.attributes.vitality + 1)
      expect(hero(save).progress.attributes.strength).toBe(before.attributes.strength)
      const twice = ok(buyPurchase(save, 'hero-1', 'attribute', 'vitality'))
      expect(hero(twice).progress.attributes.vitality).toBe(before.attributes.vitality + 2)
      expect(hero(ok(reincarnate(lose(save), 'hero-1', null))).progress.attributes.vitality).toBe(base.vitality + 1)
    })

    it('Skill Point Seed adds one skill point now', () => {
      const save = ok(buyPurchase(rich(), 'hero-1', 'skill'))
      expect(hero(save).progress.legacySkillPoints).toBe(1)
      expect(hero(ok(buyPurchase(save, 'hero-1', 'skill'))).progress.legacySkillPoints).toBe(2)
      expect(hero(ok(reincarnate(lose(save), 'hero-1', null))).progress.legacySkillPoints).toBe(1)
    })

    it('Head Start from level 1 raises the hero to that level with unspent points, and II after I needs the difference', () => {
      const first = ok(buyPurchase(rich(), 'hero-1', 'headStart'))
      const fresh = createProgress('human', base, { startingSkillIds: classWebs.warrior.startingSkillIds })
      const expected = awardXp(fresh, cumulativeXpToReachLevel(5))
      expect(hero(first).progress).toMatchObject({
        level: 5,
        xp: expected.xp,
        unspentAttributePoints: expected.unspentAttributePoints,
        unspentSkillPoints: expected.unspentSkillPoints,
      })
      expect(hero(first).progress.unspentAttributePoints).toBeGreaterThan(0)
      const second = ok(buyPurchase(first, 'hero-1', 'headStart'))
      const expectedTen = awardXp(fresh, cumulativeXpToReachLevel(10))
      expect(hero(second).progress).toMatchObject({
        level: 10,
        unspentAttributePoints: expectedTen.unspentAttributePoints,
        unspentSkillPoints: expectedTen.unspentSkillPoints,
      })
    })

    it('Head Start changes nothing now for a hero already at or above its level', () => {
      const high = at(rich(), cumulativeXpToReachLevel(12))
      expect(hero(high).progress.level).toBe(12)
      const bought = ok(buyPurchase(high, 'hero-1', 'headStart'))
      expect(hero(bought).progress).toEqual(hero(high).progress)
      expect(hero(bought).purchases.headStart).toBe(1)
    })

    it('Head Start scales an heirloom to the new level', () => {
      const withHeirloom = updatePurse(rich(), { archive: [{ ...newItem('h', 'weapon-bow', 9), heirloom: { heroId: 'hero-1', cap: 9 } }] })
      const bought = ok(buyPurchase(withHeirloom, 'hero-1', 'headStart'))
      expect(purseOf(bought).archive.find((item) => item.id === 'h')?.itemLevel).toBe(5)
    })

    it('reincarnating after buying mid-life gives the same new life as buying first', () => {
      const early = lose(
        [
          (s: SaveData) => ok(buyPurchase(s, 'hero-1', 'attribute', 'agility')),
          (s: SaveData) => ok(buyPurchase(s, 'hero-1', 'skill')),
          (s: SaveData) => ok(buyPurchase(s, 'hero-1', 'headStart')),
          (s: SaveData) => ok(buyPurchase(s, 'hero-1', 'headStart')),
        ].reduce((s, step) => step(s), rich()),
      )
      const viaRecord: SaveData = {
        ...early,
        heroes: early.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 1, xp: 0 } })),
      }
      const a = hero(ok(reincarnate(early, 'hero-1', null))).progress
      const b = hero(ok(reincarnate(viaRecord, 'hero-1', null))).progress
      expect(a).toEqual(b)
      expect(a.level).toBe(10)
      expect(a.attributes.agility).toBe(base.agility + 1)
      expect(a.legacySkillPoints).toBe(1)
    })

    it('Second Heirloom and Deep Pockets leave the progress alone', () => {
      const before = hero(rich()).progress
      expect(hero(ok(buyPurchase(rich(), 'hero-1', 'heirloom'))).progress).toEqual(before)
      expect(hero(ok(buyPurchase(rich(), 'hero-1', 'pockets'))).progress).toEqual(before)
    })
  })

  it('refuses a purchase the hero cannot pay for, and during an expedition', () => {
    expect(buyPurchase(heroSave(), 'hero-1', 'skill')).toEqual({ ok: false, reason: 'That costs 8 Legacy. Ash has 0.' })
    const running = { ...rich(), expedition: startExpedition(hero(rich()), 'splintered-road', 1) }
    expect(buyPurchase(running, 'hero-1', 'skill')).toEqual({ ok: false, reason: 'Finish the expedition first.' })
    expect(buyPurchase(rich(), 'nobody', 'skill').ok).toBe(false)
  })
})

describe('mastery', () => {
  it('is the lives completed, up to 10, and adds 2% ordinary XP per rank', () => {
    const base = hero(heroSave())
    expect([0, 3, 10, 15].map((lives) => masteryRank({ ...base, lives }))).toEqual([0, 3, 10, 10])
    expect([0, 5, 10].map(masteryXpFactor)).toEqual([1, 1.1, 1.2])
  })

  function firstWin(lives: number, seed: number) {
    const save = heroSave('elf')
    const heroNow = { ...hero(save), lives }
    const run = startExpedition(heroNow, 'splintered-road', seed)
    const defs = gameDefs()
    let members: { xp: number; level: number; summon: boolean }[] = []
    let guard = 0
    while (run.history.length === 0 && run.outcome === 'ongoing' && guard < 100_000) {
      stepExpedition(run, defs)
      if (run.combat !== null && members.length === 0) members = run.combat.enemies.map((e) => ({ xp: e.xp, level: e.level, summon: e.summon }))
      guard += 1
    }
    return { run, members, spirit: heroNow.progress.attributes.spirit }
  }

  it('raises the XP a won fight gives, and only that', () => {
    for (let seed = 1; seed < 60; seed += 1) {
      const plain = firstWin(0, seed)
      if (plain.run.history[0]?.outcome !== 'victory') continue
      const seasoned = firstWin(5, seed)
      expect(seasoned.run.history[0]?.durationMs).toBe(plain.run.history[0]?.durationMs)
      expect(seasoned.run.xpEarned).toBe(xpFromEnemies(1, seasoned.spirit, seasoned.members, 1.1))
      expect(plain.run.xpEarned).toBe(xpFromEnemies(1, plain.spirit, plain.members, 1))
      expect(seasoned.run.xpEarned ?? 0).toBeGreaterThanOrEqual(plain.run.xpEarned ?? 0)
      return
    }
    throw new Error('no winning seed found')
  })

  it('carries over to a settled expedition through the owner of the run', () => {
    const save = heroSave()
    const run = startExpedition(hero(save), 'splintered-road', 1)
    run.outcome = 'returned'
    run.xpEarned = 12
    expect(hero(settleExpedition({ ...save, expedition: run })).progress.xp).toBe(12)
  })
})

describe('heirlooms keep up when the hero levels', () => {
  it('scales after XP from a settled expedition and from a collected contract', () => {
    const lost = veteran()
    let save = ok(reincarnate(updatePurse(lost, { archive: [newItem('blade', 'weapon-one-handed', 9)] }), 'hero-1', 'blade'))
    save = updatePurse(save, { contracts: [{ contractId: 'hunt-deserters', progress: 3 }] })
    const collected = ok(collectContract(save, 'hero-1', 'hunt-deserters'))
    const level = hero(collected).progress.level
    expect(hero(collected).equipment.mainHand?.itemLevel).toBe(Math.min(level, 9))
    const run = startExpedition(hero(collected), 'splintered-road', 1)
    run.outcome = 'returned'
    run.xpEarned = 400
    const settled = settleExpedition({ ...collected, expedition: run })
    const now = hero(settled).progress.level
    expect(now).toBeGreaterThan(level)
    expect(hero(settled).equipment.mainHand?.itemLevel).toBe(Math.min(now, 9))
  })
  it('pays 3 Legacy once for the first defeat of the Tidebound Colossus', () => {
    const base = veteran()
    const beaten = { ...base, heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: [...h.defeatedEnemyIds, 'tidebound-colossus'] })) }
    const due = bonusesDue(hero(beaten)).find((bonus) => bonus.id === 'elite:tidebound-colossus')
    expect(due).toMatchObject({ amount: 3, text: 'First defeat of the Tidebound Colossus' })
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id === 'elite:tidebound-colossus')).toBe(false)
    const first = ok(reincarnate(beaten, 'hero-1', null))
    expect(hero(first).claimedBonuses).toContain('elite:tidebound-colossus')
    const again = { ...first, heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true, defeatedEnemyIds: ['tidebound-colossus'] })) }
    expect(bonusesDue(hero(again)).some((bonus) => bonus.id === 'elite:tidebound-colossus')).toBe(false)
  })
})

describe('Hollowmaw Reaver Legacy bonus', () => {
  it('pays 3 Legacy once for the first defeat of the Hollowmaw Reaver', () => {
    const base = veteran()
    const beaten = { ...base, heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: [...h.defeatedEnemyIds, 'hollowmaw-reaver'] })) }
    const due = bonusesDue(hero(beaten)).find((bonus) => bonus.id === 'elite:hollowmaw-reaver')
    expect(due).toMatchObject({ amount: 3, text: 'First defeat of the Hollowmaw Reaver' })
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id === 'elite:hollowmaw-reaver')).toBe(false)
    const first = ok(reincarnate(beaten, 'hero-1', null))
    expect(hero(first).claimedBonuses).toContain('elite:hollowmaw-reaver')
    const again = { ...first, heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true, defeatedEnemyIds: ['hollowmaw-reaver'] })) }
    expect(bonusesDue(hero(again)).some((bonus) => bonus.id === 'elite:hollowmaw-reaver')).toBe(false)
  })
})

describe('Emberwrought Tyrant Legacy bonus', () => {
  it('pays 3 Legacy once for the first defeat of the Emberwrought Tyrant', () => {
    const base = veteran()
    const beaten = { ...base, heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: [...h.defeatedEnemyIds, 'emberwrought-tyrant'] })) }
    const due = bonusesDue(hero(beaten)).find((bonus) => bonus.id === 'elite:emberwrought-tyrant')
    expect(due).toMatchObject({ amount: 3, text: 'First defeat of the Emberwrought Tyrant' })
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id === 'elite:emberwrought-tyrant')).toBe(false)
    const first = ok(reincarnate(beaten, 'hero-1', null))
    expect(hero(first).claimedBonuses).toContain('elite:emberwrought-tyrant')
    const again = { ...first, heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true, defeatedEnemyIds: ['emberwrought-tyrant'] })) }
    expect(bonusesDue(hero(again)).some((bonus) => bonus.id === 'elite:emberwrought-tyrant')).toBe(false)
  })
})

describe('Briar Matriarch Legacy bonus', () => {
  it('pays 3 Legacy once for the first defeat of the Briar Matriarch', () => {
    const base = veteran()
    const beaten = { ...base, heroes: base.heroes.map((h) => ({ ...h, defeatedEnemyIds: [...h.defeatedEnemyIds, 'briar-matriarch'] })) }
    const due = bonusesDue(hero(beaten)).find((bonus) => bonus.id === 'elite:briar-matriarch')
    expect(due).toMatchObject({ amount: 3, text: 'First defeat of the Briar Matriarch' })
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id === 'elite:briar-matriarch')).toBe(false)
    const first = ok(reincarnate(beaten, 'hero-1', null))
    expect(hero(first).claimedBonuses).toContain('elite:briar-matriarch')
    const again = { ...first, heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true, defeatedEnemyIds: ['briar-matriarch'] })) }
    expect(bonusesDue(hero(again)).some((bonus) => bonus.id === 'elite:briar-matriarch')).toBe(false)
  })

  it('pays 2 Legacy for the first clear of the Bloodthorn Barrens, read from the safe-return record', () => {
    const base = veteran()
    expect(LEGACY_ZONES).toEqual(['drowned-causeway', 'rift-hollows', 'cinder-scar', 'bloodthorn-barrens', 'frostfall-pass', 'shiverglass-mere', 'hailstone-barrow', 'sunless-stair', 'mirelight-grotto', 'marrow-warrens', 'tollgate-steps', 'whispering-gallery', 'oathless-foundry', 'linden-wards', 'stillwater-cisterns', 'suture-orchard'])
    const cleared = { ...base, heroes: base.heroes.map((h) => ({ ...h, firstClearIds: ['bloodthorn-barrens'] })) }
    expect(bonusesDue(hero(cleared)).find((bonus) => bonus.id === 'zone:bloodthorn-barrens')).toMatchObject({ amount: 2, text: 'First clear of the Bloodthorn Barrens' })
    expect(bonusesDue(hero(base)).some((bonus) => bonus.id === 'zone:bloodthorn-barrens')).toBe(false)
  })
})

describe('Recall XP (Step 13.18)', () => {
  function recalling(level: number, peak: number | undefined, xpInto = 0) {
    const base = hero(heroSave())
    const progress = awardXp(base.progress, cumulativeXpToReachLevel(level) + xpInto)
    return { ...base, progress, peakLevel: peak }
  }

  it('gives plain XP to a hero with no peak, a fresh hero, or a hero at or above the peak', () => {
    expect(recallXp(recalling(1, undefined), 500)).toBe(500)
    expect(recallXp(recalling(5, 5), 500)).toBe(500)
    expect(recallXp(recalling(8, 5), 500)).toBe(500)
    expect(recallNeed(recalling(1, undefined))).toBe(0)
  })

  it('doubles XP while all of it stays below the peak', () => {
    const fresh = recalling(1, 10)
    expect(recallNeed(fresh)).toBe(cumulativeXpToReachLevel(10))
    expect(recallXp(fresh, 100)).toBe(200)
    expect(recallXp(fresh, 0)).toBe(0)
  })

  it('doubles only the part that reaches the peak', () => {
    const near = recalling(4, 5, 10)
    const need = cumulativeXpToReachLevel(5) - (cumulativeXpToReachLevel(4) + 10)
    expect(recallNeed(near)).toBe(need)
    expect(recallXp(near, need / 2)).toBe(need)
    const xp = need + 100
    expect(recallXp(near, xp)).toBe(need + (xp - Math.ceil(need / 2)))
    expect(recallXp(near, xp)).toBeGreaterThan(xp)
    expect(recallXp(near, xp)).toBeLessThan(2 * xp)
  })

  it('records the peak at reincarnation and keeps the highest one', () => {
    const first = ok(reincarnate(veteran(), 'hero-1', null))
    const reached = hero(veteran()).progress.level
    expect(hero(first).peakLevel).toBe(reached)
    const lower = { ...first, heroes: first.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    const second = ok(reincarnate(lower, 'hero-1', null))
    expect(hero(second).peakLevel).toBe(reached)
    expect(() => assertSaveData(parseSave(serializeSave(second)).ok ? second : first)).not.toThrow()
  })

  it('settles a run with Recall and reports it in the summary and stats', () => {
    const reborn = ok(reincarnate(veteran(), 'hero-1', null))
    const started = startExpedition(hero(reborn), 'splintered-road', 1)
    const expedition = { ...started, outcome: 'returned' as const, xpEarned: 100 }
    const withRun = { ...reborn, expedition }
    const stats = outcomeStats(expedition, hero(withRun))
    expect(stats).toMatchObject({ xp: 200, recall: 100 })
    expect(outcomeSummary(expedition, hero(withRun)).lines).toContain('Experience earned: 200 (Recall +100).')
    expect(outcomeSummary(expedition).lines).toContain('Experience earned: 100.')
    const settled = settleExpedition(withRun)
    expect(hero(settled).progress.xp + cumulativeXpToReachLevel(hero(settled).progress.level)).toBe(
      hero(reborn).progress.xp + cumulativeXpToReachLevel(hero(reborn).progress.level) + 200,
    )
  })
})

describe('Head Start (Step 13.18)', () => {
  function rich(): SaveData {
    const base = veteran()
    return { ...base, heroes: base.heroes.map((h) => ({ ...h, legacy: 200 })) }
  }

  it('sells tier I for 20 Legacy, II for 35 and III for 55, in order, and nothing past that', () => {
    let save = rich()
    expect(hero(save).purchases.headStart).toBe(0)
    save = ok(buyPurchase(save, 'hero-1', 'headStart'))
    expect(hero(save).purchases.headStart).toBe(1)
    expect(hero(save).legacy).toBe(200 - HEAD_START_COSTS[0]!)
    save = ok(buyPurchase(save, 'hero-1', 'headStart'))
    expect(hero(save).purchases.headStart).toBe(2)
    expect(hero(save).legacy).toBe(200 - HEAD_START_COSTS[0]! - HEAD_START_COSTS[1]!)
    save = ok(buyPurchase(save, 'hero-1', 'headStart'))
    expect(hero(save).purchases.headStart).toBe(3)
    expect(hero(save).legacy).toBe(200 - 20 - 35 - 55)
    expect(HEAD_START_LEVELS).toEqual([5, 10, 15, 25, 40])
    expect(HEAD_START_COSTS).toEqual([20, 35, 55, 80, 120])
    save = { ...save, heroes: save.heroes.map((h) => ({ ...h, legacy: 200 })) }
    save = ok(buyPurchase(ok(buyPurchase(save, 'hero-1', 'headStart')), 'hero-1', 'headStart'))
    expect(hero(save).progress.level).toBe(40)
    const sixth = buyPurchase(save, 'hero-1', 'headStart')
    expect(sixth.ok).toBe(false)
    expect(headStartCost(hero(save).purchases)).toBeNull()
  })

  it('refuses a tier the hero cannot afford, so tier II cannot be bought before I', () => {
    const poor = { ...rich(), heroes: rich().heroes.map((h) => ({ ...h, legacy: 30 })) }
    const first = ok(buyPurchase(poor, 'hero-1', 'headStart'))
    expect(hero(first).legacy).toBe(10)
    const second = buyPurchase(first, 'hero-1', 'headStart')
    expect(second.ok ? '' : second.reason).toMatch(/35 Legacy/)
  })

  it('starts the next life at level 5 or 10 with the points of those levels unspent', () => {
    expect(hero(ok(reincarnate(rich(), 'hero-1', null))).progress.level).toBeGreaterThan(0)
    const none = hero(ok(reincarnate(rich(), 'hero-1', null)))
    expect(none.progress).toMatchObject({ level: 1, xp: 0, unspentAttributePoints: 0, unspentSkillPoints: 0 })
    for (const [tier, level] of [[1, 5], [2, 10], [3, 15], [4, 25], [5, 40]] as const) {
      const base = rich()
      const bought = { ...base, heroes: base.heroes.map((h) => ({ ...h, purchases: { ...h.purchases, headStart: tier, skillSeeds: 1 } })) }
      const started = hero(ok(reincarnate(bought, 'hero-1', null)))
      expect(headStartLevel(started.purchases)).toBe(level)
      expect(started.progress.level).toBe(level)
      expect(started.progress.xp).toBe(0)
      expect(started.progress.unspentAttributePoints).toBe((level - 1) * 2)
      expect(started.progress.unspentSkillPoints).toBe(Math.floor(level / 3))
      expect(started.progress.legacySkillPoints).toBe(1)
      expect(started.progress.allocatedNodeIds).toEqual([])
    }
  })

  it('counts head start levels toward Legacy-from-level and fills a missing field on old saves', () => {
    const base = rich()
    const bought = { ...base, heroes: base.heroes.map((h) => ({ ...h, purchases: { ...h.purchases, headStart: 2 }, bossLossThisLife: true, defeatedEnemyIds: [] })) }
    const reborn = ok(reincarnate(bought, 'hero-1', null))
    const again = { ...reborn, heroes: reborn.heroes.map((h) => ({ ...h, bossLossThisLife: true })) }
    expect(legacyPreview(hero(again)).fromLevel).toBe(legacyFromProgress(hero(again).progress))
    expect(legacyPreview(hero(again)).fromLevel).toBeGreaterThanOrEqual(2 * (10 - 1))
    const raw = JSON.parse(serializeSave(reborn))
    delete raw.heroes[0].purchases.headStart
    const parsed = parseSave(JSON.stringify(raw))
    expect(parsed.ok && hero(parsed.data).purchases.headStart).toBe(0)
    raw.heroes[0].purchases.headStart = 6
    expect(parseSave(JSON.stringify(raw)).ok).toBe(false)
  })
})

describe('nextLifePreview (Step 13.18)', () => {
  it('names the remembered zones, the Recall level and the start level', () => {
    const base = veteran()
    const bought = {
      ...base,
      account: { ...base.account, discoveries: [...base.account.discoveries, 'node:drowned-causeway'] },
      heroes: base.heroes.map((h) => ({ ...h, purchases: { ...h.purchases, headStart: 1 } })),
    }
    const next = nextLifePreview(hero(bought), bought.account.discoveries)
    expect(next.zones).toEqual(['Drowned Causeway'])
    expect(next.startLevel).toBe(5)
    expect(next).toMatchObject({ attributePoints: 8, skillPoints: 1 })
    // The peak (this life's level) is not above a level 5 start, so there is nothing to recall.
    expect(next.recallUntil).toBeNull()
    const plain = nextLifePreview(hero(base), base.account.discoveries)
    expect(plain.startLevel).toBe(1)
    expect(plain.recallUntil).toBe(hero(base).progress.level)
    expect(nextLifePreview(hero(heroSave()), []).recallUntil).toBeNull()
  })
})

describe('lean inheritance (Step 13.31)', () => {
  function stocked(patch: Partial<SavedHero> = {}, purchases: Partial<SavedHero['purchases']> = {}): SaveData {
    const base = veteran()
    return {
      ...base,
      heroes: base.heroes.map((h) => ({
        ...h,
        legacy: 500,
        ...patch,
        purchases: { ...h.purchases, ...purchases },
        purse: { ...h.purse, gold: 10000, debt: 0, materials: { shard: 100, scrap: 7 }, supplies: { 'healing-draught': 3, antidote: 2 } },
      })),
    }
  }

  it('keeps 20% of gold, materials and supplies and drops stacks that round to nothing', () => {
    const next = ok(reincarnate(stocked(), 'hero-1', null))
    expect(purseOf(next).gold).toBe(2000)
    expect(purseOf(next).materials).toEqual({ shard: 20, scrap: 1 })
    expect(purseOf(next).supplies).toEqual({})
    const preview = nextLifePreview(hero(stocked()), [])
    expect(preview.carry.gold).toEqual({ now: 10000, kept: 2000 })
  })

  it('keeps the whole archive, the pack, free upgrades and recipes, and flags every archive item as earlier-life', () => {
    const before = stocked({ pack: 'satchel', freeUpgrades: 2 })
    const next = ok(reincarnate(before, 'hero-1', 'spare'))
    expect(purseOf(next).archive.length).toBe(purseOf(before).archive.length + 8)
    expect(hero(next).pastLifeItemIds).toEqual(purseOf(next).archive.map((item) => item.id))
    expect(purseOf(next).archive.find((item) => item.id === 'spare')?.heirloom).toBeDefined()
    expect(hero(next).pack).toBe('satchel')
    expect(hero(next).freeUpgrades).toBe(2)
    expect(next.account.recipes).toEqual(before.account.recipes)
  })

  it('refuses while crafting jobs are queued or running', () => {
    const base = stocked()
    const job = { id: 'job-1' } as unknown as SavedHero['purse']['craftQueue'][number]
    const queued = { ...base, heroes: base.heroes.map((h) => ({ ...h, purse: { ...h.purse, craftQueue: [job] } })) }
    expect(reincarnate(queued, 'hero-1', null)).toEqual({ ok: false, reason: 'Wait for the crafters: jobs are queued or running. They finish first.' })
  })

  it('loads an old save without the new fields and reads them as none', () => {
    const raw = JSON.parse(serializeSave(stocked()))
    for (const key of ['stockpile', 'artisan', 'longMemory', 'thirdHeirloom']) delete raw.heroes[0].purchases[key]
    delete raw.heroes[0].pastLifeItemIds
    const parsed = parseSave(JSON.stringify(raw))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(nextLifePreview(hero(parsed.data), []).carry.percent).toBe(20)
    raw.heroes[0].purchases.stockpile = 4
    expect(parseSave(JSON.stringify(raw)).ok).toBe(false)
  })

  it('Stockpile costs 20, 35 and 50, raises the share at once, and stops after III', () => {
    let save = stocked()
    for (const [tier, cost, percent] of [[1, 20, 30], [2, 35, 40], [3, 50, 50]] as const) {
      const before = hero(save).legacy
      save = ok(buyPurchase(save, 'hero-1', 'stockpile'))
      expect(hero(save).purchases.stockpile).toBe(tier)
      expect(hero(save).legacy).toBe(before - cost)
      expect(nextLifePreview(hero(save), []).carry.percent).toBe(percent)
    }
    expect(purseOf(ok(reincarnate(save, 'hero-1', null))).gold).toBe(5000)
    expect(buyPurchase(save, 'hero-1', 'stockpile').ok).toBe(false)
  })

  it('Artisan Favor costs 30 and 45, gives a token now and starts each life with 1 or 2 more', () => {
    let save = stocked({ freeUpgrades: 1 })
    save = ok(buyPurchase(save, 'hero-1', 'artisan'))
    expect(hero(save).legacy).toBe(470)
    expect(hero(save).freeUpgrades).toBe(2)
    expect(nextLifePreview(hero(save), []).tokens).toBe(3)
    expect(hero(ok(reincarnate(save, 'hero-1', null))).freeUpgrades).toBe(3)
    save = ok(buyPurchase(save, 'hero-1', 'artisan'))
    expect(hero(save).legacy).toBe(425)
    expect(hero(save).freeUpgrades).toBe(3)
    // Tokens stack across lives: 3 now plus 2 for the next life.
    expect(hero(ok(reincarnate(save, 'hero-1', null))).freeUpgrades).toBe(5)
    expect(buyPurchase(save, 'hero-1', 'artisan').ok).toBe(false)
  })

  it('Third Heirloom needs the Second, costs 50, and allows a third heirloom', () => {
    const base = stocked()
    expect(hero(base).purchases.secondHeirloom).toBe(false)
    let save = ok(buyPurchase(base, 'hero-1', 'heirloom'))
    expect(hero(save).purchases).toMatchObject({ secondHeirloom: true })
    expect(heirloomAllowance(hero(save))).toBe(2)
    save = ok(buyPurchase(save, 'hero-1', 'heirloom'))
    expect(hero(save).legacy).toBe(500 - SECOND_HEIRLOOM_COST - 50)
    expect(heirloomAllowance(hero(save))).toBe(3)
    expect(buyPurchase(save, 'hero-1', 'heirloom')).toEqual({ ok: false, reason: 'You already have every heirloom slot.' })
    expect(heirloomAllowance(hero(base))).toBe(1)
  })

  it('Long Memory costs 25 and 40 and lifts the Recall target to peak + 3 / + 6', () => {
    const base = stocked({ peakLevel: 10 })
    expect(recallTarget(hero(base))).toBe(10)
    const one = ok(buyPurchase(base, 'hero-1', 'memory'))
    expect(hero(one).legacy).toBe(475)
    expect(recallTarget(hero(one))).toBe(13)
    const two = ok(buyPurchase(one, 'hero-1', 'memory'))
    expect(hero(two).legacy).toBe(435)
    expect(recallTarget(hero(two))).toBe(16)
    expect(buyPurchase(two, 'hero-1', 'memory').ok).toBe(false)
    const low = { ...hero(heroSave()), peakLevel: 10 }
    const need = (tier: number) => recallNeed({ ...low, purchases: { ...low.purchases, longMemory: tier } })
    expect(need(0)).toBe(cumulativeXpToReachLevel(10))
    expect(need(1)).toBe(cumulativeXpToReachLevel(13))
    expect(need(2)).toBe(cumulativeXpToReachLevel(16))
    expect(recallTarget({ ...low, peakLevel: undefined })).toBeNull()
    expect(nextLifePreview({ ...hero(two), peakLevel: 10 }, []).recallUntil).toBe(Math.max(16, hero(two).progress.level + 6))
  })
})

describe('Fifth Skill Slot (Step 13.34)', () => {
  function stocked(): SaveData {
    const base = veteran()
    return { ...base, heroes: base.heroes.map((h) => ({ ...h, legacy: 500 })) }
  }

  it('costs 90, can be bought once, and is refused without the Legacy or during an expedition', () => {
    const base = stocked()
    const bought = ok(buyPurchase(base, 'hero-1', 'fifthSlot'))
    expect(FIFTH_SLOT_COST).toBe(90)
    expect(hero(bought).purchases.fifthSlot).toBe(true)
    expect(hero(bought).legacy).toBe(hero(base).legacy - 90)
    expect(buyPurchase(bought, 'hero-1', 'fifthSlot')).toEqual({ ok: false, reason: 'You already have the fifth skill slot.' })
    const poor = { ...base, heroes: base.heroes.map((h) => ({ ...h, legacy: 89 })) }
    expect(buyPurchase(poor, 'hero-1', 'fifthSlot')).toEqual({ ok: false, reason: 'That costs 90 Legacy. Ash has 89.' })
    const running = { ...base, expedition: startExpedition(hero(base), 'splintered-road', 1) }
    expect(buyPurchase(running, 'hero-1', 'fifthSlot')).toEqual({ ok: false, reason: 'Finish the expedition first.' })
    expect(hero(bought).progress).toEqual(hero(base).progress)
  })

  it('survives reincarnation, and the new life starts with four skills equipped', () => {
    const bought = ok(buyPurchase(stocked(), 'hero-1', 'fifthSlot'))
    const next = hero(ok(reincarnate(bought, 'hero-1', null)))
    expect(next.purchases.fifthSlot).toBe(true)
    expect(next.progress.loadout).toHaveLength(4)
    expect(() => assertSaveData(ok(reincarnate(bought, 'hero-1', null)))).not.toThrow()
  })
})

describe('claiming an heirloom now (Step 13.32)', () => {
  function withSlots(extra: boolean): SaveData {
    const base = updatePurse(veteran(), { archive: [newItem('a', 'weapon-bow', 9, 1.05), newItem('b', 'weapon-dagger', 6)] })
    const level = { ...base, heroes: base.heroes.map((h) => ({ ...h, progress: { ...h.progress, level: 4 }, purchases: { ...h.purchases, secondHeirloom: extra } })) }
    return level
  }

  it('claims an archive item, caps it at its level and scales it to the hero at once', () => {
    const save = ok(claimHeirloom(withSlots(false), 'hero-1', 'a'))
    const item = purseOf(save).archive.find((entry) => entry.id === 'a')!
    expect(item.heirloom).toEqual({ heroId: 'hero-1', cap: 9 })
    expect(item.itemLevel).toBe(4)
    expect(item.quality).toBe(1.05)
    expect(hero(save).purse.gold).toBe(hero(withSlots(false)).purse.gold)
  })

  it('claims a worn item', () => {
    const base = withSlots(false)
    const worn = hero(base).equipment.mainHand!
    const save = ok(claimHeirloom(base, 'hero-1', worn.id))
    expect(hero(save).equipment.mainHand?.heirloom?.heroId).toBe('hero-1')
  })

  it('counts free slots and refuses when none is free', () => {
    const one = ok(claimHeirloom(withSlots(false), 'hero-1', 'a'))
    expect(freeHeirloomSlots(hero(withSlots(false)))).toBe(1)
    expect(freeHeirloomSlots(hero(one))).toBe(0)
    expect(claimHeirloom(one, 'hero-1', 'b')).toEqual({ ok: false, reason: 'No heirloom slot is free. Buy another slot, or choose at reincarnation.' })
    expect(claimableItems(hero(one)).some((item) => item.id === 'a')).toBe(false)
    const two = ok(claimHeirloom(withSlots(true), 'hero-1', 'a'))
    expect(freeHeirloomSlots(hero(two))).toBe(1)
    expect(ok(claimHeirloom(two, 'hero-1', 'b')).heroes[0]!.purse.archive.filter((item) => item.heirloom !== undefined)).toHaveLength(2)
  })

  it('refuses an item that is already an heirloom, another hero\'s heirloom, or not owned', () => {
    const base = withSlots(true)
    const claimed = ok(claimHeirloom(base, 'hero-1', 'a'))
    expect(claimHeirloom(claimed, 'hero-1', 'a')).toEqual({ ok: false, reason: 'That item is already an heirloom.' })
    const foreign = updatePurse(base, { archive: [{ ...newItem('f', 'weapon-bow', 5), heirloom: { heroId: 'hero-9', cap: 5 } }] })
    expect(claimHeirloom(foreign, 'hero-1', 'f')).toEqual({ ok: false, reason: 'That is another hero\'s heirloom.' })
    expect(claimHeirloom(base, 'hero-1', 'nothing')).toEqual({ ok: false, reason: 'That item is not yours to keep.' })
    expect(claimHeirloom(base, 'ghost', 'a')).toEqual({ ok: false, reason: 'That hero is not on the roster.' })
  })

  it('is kept by the next reincarnation under the existing allowance rules', () => {
    const claimed = ok(claimHeirloom(withSlots(false), 'hero-1', 'a'))
    const next = ok(reincarnate(claimed, 'hero-1', null))
    const item = purseOf(next).archive.find((entry) => entry.id === 'a')!
    expect(item.heirloom).toEqual({ heroId: 'hero-1', cap: 9 })
    expect(item.itemLevel).toBe(1)
    // Choosing another item at reincarnation with one slot releases the claimed one.
    const swapped = ok(reincarnate(claimed, 'hero-1', 'b'))
    expect(purseOf(swapped).archive.find((entry) => entry.id === 'a')?.heirloom).toBeUndefined()
    expect(purseOf(swapped).archive.find((entry) => entry.id === 'b')?.heirloom).toBeDefined()
  })

  it('leaves the earlier-life list alone, so the carried share still guards selling', () => {
    const lived = { ...withSlots(false), heroes: withSlots(false).heroes.map((h) => ({ ...h, pastLifeItemIds: ['a'] })) }
    expect(hero(ok(claimHeirloom(lived, 'hero-1', 'a'))).pastLifeItemIds).toEqual(['a'])
  })
})

describe('planned next life (Step 13.36)', () => {
  function rich(legacy = 500, patch: Partial<SavedHero> = {}): SaveData {
    const base = veteran()
    return {
      ...base,
      heroes: base.heroes.map((h) => ({
        ...h,
        legacy,
        ...patch,
        purse: { ...h.purse, gold: 10000, debt: 0, materials: { shard: 100, scrap: 7 }, supplies: {} },
      })),
    }
  }
  const stockpile: PlannedPurchase = { kind: 'stockpile' }

  it('an empty plan gives exactly the same result as no plan', () => {
    const save = rich()
    expect(reincarnate(save, 'hero-1', null, [])).toEqual(reincarnate(save, 'hero-1', null))
    expect(reincarnate(save, 'hero-1', 'spare', [])).toEqual(reincarnate(save, 'hero-1', 'spare'))
  })

  it('stages this life Legacy on top of the bank, leaves the life alone and adds up what is spent', () => {
    const base = hero(rich(10))
    const gained = legacyPreview(base).total
    const none = stageNextLife(base, [])
    if (!none.ok) throw new Error(none.reason)
    expect(none.hero.legacy).toBe(10 + gained)
    expect(none.hero.progress).toBe(base.progress)
    expect(none.spent).toBe(0)
    const plan: PlannedPurchase[] = [{ kind: 'attribute', attribute: 'strength' }, stockpile]
    const staged = stageNextLife(base, plan)
    if (!staged.ok) throw new Error(staged.reason)
    expect(staged.spent).toBe(ATTRIBUTE_SEED_COST + 20)
    expect(staged.hero.legacy).toBe(10 + gained - staged.spent)
    expect(staged.hero.progress).toBe(base.progress)
    expect(staged.hero.purchases.stockpile).toBe(1)
    expect(staged.gained.total).toBe(gained)
  })

  it('refuses a plan over budget with the usual text and changes nothing', () => {
    const save = rich(0)
    const total = legacyPreview(hero(save)).total
    const result = reincarnate(save, 'hero-1', null, [{ kind: 'fifthSlot' }])
    expect(result).toEqual({ ok: false, reason: `That costs ${FIFTH_SLOT_COST} Legacy. Ash has ${total}.` })
    expect(save.heroes[0]!.legacy).toBe(0)
    expect(hero(save).lives).toBe(0)
  })

  it('keeps the tier order: Head Start I then II passes, II alone is refused', () => {
    const save = rich(500)
    const both = hero(ok(reincarnate(save, 'hero-1', null, [{ kind: 'headStart' }, { kind: 'headStart' }])))
    expect(both.purchases.headStart).toBe(2)
    expect(both.progress.level).toBe(HEAD_START_LEVELS[1])
    const done = stageNextLife({ ...hero(save), purchases: { ...hero(save).purchases, headStart: 5 } }, [{ kind: 'headStart' }])
    expect(done).toEqual({ ok: false, reason: 'You already have every Head Start.' })
  })

  it('refuses a fourth skill point seed', () => {
    const save = rich(500)
    const result = reincarnate(save, 'hero-1', null, [{ kind: 'skill' }, { kind: 'skill' }, { kind: 'skill' }, { kind: 'skill' }])
    expect(result).toEqual({ ok: false, reason: 'You already have all 3 skill point seeds.' })
  })

  it('Stockpile I in the plan keeps 30% and flags the archive as earlier-life', () => {
    const next = ok(reincarnate(rich(), 'hero-1', null, [stockpile]))
    expect(purseOf(next).gold).toBe(3000)
    expect(hero(next).purchases.stockpile).toBe(1)
    expect(hero(next).pastLifeItemIds).toEqual(purseOf(next).archive.map((item) => item.id))
  })

  it('Second Heirloom in the plan lets two heirlooms be kept; without it two ids are refused', () => {
    const save = rich()
    const equipped = Object.values(hero(save).equipment).flatMap((item) => (item === null ? [] : [item.id]))
    const ids = ['spare', equipped[0]!]
    expect(reincarnate(save, 'hero-1', ids)).toEqual({ ok: false, reason: 'You can keep 1 heirloom.' })
    const next = ok(reincarnate(save, 'hero-1', ids, [{ kind: 'heirloom' }]))
    const worn = Object.values(hero(next).equipment).flatMap((item) => (item?.heirloom === undefined ? [] : [item.id]))
    const kept = [...purseOf(next).archive.filter((item) => item.heirloom !== undefined).map((item) => item.id), ...worn]
    expect(kept.sort()).toEqual([...ids].sort())
  })

  it('Head Start I gives the new life level 5 and leaves the peak at the old level', () => {
    const save = rich(500)
    const oldLevel = hero(save).progress.level
    const gained = legacyPreview(hero(save)).total
    const next = hero(ok(reincarnate(save, 'hero-1', null, [{ kind: 'headStart' }])))
    expect(next.progress.level).toBe(HEAD_START_LEVELS[0])
    expect(next.peakLevel).toBe(oldLevel)
    expect(next.legacy).toBe(500 + gained - HEAD_START_COSTS[0]!)
  })

  it('an attribute seed adds one once over the racial base, and a skill seed becomes a skill point', () => {
    const save = rich()
    const next = hero(ok(reincarnate(save, 'hero-1', null, [{ kind: 'attribute', attribute: 'strength' }, { kind: 'skill' }])))
    expect(next.progress.attributes.strength).toBe(racialStartingAttributes[next.progress.race].strength + 1)
    expect(next.progress.legacySkillPoints).toBe(1)
  })

  it("Artisan's Favor gives the old tokens, one for the buy and the tier tokens", () => {
    const save = rich(500, { freeUpgrades: 2 })
    const next = hero(ok(reincarnate(save, 'hero-1', null, [{ kind: 'artisan' }])))
    expect(next.freeUpgrades).toBe(2 + 1 + 1)
  })

  it('the Legacy left is the bank plus this life minus what was spent', () => {
    const save = rich(100)
    const preview = legacyPreview(hero(save))
    const next = hero(ok(reincarnate(save, 'hero-1', null, [stockpile, { kind: 'pockets' }])))
    expect(next.legacy).toBe(100 + preview.total - 20 - DEEP_POCKETS_COST)
    expect(next.claimedBonuses).toEqual(expect.arrayContaining(preview.bonuses.map((bonus) => bonus.id)))
  })

  it('buying now and reincarnating equals reincarnating with the purchase planned', () => {
    const kinds: PlannedPurchase[] = [
      stockpile,
      { kind: 'attribute', attribute: 'agility' },
      { kind: 'skill' },
      { kind: 'fifthSlot' },
      { kind: 'pockets' },
      { kind: 'memory' },
      { kind: 'heirloom' },
      { kind: 'artisan' },
    ]
    for (const item of kinds) {
      const save = rich(500)
      const viaBuy = hero(ok(reincarnate(ok(buyPurchase(save, 'hero-1', item.kind, item.attribute)), 'hero-1', null, [])))
      const viaPlan = hero(ok(reincarnate(save, 'hero-1', null, [item])))
      expect(viaPlan, item.kind).toEqual(viaBuy)
    }
  })

  it('Head Start differs from buying now only in the ending life: the new life is the same', () => {
    const save = rich(500)
    const viaBuy = hero(ok(reincarnate(ok(buyPurchase(save, 'hero-1', 'headStart')), 'hero-1', null, [])))
    const viaPlan = hero(ok(reincarnate(save, 'hero-1', null, [{ kind: 'headStart' }])))
    expect(viaPlan.progress).toEqual(viaBuy.progress)
    expect(viaPlan.purse).toEqual(viaBuy.purse)
    expect(viaPlan.purchases).toEqual(viaBuy.purchases)
    expect(viaPlan.legacy).toBeGreaterThanOrEqual(viaBuy.legacy)
  })

  it('still refuses while the craft queue is not empty, plan or not', () => {
    const save = rich()
    const queued = { ...save, heroes: save.heroes.map((h) => ({ ...h, purse: { ...h.purse, craftQueue: [{ id: 'job' } as never] } })) }
    const result = reincarnate(queued, 'hero-1', null, [stockpile])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('Wait for the crafters')
  })
})

describe('Head Start IV and V pay no Legacy for granted levels above 15 (Step 18.2)', () => {
  const tiered = (tier: number): SaveData => {
    const base = heroSave()
    return { ...base, heroes: base.heroes.map((h) => ({ ...h, purchases: { ...h.purchases, headStart: tier }, bossLossThisLife: true })) }
  }
  const reborn = (tier: number): SavedHero => {
    const next = ok(reincarnate(tiered(tier), 'hero-1', null))
    return hero(next)
  }
  const at = (entry: SavedHero, level: number) => legacyPreview({ ...entry, progress: { ...entry.progress, level, xp: 0 } }).fromLevel

  it('leaves tiers I to III as before and pays V 88 against 138 for III at level 70', () => {
    for (const tier of [1, 2, 3]) {
      expect(reborn(tier).unpaidLevels).toBeUndefined()
      expect(at(reborn(tier), 70)).toBe(138)
    }
    expect(reborn(4).unpaidLevels).toBe(10)
    expect(reborn(5).unpaidLevels).toBe(25)
    expect(at(reborn(4), 70)).toBe(118)
    expect(at(reborn(5), 70)).toBe(88)
  })

  it('pays an immediate reincarnation the same at III, IV and V', () => {
    for (const tier of [3, 4, 5]) expect(legacyPreview(reborn(tier)).fromLevel).toBe(28)
  })

  it('counts only the levels a mid-life purchase grants, and keeps them until reincarnation', () => {
    const base = tiered(3)
    const earned = { ...base, heroes: base.heroes.map((h) => ({ ...h, legacy: 500, progress: awardXp(h.progress, cumulativeXpToReachLevel(20)) })) }
    const four = ok(buyPurchase(earned, 'hero-1', 'headStart'))
    expect(hero(four).progress.level).toBe(25)
    expect(hero(four).unpaidLevels).toBe(5)
    const five = ok(buyPurchase(four, 'hero-1', 'headStart'))
    expect(hero(five).unpaidLevels).toBe(20)
    expect(legacyPreview(hero(five)).fromLevel).toBe(2 * 19)
    const parsed = parseSave(serializeSave(five))
    expect(parsed.ok && hero(parsed.data).unpaidLevels).toBe(20)
    const next = ok(reincarnate(five, 'hero-1', null))
    expect(hero(next).unpaidLevels).toBe(25)
  })

  it('grants nothing to a hero already above the tier, and clears the count when a life starts at 15 or lower', () => {
    const base = tiered(3)
    const high = { ...base, heroes: base.heroes.map((h) => ({ ...h, legacy: 500, progress: awardXp(h.progress, cumulativeXpToReachLevel(30)) })) }
    expect(hero(ok(buyPurchase(high, 'hero-1', 'headStart'))).unpaidLevels).toBeUndefined()
    const stale = { ...base, heroes: base.heroes.map((h) => ({ ...h, unpaidLevels: 10 })) }
    expect(hero(ok(reincarnate(stale, 'hero-1', null))).unpaidLevels).toBeUndefined()
  })

  it('applies a planned tier to the next life only', () => {
    const save = tiered(3)
    const rich500 = { ...save, heroes: save.heroes.map((h) => ({ ...h, legacy: 500 })) }
    const next = ok(reincarnate(rich500, 'hero-1', null, [{ kind: 'headStart' }]))
    expect(hero(next).progress.level).toBe(25)
    expect(hero(next).unpaidLevels).toBe(10)
  })
})
