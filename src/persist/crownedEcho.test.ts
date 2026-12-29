import { describe, expect, it } from 'vitest'

import { gameDefs } from '../content/scenarios.ts'
import { stepExpedition } from '../sim/expedition.ts'
import { assertEnemyDef } from '../sim/enemyAi.ts'

import { selectedHero } from './character.ts'
import { CROWNED_BOSS_IDS, echoBossOfRoute, echoClimbRoute, echoRanksOf } from './echoRanks.ts'
import { blueprintForHero, startExpedition } from './expeditionSetup.ts'
import { echoRewardsDue, firstClearLabel, parseEchoRewardId } from './firstClear.ts'
import { momentsBetween } from './moments.ts'
import { checkPreparation, draftFor } from './preparation.ts'
import { bonusesDue, reincarnate } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, type SaveData, type SavedHero } from './save.ts'
import { autoRunDefeatNote, outcomeSummary, settleExpedition } from './world.ts'

const ROUTES: { [bossId: string]: string } = {
  'sundered-sovereign': 'frontier-breach',
  'pale-regent': 'throne-via-mere',
  'lightless-queen': 'wound-via-grotto',
  'last-arbiter': 'bench-via-gallery',
}
const routeOf = (bossId: string): string => ROUTES[bossId]!

function heroSave(patch: Partial<SavedHero> = {}): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return { ...made.save, heroes: made.save.heroes.map((hero) => ({ ...hero, ...patch })) }
}

