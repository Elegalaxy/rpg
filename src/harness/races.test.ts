import { describe, expect, it } from 'vitest'

import { racialWebs } from '../content/webs/racial.ts'
import { HERO_CLASSES } from '../sim/constants.ts'
import { HERO_RACES } from '../sim/progression.ts'

import { runCapstoneMatrix } from './capstone.ts'
import { RACE_BOSSES, dwarfLift, formatRaceTable, raceSetup, runRaceMatrix } from './races.ts'

describe('races matrix', () => {
  it('lays the race over the prepared hero, with the four racial nodes added only in the branch variant', () => {
    for (const race of HERO_RACES) {
      for (const boss of RACE_BOSSES) {
        const core = raceSetup(race, 'warrior', boss, 'core')
        const branch = raceSetup(race, 'warrior', boss, 'branch')
        const racial = racialWebs[race].nodes.map((node) => node.id)
        expect(core.hero.race).toBe(race)
        expect(branch.hero.race).toBe(race)
        for (const id of racial) {
          expect(core.hero.allocatedNodeIds ?? []).not.toContain(id)
          expect(branch.hero.allocatedNodeIds ?? []).toContain(id)
        }
        expect(branch.hero.allocatedNodeIds?.length).toBe((core.hero.allocatedNodeIds?.length ?? 0) + 4)
      }
    }
  })

  it('gives the other races their carry-ins in the branch variant and the Dwarf none', () => {
    expect(raceSetup('elf', 'mage', 'sovereign', 'branch').hero.startingFocus).toBe(50)
    expect(raceSetup('beastfolk', 'mage', 'sovereign', 'branch').hero.ferocityProgress).toBe(4)
    expect(raceSetup('undead', 'mage', 'sovereign', 'branch').hero).toMatchObject({ curse: 'hollow-hunger', startingSouls: 5 })
    const dwarf = raceSetup('dwarf', 'mage', 'sovereign', 'branch').hero
    expect(dwarf.startingFocus).toBeUndefined()
    expect(dwarf.ferocityProgress).toBeUndefined()
    expect(dwarf.startingSouls).toBeUndefined()
    expect(raceSetup('human', 'mage', 'sovereign', 'core').hero.renaissance).toBeUndefined()
  })

  it('Human core reproduces the prepared rules rows of --matrix capstone at seed 1 x 10', () => {
    const capstone = runCapstoneMatrix(1, 10, { tiers: ['prepared'], modes: ['rules'] })
    const races = runRaceMatrix(1, 10, { races: ['human'], bosses: ['sovereign'], variants: ['core'] })
    expect(races).toHaveLength(HERO_CLASSES.length)
    for (const row of races) {
      const same = capstone.find((entry) => entry.classId === row.classId)
      expect(same, row.classId).toBeDefined()
      expect(row.wins / row.runs).toBe(same?.winRate)
      expect(row.hpLost).toBeCloseTo(same?.hpLost ?? -1, 12)
      expect(row.medianMs).toBe(same?.medianMs)
    }
  }, 120_000)

  it('prints a row per cell and the Dwarf lift against Human', () => {
    const rows = runRaceMatrix(1, 2, { races: ['human', 'dwarf'], classes: ['warrior'], bosses: ['warden'], variants: ['core'] })
    expect(rows).toHaveLength(2)
    const lift = dwarfLift(rows, 'warrior', 'warden', 'core')
    expect(lift).not.toBeNull()
    const table = formatRaceTable(rows)
    expect(table).toContain('human warden core warrior: ')
    expect(table).toContain('dwarf warden core warrior: ')
    expect(table).toContain('lift dwarf warden core warrior: ')
    expect(dwarfLift(rows, 'warrior', 'warden', 'branch')).toBeNull()
  })
})
