import { describe, expect, it } from 'vitest'
import { FIRST_CLEAR_NODE_IDS, firstClearReward } from './firstClear.ts'

describe('first-clear rewards', () => {
  it('matches the design table, in node order', () => {
    expect(FIRST_CLEAR_NODE_IDS).toEqual(['splintered-road', 'withered-grove', 'fallen-bastion', 'drowned-causeway', 'rift-hollows', 'cinder-scar', 'bloodthorn-barrens', 'frostfall-pass', 'shiverglass-mere', 'hailstone-barrow', 'sunless-stair', 'mirelight-grotto', 'marrow-warrens', 'first-wound', 'tollgate-steps', 'whispering-gallery', 'oathless-foundry', 'high-bench', 'linden-wards', 'stillwater-cisterns', 'suture-orchard', 'last-bedside', 'fracture-gate', 'frontier-breach', 'rime-throne'])
    const table = FIRST_CLEAR_NODE_IDS.map((id) => {
      const reward = firstClearReward(id)
      return [id, reward?.gold, reward?.materialId, reward?.quantity, reward?.tokens]
    })
    expect(table).toContainEqual(['splintered-road', 210, 'scrap', 15, 1])
    expect(table).toContainEqual(['withered-grove', 420, 'hide', 15, 1])
    expect(table).toContainEqual(['fallen-bastion', 480, 'shard', 15, 1])
    expect(table).toContainEqual(['fracture-gate', 600, null, 0, 1])
    expect(table).toContainEqual(['drowned-causeway', 660, 'riftglass', 15, 1])
    expect(table).toContainEqual(['rift-hollows', 840, 'duskiron', 15, 1])
    expect(table).toContainEqual(['cinder-scar', 1020, 'cinderite', 15, 1])
    expect(table).toContainEqual(['bloodthorn-barrens', 1200, 'bloodstone', 15, 1])
    expect(table).toContainEqual(['frontier-breach', 1200, null, 0, 1])
    expect(table).toContainEqual(['frostfall-pass', 1320, 'rimesteel', 15, 1])
    expect(table).toContainEqual(['shiverglass-mere', 1410, null, 0, 1])
    expect(table).toContainEqual(['hailstone-barrow', 1440, null, 0, 1])
    expect(table).toContainEqual(['rime-throne', 1500, null, 0, 1])
    expect(table).toContainEqual(['sunless-stair', 1620, 'gloamsilver', 15, 1])
    expect(table).toContainEqual(['mirelight-grotto', 1710, null, 0, 1])
    expect(table).toContainEqual(['marrow-warrens', 1740, null, 0, 1])
    expect(table).toContainEqual(['first-wound', 1800, null, 0, 1])
    expect(table).toContainEqual(['tollgate-steps', 1920, 'tollbrass', 15, 1])
    expect(table).toContainEqual(['whispering-gallery', 2010, null, 0, 1])
    expect(table).toContainEqual(['oathless-foundry', 2040, null, 0, 1])
    expect(table).toContainEqual(['high-bench', 2100, null, 0, 1])
    expect(table).toContainEqual(['linden-wards', 2190, 'heartresin', 15, 1])
    expect(table).toContainEqual(['stillwater-cisterns', 2280, null, 0, 1])
    expect(table).toContainEqual(['suture-orchard', 2310, null, 0, 1])
    expect(table).toContainEqual(['last-bedside', 2370, null, 0, 1])
    expect(FIRST_CLEAR_NODE_IDS).toHaveLength(25)
  })

  it('has no reward for the town or an unknown node', () => {
    expect(firstClearReward('greyhaven')).toBeNull()
    expect(firstClearReward('nowhere')).toBeNull()
  })
})
