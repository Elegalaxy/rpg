import { describe, expect, it } from 'vitest'

import { classWebs } from '../content/webs/index.ts'
import { HERO_CLASSES, type HeroClass } from '../sim/constants.ts'

import { confirmationText, grantPoints, nodeViews, selectedHero, takeNode } from './character.ts'
import { blueprintForHero, startExpedition } from './expeditionSetup.ts'
import { restorePlan, withSavedPlan } from './nextLifePlan.ts'
import { SECOND_KEYSTONE_COST, buyPurchase, stageNextLife } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { newSave, parseSave, serializeSave, type SaveData } from './save.ts'

function heroSave(classId: HeroClass, legacy = 500): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId })
  if (!made.ok) throw new Error(made.reason)
  const save = grantPoints(made.save, 'hero-1', 0, 15)
  return { ...save, heroes: save.heroes.map((hero) => ({ ...hero, legacy })) }
}

const hero = (save: SaveData) => selectedHero(save)!
const view = (save: SaveData, id: string) => nodeViews(hero(save)).find((entry) => entry.node.id === id)!

function take(save: SaveData, nodeId: string): SaveData {
  const result = takeNode(save, 'hero-1', nodeId)
  if (!result.ok) throw new Error(result.reason)
  return result.save
}

function buy(save: SaveData): SaveData {
  const result = buyPurchase(save, 'hero-1', 'keystone')
  if (!result.ok) throw new Error(result.reason)
  return result.save
}

/** The first four nodes of every cluster, so that each keystone is one take away. */
function ready(classId: HeroClass, save = heroSave(classId)): SaveData {
  return classWebs[classId].nodes.filter((node) => !node.keystone).reduce((next, node) => take(next, node.id), save)
}

const keystones = (classId: HeroClass) => classWebs[classId].nodes.filter((node) => node.keystone).map((node) => node.id)
const BULWARK = 'spellblade-arcane-bulwark'

describe('Second Keystone (Step 18.2)', () => {
  it('costs 150, is bought once and applies to the current life', () => {
    expect(SECOND_KEYSTONE_COST).toBe(150)
    const bought = buy(heroSave('warrior'))
    expect(hero(bought).legacy).toBe(350)
    expect(hero(bought).purchases.secondKeystone).toBe(true)
    expect(buyPurchase(bought, 'hero-1', 'keystone')).toMatchObject({ ok: false })
    expect(buyPurchase(heroSave('warrior', 149), 'hero-1', 'keystone')).toMatchObject({ ok: false })
  })

  it('allows every pair without Arcane Bulwark, never a third, and starts a fight', () => {
    for (const classId of HERO_CLASSES) {
      const ids = keystones(classId).filter((id) => id !== BULWARK)
      let save = ready(classId, buy(heroSave(classId)))
      save = take(take(save, ids[0]!), ids[1]!)
      const rest = keystones(classId).find((id) => id !== ids[0] && id !== ids[1])!
      expect(view(save, rest).preview.canTake).toBe(false)
      expect(takeNode(save, 'hero-1', rest).ok).toBe(false)
      const blueprint = blueprintForHero(hero(save), 'splintered-road')
      expect(blueprint.hero.allocatedNodeIds).toEqual(expect.arrayContaining([ids[0], ids[1]]))
      expect(() => startExpedition(hero(save), 'splintered-road', 1)).not.toThrow()
      expect(parseSave(serializeSave(save)).ok).toBe(true)
    }
  })

  it('never pairs Arcane Bulwark, in either order, and still allows it alone', () => {
    const others = keystones('spellblade').filter((id) => id !== BULWARK)
    const save = ready('spellblade', buy(heroSave('spellblade')))

    const bulwarkFirst = take(save, BULWARK)
    for (const id of others) {
      expect(view(bulwarkFirst, id).preview.canTake).toBe(false)
      expect(takeNode(bulwarkFirst, 'hero-1', id).ok).toBe(false)
    }
    for (const id of others) {
      const otherFirst = take(save, id)
      expect(view(otherFirst, BULWARK).preview.canTake).toBe(false)
      expect(takeNode(otherFirst, 'hero-1', BULWARK).ok).toBe(false)
    }
    expect(confirmationText(view(save, BULWARK), hero(save))).toContain('can never be one of two keystones')
    expect(view(save, others[0]!).preview.blockedKeystoneIds).toEqual([BULWARK])
    expect(view(take(save, others[0]!), others[1]!).preview.blockedKeystoneIds).toEqual([BULWARK])
  })

  it('opens the second keystone for a hero who already holds one', () => {
    const [first, second] = keystones('warrior')
    const one = take(ready('warrior'), first!)
    expect(takeNode(one, 'hero-1', second!).ok).toBe(false)
    expect(takeNode(buy(one), 'hero-1', second!).ok).toBe(true)
  })

  it('is planned, restored and removed like any other purchase, and old saves load unchanged', () => {
    const save = heroSave('mage')
    const staged = stageNextLife(hero(save), [{ kind: 'keystone' }])
    expect(staged.ok && staged.hero.purchases.secondKeystone).toBe(true)
    expect(staged.ok && staged.spent).toBe(150)
    expect(stageNextLife(hero(save), [{ kind: 'keystone' }, { kind: 'keystone' }]).ok).toBe(false)
    const planned = withSavedPlan(hero(save), [{ kind: 'keystone' }], [])
    expect(restorePlan(planned).plan).toEqual([{ kind: 'keystone' }])
    expect(restorePlan({ ...planned, purchases: { ...planned.purchases, secondKeystone: true } }).plan).toEqual([])
    const text = serializeSave(save)
    expect(text).not.toContain('secondKeystone')
    const parsed = parseSave(text)
    expect(parsed.ok && parsed.data).toEqual(save)
  })
})
