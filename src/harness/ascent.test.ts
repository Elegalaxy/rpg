import { describe, expect, it } from 'vitest'

import { gameDefs } from '../content/scenarios.ts'
import { classWebs } from '../content/webs/index.ts'
import { createCombat } from '../sim/combat.ts'
import { HERO_CLASSES } from '../sim/constants.ts'
import { allocateNode, createProgress } from '../sim/progression.ts'

import { ASCENT_BOSS_IDS, ASCENT_FULL, ascentBuilds, ascentSetup, echoDefs, keystoneIds, runAscentMatrix } from './ascent.ts'
import { runAssizeMatrix } from './assize.ts'

describe('ascent matrix (Step 18.1)', () => {
  it('builds are legal allocations and every setup starts a fight', () => {
    const defs = gameDefs()
    for (const classId of HERO_CLASSES) {
      for (const build of ascentBuilds(classId)) {
        const setup = ascentSetup(classId, build)
        expect(() => createCombat(setup, defs, 1), `${classId} ${build.id}`).not.toThrow()
        let progress = {
          ...createProgress('human', { strength: 1, vitality: 1, agility: 1, intellect: 1, spirit: 1 }),
          unspentSkillPoints: 13,
        }
        for (const id of setup.hero.allocatedNodeIds ?? []) {
          if (!classWebs[classId].nodes.some((node) => node.id === id)) continue
          progress = allocateNode(progress, classWebs[classId], id)
        }
        expect(progress.allocatedNodeIds).toHaveLength(build.keystone === null ? 12 : 13)
      }
      expect(keystoneIds(classId)).toHaveLength(3)
      expect(ascentBuilds(classId).some((build) => build.id === ASCENT_FULL[classId])).toBe(true)
    }
  })

  it('the base build is the assize prepared Arbiter cell', () => {
    const [ascent] = runAscentMatrix(1, 3, { classes: ['warrior'], parts: ['build'], builds: ['base'] })
    const [assize] = runAssizeMatrix(1, 3, { classes: ['warrior'], tiers: ['prepared'], fights: ['last-arbiter'], modes: ['rules'] })
    expect([ascent!.winRate, ascent!.hpLost, ascent!.medianMs]).toEqual([assize!.winRate, assize!.hpLost, assize!.medianMs])
  })

  it('scales the four bosses by rank in memory only', () => {
    const patched = echoDefs()
    const base = ascentBuilds('warrior')[0]!
    for (const boss of ASCENT_BOSS_IDS) {
      // The game's own boss has its own growth; the patched copy stays at the measured 1.12.
      const growth = gameDefs().enemies[boss]!.echoGrowth!
      expect(patched.enemies[boss]!.echoGrowth).toBeUndefined()
      const hp = (rank: number) => createCombat(ascentSetup('warrior', base, boss, rank), patched, 1).enemies[0]!.maxHp
      expect(hp(6) / hp(0)).toBeCloseTo(1.12 ** 6, 2)
      expect(createCombat(ascentSetup('warrior', base, boss, 6), gameDefs(), 1).enemies[0]!.maxHp / hp(0)).toBeCloseTo(growth ** 6, 1)
    }
  })
})
