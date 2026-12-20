import { describe, expect, it } from 'vitest'

import { BOARD_SIZE, MAX_ACTIVE_CONTRACTS, boardPool, contractZone, contractList, contracts, rewardFor, rollContract, targetKey, type ContractDef } from '../content/contracts.ts'
import { createRng, nextFloat } from '../sim/rng.ts'
import { encounters } from '../content/encounters.ts'
import { enemies } from '../content/enemies.ts'
import { gameDefs } from '../content/scenarios.ts'
import { HAILSTONE_BARROW_NODE, SHIVERGLASS_MERE_NODE, nodes } from '../content/world.ts'
import { stepExpedition } from '../sim/expedition.ts'
import { awardXp, xpFromEnemies } from '../sim/progression.ts'
import { humanOrdinaryXp } from '../sim/races/human.ts'

import { selectedHero } from './character.ts'
import { abandonContract, acceptContract, addContractProgress, collectContract, contractTrack, isComplete, pendingContractProgress, refreshBoard, unitsFrom, withFilledBoard } from './contracts.ts'
import { startExpedition } from './expeditionSetup.ts'
import { createHero } from './roster.ts'
import { assertSaveData, contractFor, newSave, parseSave, serializeSave, type SaveData, purseOf, updatePurse } from './save.ts'
import { outcomeSummary, settleExpedition } from './world.ts'

/** A new hero whose board holds the six old fixed contracts, so tests can name them. */
function heroSave(race: 'human' | 'elf' = 'human'): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race, classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return updatePurse(made.save, { board: contractList.map((def) => ({ ...def })) })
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

function withRun(save: SaveData, routeId: string) {
  return { ...save, expedition: startExpedition(hero(save), routeId, 1) }
}

function victories(save: SaveData, count: number): SaveData {
  const run = save.expedition!
  run.history = run.opening.slice(0, count).map((encounter, index) => ({
    index,
    encounterId: encounter.id,
    seed: index,
    outcome: 'victory' as const,
    durationMs: 1000,
  }))
  return save
}

describe('the contract board', () => {
  it('keeps the six old fixed contracts, with their rewards, for saves that hold one', () => {
    expect(contractList.map((def) => def.id)).toEqual([
      'cull-the-pack',
      'clear-the-shards',
      'hunt-deserters',
      'thicket-sweep',
      'bastion-patrol',
      'break-the-elite',
    ])
    expect(rewardFor(6, 6, 'hide')).toEqual({ xp: 61, gold: 36, materialId: 'hide', materialQuantity: 3 })
    expect(contracts['clear-the-shards']!.reward).toEqual({ xp: 53, gold: 24, materialId: 'shard', materialQuantity: 4 })
    expect(contracts['hunt-deserters']!.reward).toEqual({ xp: 31, gold: 18, materialId: 'scrap', materialQuantity: 2 })
    expect(contracts['thicket-sweep']!.reward).toEqual({ xp: 60, gold: 40, materialId: 'hide', materialQuantity: 2 })
    expect(contracts['bastion-patrol']!.reward).toEqual({ xp: 70, gold: 48, materialId: 'shard', materialQuantity: 2 })
    expect(contracts['break-the-elite']!.reward).toEqual({ xp: 20, gold: 14, materialId: 'scrap', materialQuantity: 1 })
    expect(rewardFor(3, 1, 'scrap').materialQuantity).toBe(2)
    expect(rewardFor(4, 1, 'scrap').materialQuantity).toBe(2)
  })

  it('names only enemies, encounters, and nodes that exist', () => {
    const encounterEnemies = new Set(Object.values(encounters).flatMap((encounter) => encounter.members.map((member) => member.enemyId)))
    for (const def of contractList) {
      const target = def.target
      if (target.kind === 'kill') {
        expect(enemies[target.enemyId], def.id).toBeDefined()
        expect(encounterEnemies.has(target.enemyId), def.id).toBe(true)
      } else if (target.kind === 'fights') {
        expect(nodes[target.nodeId]?.encounterIds.length, def.id).toBeGreaterThan(0)
      } else if (target.kind === 'encounters') {
        for (const id of target.encounterIds) expect(encounters[id], def.id).toBeDefined()
      }
      expect(def.count).toBeGreaterThan(0)
    }
  })
})