function hero(save: SaveData): SavedHero {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

/** A run on the boss's route that won every fight, with the boss fought at its chosen rank. */
function won(save: SaveData, bossId: string): SaveData {
  const run = startExpedition(hero(save), routeOf(bossId), 1)
  run.history = run.opening.map((fight, index) => ({ index, encounterId: fight.id, seed: index, outcome: 'victory' as const, durationMs: 1 }))
  run.outcome = 'returned'
  return { ...save, expedition: run }
}

describe('Echo ranks of the four late bosses', () => {
  it('has a route for each boss, and Echo climb keeps it', () => {
    for (const bossId of CROWNED_BOSS_IDS) {
      expect(echoBossOfRoute(routeOf(bossId))).toBe(bossId)
      expect(echoClimbRoute(routeOf(bossId))).toBe(routeOf(bossId))
    }
    expect(echoClimbRoute('fracture-via-grove')).toBe('fracture-via-bastion')
    expect(echoClimbRoute('splintered-road')).toBe('fracture-via-bastion')
  })

  it('grows each boss by its own factor per rank, and leaves rank 0 alone', () => {
    const defs = gameDefs()
    const growth = { 'sundered-sovereign': 1.36, 'pale-regent': 1.26, 'lightless-queen': 1.15, 'last-arbiter': 1.19 }
    for (const bossId of CROWNED_BOSS_IDS) {
      const stats = (fight: number) => {
        const run = startExpedition(hero(heroSave({ bossEchoRanks: { [bossId]: { rank: 3, fight } } })), routeOf(bossId), 1)
        run.encounterIndex = run.opening.length - 1
        run.phase = 'travel'
        run.travelMs = run.travelGapMs - 10
        stepExpedition(run, defs)
        stepExpedition(run, defs)
        const boss = run.combat!.enemies[0]!
        return { rank: boss.rank, maxHp: boss.maxHp, power: boss.power }
      }
      const base = stats(0)
      const third = stats(3)
      const factor = growth[bossId as keyof typeof growth] ** 3
      expect([base.rank, third.rank]).toEqual([0, 3])
      expect(third.maxHp / base.maxHp).toBeCloseTo(factor, 2)
      expect(third.power / base.power).toBeCloseTo(factor, 1)
    }
  })

  it('refuses a growth below 1', () => {
    const def = gameDefs().enemies['pale-regent']!
    expect(() => assertEnemyDef(def)).not.toThrow()
    expect(() => assertEnemyDef({ ...def, echoGrowth: 0.9 })).toThrow(/echo growth/)
    expect(() => assertEnemyDef({ ...def, echoGrowth: Number.NaN })).toThrow(/echo growth/)
  })

  it('loads an old save unchanged and checks the new map', () => {
    const old = heroSave({ echoRank: 3, fightRank: 2 })
    const loaded = parseSave(JSON.stringify(old))
    if (!loaded.ok) throw new Error(loaded.reason)
    expect(hero(loaded.data).bossEchoRanks).toBeUndefined()
    expect(hero(loaded.data)).toMatchObject({ echoRank: 3, fightRank: 2 })
    const withRanks = parseSave(JSON.stringify(heroSave({ bossEchoRanks: { 'pale-regent': { rank: 2, fight: 1 } } })))
    expect(withRanks.ok).toBe(true)
    expect(() => assertSaveData(heroSave({ bossEchoRanks: { 'pale-regent': { rank: 1, fight: 2 } } }))).toThrow(/above the Echo rank/)
    expect(() => assertSaveData(heroSave({ bossEchoRanks: { 'fractured-warden': { rank: 1, fight: 1 } } }))).toThrow(/unknown boss/)
  })

  it('unlocks the next rank of that boss only, pays its reward once, and leaves the Warden alone', () => {
    const settled = settleExpedition(won(heroSave({ echoRank: 2, fightRank: 1 }), 'pale-regent'))
    expect(hero(settled)).toMatchObject({ echoRank: 2, fightRank: 1, bossEchoRanks: { 'pale-regent': { rank: 1, fight: 1 } } })
    expect(hero(settled).firstClearIds).toContain('echo:pale-regent:1')
    // The Warden's own ranks 1 and 2 were unpaid and are paid under their old ids.
    expect(hero(settled).firstClearIds).toContain('echo:2')
    expect(echoRewardsDue(hero(settled))).toEqual([])
    expect(settled.account.milestones).not.toContain('first-warden-defeat')
    expect(() => assertSaveData(settled)).not.toThrow()
    const next = settleExpedition(won(settled, 'pale-regent'))
    expect(echoRanksOf(hero(next), 'pale-regent')).toEqual({ rank: 2, fight: 2 })
    expect(echoRanksOf(hero(next), 'last-arbiter')).toEqual({ rank: 0, fight: 0 })
    expect(outcomeSummary(won(next, 'pale-regent').expedition!).lines).toContain('The Pale Regent fell at Echo rank 2. Echo rank 3 is unlocked.')
    expect(momentsBetween(settled, next).map((moment) => ('text' in moment ? moment.text : ''))).toContain('The Pale Regent fell. Echo rank 2 is unlocked.')
    expect(momentsBetween(settled, next).map((moment) => ('text' in moment ? moment.text : ''))).toContain('Pale Regent Echo rank 2: 1 free upgrade')
  })

  it('reaches the first Warden milestone only by beating the Warden', () => {
    for (const bossId of CROWNED_BOSS_IDS) {
      expect(settleExpedition(won(heroSave(), bossId)).account.milestones).not.toContain('first-warden-defeat')
    }
    const run = startExpedition(hero(heroSave()), 'fracture-via-bastion', 1)
    run.history = run.opening.map((fight, index) => ({ index, encounterId: fight.id, seed: index, outcome: 'victory' as const, durationMs: 1 }))
    run.outcome = 'returned'
    expect(settleExpedition({ ...heroSave(), expedition: run }).account.milestones).toContain('first-warden-defeat')
  })

  it('climbs a late boss route while Echo climb is on', () => {
    const save = heroSave({ autoRun: true, autoRunMode: 'echo', bossEchoRanks: { 'last-arbiter': { rank: 4, fight: 1 } } })
    const settled = settleExpedition(won(save, 'last-arbiter'))
    expect(echoRanksOf(hero(settled), 'last-arbiter')).toEqual({ rank: 4, fight: 2 })
    const lost = won(save, 'last-arbiter').expedition!
    lost.bossLossThisLife = true
    expect(autoRunDefeatNote(hero(save), lost)).toBe('the Last Arbiter won.')
  })

  it('lets the hero choose a rank up to the unlocked one', () => {
    const saved = hero(heroSave({ bossEchoRanks: { 'pale-regent': { rank: 2, fight: 0 } } }))
    expect(draftFor(saved).bossRanks).toEqual({ 'pale-regent': '0' })
    expect(draftFor(hero(heroSave())).bossRanks).toBeUndefined()
    const check = (value: string) => checkPreparation(saved, { ...draftFor(saved), bossRanks: { 'pale-regent': value } })
    expect(check('9')).toMatchObject({ ok: true, hero: { bossEchoRanks: { 'pale-regent': { rank: 2, fight: 2 } } } })
    expect(check('1.5').ok).toBe(false)
    const chosen = check('2')
    if (!chosen.ok) throw new Error(chosen.errors.join(' '))
    expect(blueprintForHero(chosen.hero, 'throne-via-mere').opening.at(-1)!.enemies[0]!.rank).toBe(2)
  })

  it('pays Legacy up to rank 10 per boss and resets the ranks at reincarnation', () => {
    const save = heroSave({ bossEchoRanks: { 'sundered-sovereign': { rank: 12, fight: 12 } }, bossLossThisLife: true })
    const ids = bonusesDue(hero(save)).map((bonus) => bonus.id).filter((id) => id.startsWith('rank:'))
    expect(ids).toHaveLength(10)
    expect(ids).toContain('rank:sundered-sovereign:10')
    const result = reincarnate(save, hero(save).id, null)
    if (!result.ok) throw new Error(result.reason)
    expect(hero(result.save).bossEchoRanks).toBeUndefined()
    expect(hero(result.save).claimedBonuses).toContain('rank:sundered-sovereign:10')
  })

  it('names the reward ids', () => {
    expect(parseEchoRewardId('echo:4')).toEqual({ bossId: 'fractured-warden', rank: 4 })
    expect(parseEchoRewardId('echo:pale-regent:3')).toEqual({ bossId: 'pale-regent', rank: 3 })
    expect(firstClearLabel('echo:pale-regent:3', undefined)).toBe('Pale Regent Echo rank 3 (milestone)')
    expect(firstClearLabel('echo:5', undefined)).toBe('Echo rank 5 (milestone)')
  })
})
