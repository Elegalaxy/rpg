import { describe, expect, it } from 'vitest'

import { legs, nodes, routes } from '../content/world.ts'
import { gameDefs } from '../content/scenarios.ts'
import { stepExpedition, type ExpeditionState } from '../sim/expedition.ts'

import { selectedHero } from './character.ts'
import { blueprintForHero, startExpedition } from './expeditionSetup.ts'
import { bonusesDue, bossFaced, reincarnate, reincarnationBlock, SOVEREIGN_BONUS } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, type SaveData, type SavedHero } from './save.ts'
import { bossVictories, canStartRoute, nodeStatus, outcomeStats, outcomeSummary, recordProgress, routeInfo, settleExpedition } from './world.ts'

const BREACH = 'frontier-breach'

function heroSave(patch: Partial<SavedHero> = {}, discoveries: readonly string[] = []): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return {
    ...made.save,
    account: { ...made.save.account, discoveries: [...made.save.account.discoveries, ...discoveries] },
    heroes: made.save.heroes.map((hero) => ({ ...hero, ...patch })),
  }
}

function hero(save: SaveData): SavedHero {
  const found = selectedHero(save)
  if (found === null) throw new Error('no hero')
  return found
}

/** A run to the Breach with the first `count` fights won, walked home safely. */
function wonRun(save: SaveData, count: number): SaveData {
  const run = startExpedition(hero(save), BREACH, 1)
  run.history = run.opening.slice(0, count).map((fight, index) => ({ index, encounterId: fight.id, seed: index, outcome: 'victory' as const, durationMs: 1000 }))
  run.outcome = 'returned'
  return { ...save, expedition: run }
}

const ALL_FIGHTS = startExpedition(hero(heroSave()), BREACH, 1).opening.length