describe('taking and collecting', () => {
  it('accepts up to three, refuses a repeat, and lets one be abandoned', () => {
    let save = heroSave()
    save = ok(acceptContract(save, 'cull-the-pack'))
    expect(acceptContract(save, 'cull-the-pack')).toEqual({ ok: false, reason: 'You already have that contract.' })
    save = ok(acceptContract(save, 'clear-the-shards'))
    save = ok(acceptContract(save, 'hunt-deserters'))
    expect(purseOf(save).contracts).toHaveLength(MAX_ACTIVE_CONTRACTS)
    expect(acceptContract(save, 'thicket-sweep')).toEqual({ ok: false, reason: 'You can have at most 3 contracts at once.' })
    expect(acceptContract(save, 'nothing')).toEqual({ ok: false, reason: 'That contract is not on the board.' })
    const fewer = ok(abandonContract(save, 'clear-the-shards'))
    expect(purseOf(fewer).contracts.map((entry) => entry.contractId)).toEqual(['cull-the-pack', 'hunt-deserters'])
    expect(abandonContract(fewer, 'clear-the-shards')).toEqual({ ok: false, reason: 'You do not have that contract.' })
    expect(() => assertSaveData(save)).not.toThrow()
  })

  it('pays gold, materials, and XP to the collecting hero, then frees the contract', () => {
    let save = ok(acceptContract(heroSave(), 'hunt-deserters'))
    expect(collectContract(save, 'hero-1', 'hunt-deserters')).toEqual({
      ok: false,
      reason: 'Hunt Deserters is not finished: 0 of 3.',
    })
    save = updatePurse(save, { contracts: [{ contractId: 'hunt-deserters', progress: 3 }] })
    expect(isComplete(purseOf(save).contracts[0]!, contracts['hunt-deserters'])).toBe(true)
    const paid = ok(collectContract(save, 'hero-1', 'hunt-deserters'))
    expect(purseOf(paid).gold).toBe(18)
    expect(purseOf(paid).materials).toEqual({ scrap: 2 })
    expect(purseOf(paid).contracts).toEqual([])
    expect(hero(paid).progress).toEqual(awardXp(hero(save).progress, 31))
    expect(purseOf(paid).board.some((entry) => entry.id === 'hunt-deserters')).toBe(false)
    expect(acceptContract(paid, 'hunt-deserters')).toEqual({ ok: false, reason: 'That contract is not on the board.' })
    expect(collectContract(save, 'nobody', 'hunt-deserters')).toEqual({ ok: false, reason: 'Select a hero to collect the reward.' })
    expect(() => assertSaveData(paid)).not.toThrow()
    expect(parseSave(serializeSave(paid)).ok).toBe(true)
  })

  it('is closed while an expedition runs', () => {
    const save = withRun(heroSave(), 'splintered-road')
    const shut = { ok: false, reason: 'The contract board is closed while an expedition is running.' }
    expect(acceptContract(save, 'cull-the-pack')).toEqual(shut)
    expect(abandonContract(save, 'cull-the-pack')).toEqual(shut)
    expect(collectContract(save, 'hero-1', 'cull-the-pack')).toEqual(shut)
  })

  it('rejects a bad contract list in a save', () => {
    const save = ok(acceptContract(heroSave(), 'cull-the-pack'))
    const raw = JSON.parse(serializeSave(save)) as { heroes: { purse: { contracts: Record<string, unknown>[] } }[] }
    raw.heroes[0]!.purse.contracts[0]!.contractId = 'nothing'
    expect(parseSave(JSON.stringify(raw))).toMatchObject({ ok: false, reason: expect.stringMatching(/contract id is unknown/) })
    raw.heroes[0]!.purse.contracts[0]!.contractId = 'cull-the-pack'
    raw.heroes[0]!.purse.contracts[0]!.progress = 99
    expect(parseSave(JSON.stringify(raw))).toMatchObject({ ok: false, reason: expect.stringMatching(/past its target/) })
  })
})

describe('progress from expeditions', () => {
  it('counts kills, node fights, and elites from won fights only', () => {
    const save = victories(withRun(heroSave(), 'fracture-via-grove'), 5)
    const run = save.expedition!
    expect(unitsFrom(run, contracts['cull-the-pack']!)).toBe(2)
    expect(unitsFrom(run, contracts['clear-the-shards']!)).toBe(2)
    expect(unitsFrom(run, contracts['hunt-deserters']!)).toBe(1)
    expect(unitsFrom(run, contracts['thicket-sweep']!)).toBe(2)
    expect(unitsFrom(run, contracts['bastion-patrol']!)).toBe(0)
    expect(unitsFrom(run, contracts['break-the-elite']!)).toBe(1)
    run.history[4]!.outcome = 'defeat'
    run.history[1]!.outcome = 'retreat'
    expect(unitsFrom(run, contracts['cull-the-pack']!)).toBe(0)
    expect(unitsFrom(run, contracts['break-the-elite']!)).toBe(0)
    expect(unitsFrom(run, contracts['thicket-sweep']!)).toBe(1)
  })

  it('adds progress when an expedition is settled, never past the target, and even after a defeat', () => {
    let save = heroSave()
    for (const id of ['cull-the-pack', 'break-the-elite', 'thicket-sweep']) save = ok(acceptContract(save, id))
    save = victories(withRun(save, 'fracture-via-grove'), 5)
    save.expedition!.outcome = 'defeat'
    save.expedition!.history.push({ index: 5, encounterId: 'fractured-warden', seed: 9, outcome: 'defeat', durationMs: 1 })
    const settled = settleExpedition(save)
    const progress = Object.fromEntries(purseOf(settled).contracts.map((entry) => [entry.contractId, entry.progress]))
    expect(progress).toEqual({ 'cull-the-pack': 2, 'break-the-elite': 1, 'thicket-sweep': 2 })
    const again = addContractProgress(addContractProgress(settled, save.expedition!), save.expedition!)
    expect(purseOf(again).contracts.find((entry) => entry.contractId === 'break-the-elite')?.progress).toBe(1)
    expect(purseOf(again).contracts.find((entry) => entry.contractId === 'cull-the-pack')?.progress).toBe(6)
    expect(() => assertSaveData(again)).not.toThrow()
  })

  it('adds progress only to contracts that are active', () => {
    const save = victories(withRun(heroSave(), 'splintered-road'), 3)
    expect(addContractProgress(save, save.expedition!)).toBe(save)
  })

  it('lists every active contract and counts pending units from a live run', () => {
    let save = heroSave()
    for (const id of ['cull-the-pack', 'bastion-patrol']) save = ok(acceptContract(save, id))
    expect(contractTrack(save, null).map((row) => [row.contractId, row.progress, row.pending, row.count])).toEqual([
      ['cull-the-pack', 0, 0, 6],
      ['bastion-patrol', 0, 0, 4],
    ])
    save = victories(withRun(save, 'fracture-via-grove'), 5)
    const rows = contractTrack(save, save.expedition)
    expect(rows.find((row) => row.contractId === 'cull-the-pack')).toMatchObject({ pending: 2, progress: 0, count: 6 })
    expect(rows.find((row) => row.contractId === 'bastion-patrol')).toMatchObject({ pending: 0, progress: 0, count: 4 })
    expect(pendingContractProgress(save, save.expedition!).map((row) => row.contractId)).toEqual(['cull-the-pack'])
  })
})

