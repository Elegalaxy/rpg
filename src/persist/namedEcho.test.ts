import { describe, expect, it } from 'vitest'

import { baseEnemyId, enemyDef, twistsAt } from '../content/twists.ts'
import { gameDefs } from '../content/scenarios.ts'

import { selectedHero } from './character.ts'
import { unitsFrom } from './contracts.ts'
import { CROWNED_BOSS_IDS, echoRanksOf } from './echoRanks.ts'
import { startExpedition } from './expeditionSetup.ts'
import { bonusesDue } from './reincarnation.ts'
import { createHero } from './roster.ts'
import { assertSaveData, newSave, parseSave, type SaveData, type SavedHero } from './save.ts'
import { bossVictories, bossWon, climbEchoDuringRun, gearWearOf, settleExpedition } from './world.ts'

const ROUTES: { [bossId: string]: string } = {
  'sundered-sovereign': 'frontier-breach',
  'pale-regent': 'throne-via-mere',
  'lightless-queen': 'wound-via-grotto',
  'last-arbiter': 'bench-via-gallery',
}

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

const atRank = (bossId: string, rank: number): SaveData => heroSave({ bossEchoRanks: { [bossId]: { rank, fight: rank } } })

/** A run on the boss's route that won every fight and killed everything in it. */
function won(save: SaveData, bossId: string): SaveData {
  const run = startExpedition(hero(save), ROUTES[bossId]!, 1)
  run.history = run.opening.map((fight, index) => ({
    index,
    encounterId: fight.id,
    seed: index,
    outcome: 'victory' as const,
    durationMs: 1,
    slain: fight.enemies.map((enemy) => enemy.defId),
  }))
  run.outcome = 'returned'
  return { ...save, expedition: run }
}

const bossDefId = (save: SaveData): string => save.expedition!.opening.at(-1)!.enemies[0]!.defId

describe('victory credit for twisted bosses', () => {
  it('fights the variant from the first twist rank on, and the base below it', () => {
    for (const bossId of CROWNED_BOSS_IDS) {
      const ids = [0, 1, 2, 3, 6].map((rank) => bossDefId(won(atRank(bossId, rank), bossId)))
      expect(ids).toEqual([bossId, bossId, `${bossId}~r2`, `${bossId}~r3`, `${bossId}~r3`])
      expect(twistsAt(bossId, 1)).toHaveLength(0)
      expect(twistsAt(bossId, 2)).toHaveLength(1)
      expect(twistsAt(bossId, 3)).toHaveLength(2)
      for (const id of ids) {
        expect(baseEnemyId(id)).toBe(bossId)
        expect(gameDefs().enemies[id]).toEqual(enemyDef(id))
        expect(enemyDef(id)!.name).toBe(enemyDef(bossId)!.name)
      }
    }
  })

  it.each([2, 3])('gives a rank %i twisted win everything the boss gives', (rank) => {
    for (const bossId of CROWNED_BOSS_IDS) {
      const save = won(atRank(bossId, rank), bossId)
      expect(bossDefId(save)).toBe(`${bossId}~r${rank}`)
      expect(bossWon(save.expedition!)).toBe(true)
      expect(bossVictories(save.expedition!)).toEqual([{ bossId, rank }])
      const settled = settleExpedition(save)
      expect(echoRanksOf(hero(settled), bossId)).toEqual({ rank: rank + 1, fight: rank + 1 })
      expect(hero(settled).defeatedEnemyIds).toContain(bossId)
      expect(hero(settled).defeatedEnemyIds.filter((id) => id.includes('~'))).toEqual([])
      expect(hero(settled).firstClearIds).toContain(`echo:${bossId}:${rank + 1}`)
      expect(bonusesDue(hero(settled)).map((bonus) => bonus.id)).toContain(`rank:${bossId}:${rank + 1}`)
      expect(unitsFrom(save.expedition!, { target: { kind: 'kill', enemyId: bossId } } as never)).toBe(1)
      // The boss fight wears gear as a boss fight does.
      expect(gearWearOf(save.expedition!)).toBe(gearWearOf(won(atRank(bossId, 0), bossId).expedition!))
      expect(() => assertSaveData(settled)).not.toThrow()
    }
  })

  it('loads a save with a twisted run under way', () => {
    const save = won(atRank('pale-regent', 3), 'pale-regent')
    save.expedition!.history = []
    const loaded = parseSave(JSON.stringify(save))
    if (!loaded.ok) throw new Error(loaded.reason)
    expect(bossDefId(loaded.data)).toBe('pale-regent~r3')
  })

  it('keeps the fights ahead in a run unchanged when a rank climbs', () => {
    const save = won(heroSave({ autoRun: true, autoRunMode: 'endless', bossEchoRanks: { 'pale-regent': { rank: 1, fight: 1 } } }), 'pale-regent')
    const run = save.expedition!
    run.draw = [structuredClone(run.opening.at(-1)!)]
    run.outcome = 'ongoing'
    run.encounterIndex = run.opening.length
    const climbed = climbEchoDuringRun(save)
    expect(climbed.expedition!.draw[0]!.enemies[0]).toMatchObject({ defId: 'pale-regent' })
    expect(climbed.heroes[0]!.bossEchoRanks?.['pale-regent']).toEqual({ rank: 2, fight: 2 })
    // The fight already won keeps what it was fought as.
    expect(bossDefId(climbed)).toBe('pale-regent')
  })
})