describe('the Frontier Breach', () => {
  it('is one leg past the Barrens, ending at the Sovereign after the fixed fights on the way', () => {
    expect(nodes[BREACH]).toMatchObject({ name: 'The Frontier Breach', kind: 'fracture', levels: { min: 38, max: 40 }, bossRevealedOn: 'arrival' })
    expect(nodes[BREACH]?.resource).toBeUndefined()
    expect(legs.filter((leg) => leg.to === BREACH).map((leg) => leg.from)).toEqual(['bloodthorn-barrens'])
    expect(routes[BREACH]?.nodeIds).toEqual(['greyhaven', 'splintered-road', 'bloodthorn-barrens', BREACH])
    const opening = startExpedition(hero(heroSave()), BREACH, 1).opening
    expect(opening.map((fight) => fight.id).slice(-2)).toEqual(['briar-matriarch', 'sundered-sovereign'])
  })

  it('hides the boss until arrival', () => {
    expect(routeInfo(BREACH, heroSave()).bossHidden).toBe(true)
    const shown = routeInfo(BREACH, heroSave({}, ['node:frontier-breach']))
    expect(shown.bossHidden).toBe(false)
    expect(shown.enemyNames).toContain('Sundered Sovereign')
  })

  it('opens only with the Matriarch beaten this life, not remembered from an earlier one', () => {
    const found = ['node:splintered-road', 'node:bloodthorn-barrens', 'node:frontier-breach']
    const remembered = heroSave({ rememberedEnemyIds: ['emberwrought-tyrant', 'briar-matriarch'] }, found)
    expect(nodeStatus(nodes[BREACH]!, remembered, hero(remembered))).toEqual({ state: 'locked', reason: 'Defeat Briar Matriarch first.' })
    expect(canStartRoute(remembered, BREACH)).toEqual({ ok: false, reason: 'The Frontier Breach: Defeat Briar Matriarch first.' })
    const beaten = heroSave({ defeatedEnemyIds: ['emberwrought-tyrant', 'briar-matriarch'] }, found)
    expect(nodeStatus(nodes[BREACH]!, beaten, hero(beaten)).state).toBe('discovered')
    expect(canStartRoute(beaten, BREACH)).toEqual({ ok: true })
  })

  it('is discovered once the Barrens are cleared', () => {
    const save = heroSave()
    const run = startExpedition(hero(save), 'bloodthorn-barrens', 1)
    run.history = run.opening.map((fight, index) => ({ index, encounterId: fight.id, seed: index, outcome: 'victory' as const, durationMs: 1000 }))
    const next = recordProgress({ ...save, expedition: run })
    expect(next.account.discoveries).toContain('node:frontier-breach')
  })

  it('does not give the Sovereign the Warden rank', () => {
    const blueprint = blueprintForHero(hero(heroSave({ echoRank: 4, fightRank: 3 })), BREACH)
    expect(blueprint.opening.at(-1)?.enemies[0]?.rank).toBe(0)
  })

  it('counts a win as the boss faced this life and pays the first clear and the Legacy bonus once', () => {
    const save = heroSave()
    const without = wonRun(save, ALL_FIGHTS - 1)
    expect(bossFaced(hero(settleExpedition(without)))).toBeNull()
    const run = wonRun(save, ALL_FIGHTS)
    expect(bossVictories(run.expedition!)).toEqual([{ bossId: 'sundered-sovereign', rank: 0 }])
    expect(outcomeStats(run.expedition!).bossWon).toBe(true)
    expect(outcomeStats(without.expedition!).bossWon).toBe(false)
    expect(outcomeSummary(run.expedition!).lines).toContain('You defeated a boss this life. You can now reincarnate.')
    expect(outcomeSummary(run.expedition!).lines.join(' ')).not.toContain('Warden')
    const settled = settleExpedition(run)
    expect(hero(settled).defeatedEnemyIds).toContain('sundered-sovereign')
    expect(hero(settled)).toMatchObject({ echoRank: 0, fightRank: 0, bossLossThisLife: false })
    expect(settled.account.milestones).not.toContain('first-warden-defeat')
    expect(hero(settled).firstClearIds).toContain(BREACH)
    expect(bossFaced(hero(settled))).toBe('won')
    expect(reincarnationBlock(settled, hero(settled))).toBeNull()
    expect(SOVEREIGN_BONUS).toBe(30)
    expect(bonusesDue(hero(settled))).toContainEqual({ id: 'boss:sundered-sovereign', text: 'First defeat of the Sundered Sovereign', amount: 30 })
    expect(() => assertSaveData(settled)).not.toThrow()
    const reborn = reincarnate(settled, hero(settled).id, null)
    if (!reborn.ok) throw new Error(reborn.reason)
    expect(hero(reborn.save).claimedBonuses).toContain('boss:sundered-sovereign')
    expect(bossFaced(hero(reborn.save))).toBeNull()
    const again = { ...hero(reborn.save), defeatedEnemyIds: ['sundered-sovereign'] }
    expect(bonusesDue(again).some((bonus) => bonus.id === 'boss:sundered-sovereign')).toBe(false)
  })

  it('counts a loss to the Sovereign as the boss faced, and keeps a run in progress loadable', () => {
    const save = heroSave({ retreatAtMost: null })
    const run: ExpeditionState = startExpedition(hero(save), BREACH, 1)
    run.encounterIndex = run.opening.length - 1
    run.phase = 'travel'
    run.travelMs = run.travelGapMs - 10
    const loaded = parseSave(JSON.stringify({ ...save, expedition: run }))
    expect(loaded.ok).toBe(true)
    const defs = gameDefs()
    for (let step = 0; step < 100_000 && run.outcome === 'ongoing'; step += 1) stepExpedition(run, defs)
    expect(run.outcome).toBe('defeat')
    const settled = settleExpedition({ ...save, expedition: run })
    expect(bossFaced(hero(settled))).toBe('lost')
    expect(reincarnationBlock(settled, hero(settled))).toBeNull()
  })
})