describe('experience from fights', () => {
  function playFirstFight(race: 'human' | 'elf', seed: number) {
    const base = heroSave(race)
    const run = startExpedition(hero(base), 'splintered-road', seed)
    const defs = gameDefs()
    let members: { xp: number; level: number; summon: boolean }[] = []
    let guard = 0
    while (run.history.length === 0 && run.outcome === 'ongoing' && guard < 100_000) {
      stepExpedition(run, defs)
      if (run.combat !== null && members.length === 0) {
        members = run.combat.enemies.map((enemy) => ({ xp: enemy.xp, level: enemy.level, summon: enemy.summon }))
      }
      guard += 1
    }
    return { base, run, members }
  }

  it('awards the encounter XP for a won fight, with the Human bonus, and adds it at settle', () => {
    let proved = false
    for (let seed = 1; seed < 60 && !proved; seed += 1) {
      const { base, run, members } = playFirstFight('human', seed)
      if (run.history[0]?.outcome !== 'victory') continue
      proved = true
      const spirit = hero(base).progress.attributes.spirit
      expect(run.xpEarned).toBe(humanOrdinaryXp(1, spirit, members, []))
      expect(run.xpEarned).toBeGreaterThan(xpFromEnemies(1, spirit, members) - 1)
      const save = { ...base, expedition: run }
      run.outcome = 'returned'
      const settled = settleExpedition(save)
      expect(hero(settled).progress).toEqual(awardXp(hero(base).progress, run.xpEarned ?? 0))
      expect(run.xpEarned ?? 0).toBeGreaterThan(0)
      expect(outcomeSummary(run).lines).toContain(`Experience earned: ${run.xpEarned}.`)
    }
    expect(proved).toBe(true)
  })

  it('gives a non-Human the plain encounter XP and keeps XP after a defeat', () => {
    let proved = false
    for (let seed = 1; seed < 80 && !proved; seed += 1) {
      const { base, run, members } = playFirstFight('elf', seed)
      if (run.history[0]?.outcome !== 'victory') continue
      proved = true
      expect(run.xpEarned).toBe(xpFromEnemies(1, hero(base).progress.attributes.spirit, members))
      run.outcome = 'defeat'
      run.history.push({ index: 1, encounterId: 'wolf-pair', seed: 2, outcome: 'defeat', durationMs: 1 })
      const settled = settleExpedition({ ...base, expedition: run })
      expect(hero(settled).progress).toEqual(awardXp(hero(base).progress, run.xpEarned ?? 0))
      expect(run.xpEarned ?? 0).toBeGreaterThan(0)
    }
    expect(proved).toBe(true)
  })

  it('adds no experience line when none was earned', () => {
    const run = startExpedition(hero(heroSave()), 'splintered-road', 1)
    run.outcome = 'returned'
    expect(outcomeSummary(run).lines.some((line) => line.startsWith('Experience earned'))).toBe(false)
  })
})

describe('the rolled board', () => {
  const ROAD = ['node:greyhaven', 'node:splintered-road']
  const ALL = [...ROAD, 'node:withered-grove', 'node:fallen-bastion']

  function fresh(name = 'Ash'): SaveData {
    const made = createHero(newSave(), { name, race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    return made.save
  }

  function rolls(discoveries: readonly string[], times: number): ContractDef[] {
    const rng = createRng(7)
    const out: ContractDef[] = []
    for (let index = 0; index < times; index += 1) {
      const offer = rollContract(`t-${index}`, discoveries, () => nextFloat(rng))
      if (offer !== null) out.push(offer)
    }
    return out
  }

  it('gives a new hero four different Road offers, the same each time', () => {
    const board = purseOf(fresh()).board
    expect(board).toHaveLength(BOARD_SIZE)
    expect(new Set(board.map((def) => targetKey(def.target))).size).toBe(BOARD_SIZE)
    expect(purseOf(fresh()).board).toEqual(board)
    for (const def of board) {
      expect(def.target.kind === 'kill' ? ['fracture-shardling', 'starved-wolf', 'deserter'] : ['splintered-road']).toContain(
        def.target.kind === 'kill' ? def.target.enemyId : def.target.kind === 'fights' ? def.target.nodeId : 'elite',
      )
    }
  })

  it('rolls counts and rewards inside the decided ranges', () => {
    const offers = rolls(ALL, 400)
    const kinds = new Set(offers.map((def) => def.target.kind))
    expect([...kinds].sort()).toEqual(['encounters', 'fights', 'kill'])
    const monsters = new Set(offers.flatMap((def) => (def.target.kind === 'kill' ? [def.target.enemyId] : [])))
    expect([...monsters].sort()).toEqual(['blight-spider', 'deserter', 'fallen-arbalist', 'fracture-shardling', 'hollow-sentry', 'starved-wolf', 'thornbeast'])
    for (const def of offers) {
      if (def.target.kind === 'kill') {
        const paired = def.target.enemyId === 'fracture-shardling'
        expect(def.count).toBeGreaterThanOrEqual(paired ? 6 : 3)
        expect(def.count).toBeLessThanOrEqual(paired ? 16 : 8)
        if (paired) expect(def.count % 2).toBe(0)
      } else if (def.target.kind === 'fights') {
        expect(def.count).toBeGreaterThanOrEqual(3)
        expect(def.count).toBeLessThanOrEqual(6)
      } else {
        expect(def.count).toBe(1)
      }
      const base = rewardFor(def.count, def.level, def.reward.materialId)
      expect(def.reward.gold).toBeGreaterThanOrEqual(Math.floor(base.gold * 0.8))
      expect(def.reward.gold).toBeLessThanOrEqual(Math.ceil(base.gold * 1.3))
      expect(def.reward.materialQuantity).toBeGreaterThanOrEqual(1)
    }
    const elites = offers.filter((def) => def.target.kind === 'encounters').length
    expect(elites / offers.length).toBeGreaterThan(0.06)
    expect(elites / offers.length).toBeLessThan(0.2)
  })

  it('counts drawn fights past the fixed ones toward a Patrol of the last zone', () => {
    const run = startExpedition(hero(fresh()), 'splintered-road', 1)
    run.history = [0, 1, 2, 3, 4].map((index) => ({ index, encounterId: index < 3 ? run.opening[index]!.id : 'road-mixed', seed: index, outcome: 'victory' as const, durationMs: 1 }))
    expect(unitsFrom(run, { ...contracts['thicket-sweep']!, target: { kind: 'fights', nodeId: 'splintered-road' } })).toBe(5)
  })

  it('offers nothing past the Road until a zone is discovered', () => {
    for (const def of rolls(ROAD, 200)) {
      expect(def.target.kind).not.toBe('encounters')
      if (def.target.kind === 'fights') expect(def.target.nodeId).toBe('splintered-road')
    }
    expect(rollContract('none', [], () => 0.5)).toBeNull()
  })

  it('refills a collected or abandoned slot and rerolls untaken offers on return', () => {
    let save = fresh()
    const [first, second] = purseOf(save).board
    save = ok(acceptContract(save, first!.id))
    const abandoned = ok(abandonContract(save, first!.id))
    expect(purseOf(abandoned).board).toHaveLength(BOARD_SIZE)
    expect(purseOf(abandoned).board.some((def) => def.id === first!.id)).toBe(false)

    save = ok(acceptContract(save, second!.id))
    save = withRun(save, 'splintered-road')
    save.expedition!.outcome = 'returned'
    const settled = settleExpedition(save)
    const board = purseOf(settled).board
    expect(board).toHaveLength(BOARD_SIZE)
    expect(board.map((def) => def.id)).toEqual(expect.arrayContaining([first!.id, second!.id]))
    expect(board.filter((def) => def.id !== first!.id && def.id !== second!.id).every((def) => !purseOf(save).board.some((old) => old.id === def.id))).toBe(true)
    expect(() => assertSaveData(settled)).not.toThrow()
  })

  it('moves a contract held from the old fixed board onto the new board', () => {
    const save = fresh()
    const raw = JSON.parse(serializeSave(save)) as { heroes: Record<string, unknown>[] }
    const purse = raw.heroes[0]!.purse as Record<string, unknown>
    delete purse.board
    delete purse.boardRolls
    purse.contracts = [{ contractId: 'cull-the-pack', progress: 2 }]
    raw.heroes[0]!.updates = ['supply-rules', 'ranger-fade-back']
    const parsed = parseSave(JSON.stringify(raw))
    if (!parsed.ok) throw new Error(parsed.reason)
    const board = purseOf(parsed.data).board
    expect(board[0]).toEqual(contracts['cull-the-pack'])
    expect(board).toHaveLength(BOARD_SIZE)
  })
})

describe('Salvage and the Causeway gate', () => {
  const found = [...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:drowned-causeway']
  const open = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] }
  const shut = { defeatedEnemyIds: [] as string[] }
  const causewayKeys = (pool: ReturnType<typeof boardPool>) =>
    [...pool.bounty, ...pool.patrol, ...pool.elite, ...pool.salvage].filter((entry) => entry.zoneName === 'Drowned Causeway').map((entry) => entry.key)

  it('offers Salvage only for the Causeway, once it is discovered', () => {
    expect(boardPool(found).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass'])
    expect(boardPool(newSave().account.discoveries).salvage).toEqual([])
    expect(boardPool([...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion']).salvage).toEqual([])
    expect(targetKey({ kind: 'secure', materialId: 'riftglass' })).toBe('secure:riftglass')
  })

  it('offers no Causeway contract to a hero who cannot enter yet, and all of them to one who can', () => {
    expect(causewayKeys(boardPool(found, shut))).toEqual([])
    expect(causewayKeys(boardPool(found, { defeatedEnemyIds: ['rootmaw-stalker'] }))).toEqual([])
    const keys = causewayKeys(boardPool(found, open))
    expect(keys).toEqual(expect.arrayContaining(['secure:riftglass', 'encounter:tidebound-colossus', 'fights:drowned-causeway']))
    // Without a hero record the pool is unfiltered, as before.
    expect(causewayKeys(boardPool(found))).toEqual(keys)
    // Other zones are not affected by the Causeway gate.
    expect(boardPool(found, shut).patrol.map((entry) => entry.key)).toContain('fights:fallen-bastion')
  })

  it('rolls a Salvage contract of 6 to 12 riftglass paying rewardFor(ceil(N / 3), 20, scrap) with the usual roll', () => {
    const seen: ContractDef[] = []
    for (let seed = 1; seed <= 400 && seen.length < 12; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract(`s-${seed}`, found, () => nextFloat(rng), [], open)
      if (offer?.target.kind === 'secure') seen.push(offer)
    }
    expect(seen.length).toBeGreaterThan(0)
    for (const offer of seen) {
      expect(offer.count).toBeGreaterThanOrEqual(6)
      expect(offer.count).toBeLessThanOrEqual(12)
      expect(offer.target).toEqual({ kind: 'secure', materialId: 'riftglass' })
      expect(offer.level).toBe(20)
      expect(offer.description).toBe(`Salvage: bring home ${offer.count} riftglass (Drowned Causeway).`)
      const base = rewardFor(Math.ceil(offer.count / 3), 20, 'scrap')
      expect(offer.reward.materialId).toBe('scrap')
      expect(offer.reward.gold).toBeGreaterThanOrEqual(Math.floor(base.gold * 0.8))
      expect(offer.reward.gold).toBeLessThanOrEqual(Math.ceil(base.gold * 1.3))
    }
    expect(rewardFor(Math.ceil(7 / 3), 20, 'scrap')).toEqual({ xp: 81, gold: 60, materialId: 'scrap', materialQuantity: 2 })
  })

  it('never rolls a Causeway contract onto the board of a hero who cannot enter', () => {
    const base = { ...hero(heroSave()), defeatedEnemyIds: [] as string[] }
    for (let rolls = 0; rolls < 60; rolls += 1) {
      const filled = withFilledBoard({ ...base, purse: { ...base.purse, board: [], boardRolls: rolls * 4 } }, found)
      expect(filled.purse.board).toHaveLength(BOARD_SIZE)
      for (const offer of filled.purse.board) {
        expect(targetKey(offer.target)).not.toBe('secure:riftglass')
        expect(targetKey(offer.target)).not.toContain('drowned-causeway')
        expect(targetKey(offer.target)).not.toContain('tidebound-colossus')
        expect(offer.description).not.toContain('Drowned Causeway')
      }
    }
  })

  it('keeps a Causeway contract the hero already holds valid, through a board refresh and a collect', () => {
    const held = rollSalvage()
    let save = heroSave()
    save = updatePurse(save, { board: [held, ...purseOf(save).board.slice(0, 3)], contracts: [{ contractId: held.id, progress: held.count }] })
    save = { ...save, heroes: save.heroes.map((h) => ({ ...h, defeatedEnemyIds: [] })), account: { ...save.account, discoveries: found } }
    const refreshed = refreshBoard(save, 'hero-1')
    expect(purseOf(refreshed).board.some((entry) => entry.id === held.id)).toBe(true)
    expect(contractFor(purseOf(refreshed), held.id)).toBeDefined()
    expect(purseOf(refreshed).board.filter((entry) => entry.id !== held.id).every((entry) => !targetKey(entry.target).includes('riftglass'))).toBe(true)
    const paid = ok(collectContract(refreshed, 'hero-1', held.id))
    expect(purseOf(paid).materials.scrap).toBe(held.reward.materialQuantity)
  })

  it('counts riftglass secured at settlement, never unsecured, and never past the target', () => {
    const def = rollSalvage()
    const run = (secured: { materialId: string; quantity: number }[], unsecured: { materialId: string; quantity: number }[]) =>
      ({ history: [], secured, unsecured, id: 'sunken-causeway' }) as never
    expect(unitsFrom(run([{ materialId: 'riftglass', quantity: 7 }, { materialId: 'scrap', quantity: 9 }], [{ materialId: 'riftglass', quantity: 5 }]), def)).toBe(7)
    expect(unitsFrom(run([], [{ materialId: 'riftglass', quantity: 5 }]), def)).toBe(0)
    const save = updatePurse(newSaveWithHero(), { contracts: [{ contractId: def.id, progress: def.count - 1 }], board: [def] })
    const next = addContractProgress(save, run([{ materialId: 'riftglass', quantity: 30 }], []))
    expect(purseOf(next).contracts[0]?.progress).toBe(def.count)
    const early = addContractProgress(updatePurse(save, { contracts: [{ contractId: def.id, progress: 0 }] }), run([{ materialId: 'riftglass', quantity: 2 }], []))
    expect(purseOf(early).contracts[0]?.progress).toBe(2)
    expect(() => assertSaveData(next)).not.toThrow()
    expect(parseSave(serializeSave(next)).ok).toBe(true)
  })

  it('leaves the contracts of a board with no Causeway exactly as before', () => {
    const early = newSave().account.discoveries
    const a = createRng(11)
    const b = createRng(11)
    const plain = rollContract('x', early, () => nextFloat(a), [])
    const gated = rollContract('x', early, () => nextFloat(b), [], shut)
    expect(gated).toEqual(plain)
  })
})

function rollSalvage(): ContractDef {
  const discoveries = [...newSave().account.discoveries, 'node:drowned-causeway']
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = createRng(seed)
    const rolled = rollContract('salvage-1', discoveries, () => nextFloat(r), [])
    if (rolled?.target.kind === 'secure') return rolled
  }
  throw new Error('no salvage offer rolled')
}

function newSaveWithHero(): SaveData {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return made.save
}

describe('Rift Hollows Salvage', () => {
  const found = [...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:drowned-causeway', 'node:rift-hollows']
  const colossus = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus'] }
  const noColossus = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight'] }

  it('offers duskiron Salvage beside riftglass once the Hollows are discovered and the hero can enter', () => {
    expect(boardPool(found).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron'])
    expect(boardPool(found, colossus).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron'])
    expect(boardPool(found, noColossus).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass'])
    expect(boardPool([...newSave().account.discoveries, 'node:drowned-causeway']).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass'])
    expect(targetKey({ kind: 'secure', materialId: 'duskiron' })).toBe('secure:duskiron')
  })

  it('offers no Hollows contract to a hero who has not beaten the Colossus', () => {
    const keys = (record: { defeatedEnemyIds: string[] }) =>
      Object.values(boardPool(found, record))
        .flat()
        .filter((entry) => entry.zoneName === 'Rift Hollows')
        .map((entry) => entry.key)
    expect(keys(noColossus)).toEqual([])
    expect(keys(colossus)).toEqual(expect.arrayContaining(['secure:duskiron', 'encounter:hollowmaw-reaver', 'fights:rift-hollows']))
  })

  it('rolls 5 to 10 duskiron paying rewardFor(ceil(N / 3), 25, riftglass) with the usual roll', () => {
    const seen: ContractDef[] = []
    for (let seed = 1; seed <= 1500 && seen.length < 12; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract(`h-${seed}`, found, () => nextFloat(rng), [], colossus)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'duskiron') seen.push(offer)
    }
    expect(seen.length).toBeGreaterThan(0)
    for (const offer of seen) {
      expect(offer.count).toBeGreaterThanOrEqual(5)
      expect(offer.count).toBeLessThanOrEqual(10)
      expect(offer.level).toBe(25)
      expect(offer.name).toBe('Salvage: Duskiron')
      expect(offer.description).toBe(`Salvage: bring home ${offer.count} duskiron (Rift Hollows).`)
      const base = rewardFor(Math.ceil(offer.count / 3), 25, 'riftglass')
      expect(offer.reward.materialId).toBe('riftglass')
      expect(offer.reward.gold).toBeGreaterThanOrEqual(Math.floor(base.gold * 0.8))
      expect(offer.reward.gold).toBeLessThanOrEqual(Math.ceil(base.gold * 1.3))
    }
    expect(rewardFor(Math.ceil(7 / 3), 25, 'riftglass')).toEqual({ xp: 99, gold: 75, materialId: 'riftglass', materialQuantity: 2 })
  })

  it('rolls Causeway-only boards exactly as before', () => {
    const early = [...newSave().account.discoveries, 'node:drowned-causeway']
    const withHollows = [...early, 'node:rift-hollows']
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = createRng(seed)
      const b = createRng(seed)
      expect(rollContract('x', withHollows, () => nextFloat(a), [], noColossus)).toEqual(rollContract('x', early, () => nextFloat(b), [], noColossus))
    }
  })

  it('counts duskiron secured at settlement, never unsecured', () => {
    let def: ContractDef | undefined
    for (let seed = 1; seed <= 1500 && def === undefined; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract('d-1', found, () => nextFloat(rng), [], colossus)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'duskiron') def = offer
    }
    if (def === undefined) throw new Error('no duskiron offer rolled')
    const run = (secured: { materialId: string; quantity: number }[], unsecured: { materialId: string; quantity: number }[]) =>
      ({ history: [], secured, unsecured, id: 'rift-hollows' }) as never
    expect(unitsFrom(run([{ materialId: 'duskiron', quantity: 6 }, { materialId: 'riftglass', quantity: 9 }], [{ materialId: 'duskiron', quantity: 5 }]), def)).toBe(6)
    expect(unitsFrom(run([], [{ materialId: 'duskiron', quantity: 5 }]), def)).toBe(0)
  })
})

describe('Cinder Scar Salvage', () => {
  const found = [...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:drowned-causeway', 'node:rift-hollows', 'node:cinder-scar']
  const reaver = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus', 'hollowmaw-reaver'] }
  const colossus = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus'] }

  it('offers cinderite Salvage once the Cinder Scar is discovered and the hero can enter', () => {
    expect(boardPool(found, reaver).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron', 'secure:cinderite'])
    expect(boardPool(found, colossus).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron'])
    expect(targetKey({ kind: 'secure', materialId: 'cinderite' })).toBe('secure:cinderite')
  })

  it('rolls 5 to 10 cinderite paying rewardFor(ceil(N / 3), 31, duskiron) with the usual roll', () => {
    const seen: ContractDef[] = []
    for (let seed = 1; seed <= 3000 && seen.length < 12; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract(`c-${seed}`, found, () => nextFloat(rng), [], reaver)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'cinderite') seen.push(offer)
    }
    expect(seen.length).toBeGreaterThan(0)
    for (const offer of seen) {
      expect(offer.count).toBeGreaterThanOrEqual(5)
      expect(offer.count).toBeLessThanOrEqual(10)
      expect(offer.level).toBe(31)
      expect(offer.name).toBe('Salvage: Cinderite')
      expect(offer.description).toBe(`Salvage: bring home ${offer.count} cinderite (Cinder Scar).`)
      const base = rewardFor(Math.ceil(offer.count / 3), 31, 'duskiron')
      expect(offer.reward.materialId).toBe('duskiron')
      expect(offer.reward.gold).toBeGreaterThanOrEqual(Math.floor(base.gold * 0.8))
      expect(offer.reward.gold).toBeLessThanOrEqual(Math.ceil(base.gold * 1.3))
    }
  })

  it('rolls boards without the Cinder Scar exactly as before', () => {
    const early = found.filter((id) => id !== 'node:cinder-scar')
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = createRng(seed)
      const b = createRng(seed)
      expect(rollContract('x', found, () => nextFloat(a), [], colossus)).toEqual(rollContract('x', early, () => nextFloat(b), [], colossus))
    }
  })

  it('counts cinderite secured at settlement, never unsecured', () => {
    let def: ContractDef | undefined
    for (let seed = 1; seed <= 3000 && def === undefined; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract('d-1', found, () => nextFloat(rng), [], reaver)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'cinderite') def = offer
    }
    if (def === undefined) throw new Error('no cinderite offer rolled')
    const run = (secured: { materialId: string; quantity: number }[], unsecured: { materialId: string; quantity: number }[]) =>
      ({ history: [], secured, unsecured, id: 'cinder-scar' }) as never
    expect(unitsFrom(run([{ materialId: 'cinderite', quantity: 6 }, { materialId: 'duskiron', quantity: 9 }], [{ materialId: 'cinderite', quantity: 5 }]), def)).toBe(6)
    expect(unitsFrom(run([], [{ materialId: 'cinderite', quantity: 5 }]), def)).toBe(0)
  })
})

describe('Bloodthorn Barrens Salvage', () => {
  const found = [...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:drowned-causeway', 'node:rift-hollows', 'node:cinder-scar', 'node:bloodthorn-barrens']
  const tyrant = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus', 'hollowmaw-reaver', 'emberwrought-tyrant'] }
  const reaver = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus', 'hollowmaw-reaver'] }

  it('offers bloodstone Salvage once the Barrens is discovered and the hero beat the Tyrant', () => {
    expect(boardPool(found, tyrant).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron', 'secure:cinderite', 'secure:bloodstone'])
    expect(boardPool(found, reaver).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron', 'secure:cinderite'])
    expect(targetKey({ kind: 'secure', materialId: 'bloodstone' })).toBe('secure:bloodstone')
  })

  it('rolls 5 to 10 bloodstone paying rewardFor(ceil(N / 3), 37, cinderite) with the usual roll', () => {
    const seen: ContractDef[] = []
    for (let seed = 1; seed <= 4000 && seen.length < 12; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract(`b-${seed}`, found, () => nextFloat(rng), [], tyrant)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'bloodstone') seen.push(offer)
    }
    expect(seen.length).toBeGreaterThan(0)
    for (const offer of seen) {
      expect(offer.count).toBeGreaterThanOrEqual(5)
      expect(offer.count).toBeLessThanOrEqual(10)
      expect(offer.level).toBe(37)
      expect(offer.name).toBe('Salvage: Bloodstone')
      expect(offer.description).toBe(`Salvage: bring home ${offer.count} bloodstone (Bloodthorn Barrens).`)
      const base = rewardFor(Math.ceil(offer.count / 3), 37, 'cinderite')
      expect(offer.reward.materialId).toBe('cinderite')
      expect(offer.reward.gold).toBeGreaterThanOrEqual(Math.floor(base.gold * 0.8))
      expect(offer.reward.gold).toBeLessThanOrEqual(Math.ceil(base.gold * 1.3))
    }
  })

  it('rolls boards without the Barrens exactly as before', () => {
    const early = found.filter((id) => id !== 'node:bloodthorn-barrens')
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = createRng(seed)
      const b = createRng(seed)
      expect(rollContract('x', found, () => nextFloat(a), [], reaver)).toEqual(rollContract('x', early, () => nextFloat(b), [], reaver))
    }
  })
})

describe('kills of summoned enemies', () => {
  const echoDef: ContractDef = { ...contracts['cull-the-pack']!, id: 'echo-test', target: { kind: 'kill', enemyId: 'oathbound-echo' }, count: 5 }
  function runWith(slain: string[] | undefined, encounterId: string) {
    const save = withRun(heroSave(), 'splintered-road')
    save.expedition!.history = [{ index: 0, encounterId, seed: 1, outcome: 'victory', durationMs: 1, ...(slain === undefined ? {} : { slain }) }]
    return save
  }

  it('counts a summoned Echo that died in an Echo Knight fight', () => {
    const save = runWith(['echo-knight', 'oathbound-echo', 'oathbound-echo'], 'echo-knight')
    expect(unitsFrom(save.expedition!, echoDef)).toBe(2)
  })

  it('still counts a normal encounter member', () => {
    const save = runWith(['wolf', 'wolf'], 'wolf-pair')
    expect(unitsFrom(save.expedition!, { ...echoDef, target: { kind: 'kill', enemyId: 'wolf' } })).toBe(2)
  })

  it('does not count a body that did not die', () => {
    const save = runWith(['echo-knight'], 'echo-knight')
    expect(unitsFrom(save.expedition!, echoDef)).toBe(0)
  })

  it('falls back to the encounter members for history without the list', () => {
    const save = runWith(undefined, 'wolf-pair')
    const members = encounters['wolf-pair']!.members.filter((member) => member.enemyId === 'wolf').length
    expect(unitsFrom(save.expedition!, { ...echoDef, target: { kind: 'kill', enemyId: 'wolf' } })).toBe(members)
  })

  it('live tracker, settle and the offline replay agree', () => {
    const base = runWith(['echo-knight', 'oathbound-echo', 'oathbound-echo'], 'echo-knight')
    const save = updatePurse(base, { board: [echoDef], contracts: [{ contractId: echoDef.id, progress: 0 }] })
    expect(contractTrack(save, save.expedition)[0]!.pending).toBe(2)
    expect(purseOf(addContractProgress(save, save.expedition!)).contracts[0]!.progress).toBe(2)
  })
})

describe('the zone in a contract label', () => {
  it('names the zone of a bounty, a patrol, an elite hunt and a salvage', () => {
    const echo = contractZone({ kind: 'kill', enemyId: 'oathbound-echo' })
    expect(echo).toBe(`${nodes['fallen-bastion']!.name} / ${nodes['drowned-causeway']!.name}`)
    expect(contractZone({ kind: 'fights', nodeId: 'splintered-road' })).toBe(nodes['splintered-road']!.name)
    expect(contractZone({ kind: 'encounters', encounterIds: ['echo-knight'] })).not.toBe('')
    expect(contractZone({ kind: 'secure', materialId: 'riftglass' })).toBe(nodes['drowned-causeway']!.name)
    expect(contractZone({ kind: 'kill', enemyId: 'no-such-enemy' })).toBe('')
  })

  it('puts the zone in brackets after the name, once, for contracts already stored', () => {
    const echoDef: ContractDef = { ...contracts['cull-the-pack']!, id: 'echo-label', name: 'Bounty: Oathbound Echos', target: { kind: 'kill', enemyId: 'oathbound-echo' } }
    const patrol: ContractDef = { ...contracts['thicket-sweep']!, id: 'patrol-label', name: 'Patrol: Splintered Road', target: { kind: 'fights', nodeId: 'splintered-road' } }
    const save = updatePurse(heroSave(), {
      board: [echoDef, patrol],
      contracts: [
        { contractId: echoDef.id, progress: 0 },
        { contractId: patrol.id, progress: 0 },
      ],
    })
    const labels = contractTrack(save, null).map((row) => row.label)
    expect(labels[0]).toBe(`Bounty: Oathbound Echos (${nodes['fallen-bastion']!.name} / ${nodes['drowned-causeway']!.name})`)
    expect(labels[1]).toBe('Patrol: Splintered Road')
  })
})

describe('Frostfall Pass Salvage', () => {
  const found = [...newSave().account.discoveries, 'node:withered-grove', 'node:fallen-bastion', 'node:drowned-causeway', 'node:rift-hollows', 'node:cinder-scar', 'node:bloodthorn-barrens', 'node:frostfall-pass']
  const matriarch = { defeatedEnemyIds: ['rootmaw-stalker', 'echo-knight', 'tidebound-colossus', 'hollowmaw-reaver', 'emberwrought-tyrant', 'briar-matriarch'] }
  const sovereign = { defeatedEnemyIds: [...matriarch.defeatedEnemyIds, 'sundered-sovereign'] }

  it('offers rimesteel Salvage once the Pass is discovered and the hero beat the Sovereign', () => {
    expect(boardPool(found, sovereign).salvage.map((entry) => entry.key)).toEqual(['secure:riftglass', 'secure:duskiron', 'secure:cinderite', 'secure:bloodstone', 'secure:rimesteel'])
    expect(boardPool(found, matriarch).salvage.map((entry) => entry.key)).not.toContain('secure:rimesteel')
  })

  it('rolls 5 to 10 rimesteel at level 42 paying bloodstone', () => {
    const seen: ContractDef[] = []
    for (let seed = 1; seed <= 6000 && seen.length < 12; seed += 1) {
      const rng = createRng(seed)
      const offer = rollContract(`r-${seed}`, found, () => nextFloat(rng), [], sovereign)
      if (offer?.target.kind === 'secure' && offer.target.materialId === 'rimesteel') seen.push(offer)
    }
    expect(seen.length).toBeGreaterThan(0)
    for (const offer of seen) {
      expect(offer.count).toBeGreaterThanOrEqual(5)
      expect(offer.count).toBeLessThanOrEqual(10)
      expect(offer.level).toBe(42)
      expect(offer.name).toBe('Salvage: Rimesteel')
      expect(offer.description).toBe(`Salvage: bring home ${offer.count} rimesteel (Frostfall Pass).`)
      expect(offer.reward.materialId).toBe('bloodstone')
    }
  })
})

describe('contract materials in zones with nothing to gather', () => {
  it('pays what the Mere and Barrow enemies drop', () => {
    const discoveries = [nodes[SHIVERGLASS_MERE_NODE]!.discoveryId, nodes[HAILSTONE_BARROW_NODE]!.discoveryId]
    const pool = boardPool(discoveries)
    for (const pick of [...pool.patrol, ...pool.elite]) expect(pick.materialId).toBe('rimesteel')
    expect(pool.patrol).toHaveLength(2)
    expect(pool.elite).toHaveLength(2)
  })
})
