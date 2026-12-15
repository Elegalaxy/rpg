import { describe, expect, it } from 'vitest'

import { legs, nodes, regions } from '../../content/world.ts'
import { MAP_HEIGHT, MAP_WIDTH, NODE_POSITIONS, REGION_LAYOUTS, layoutFor, placeOf } from './layout.ts'

type Point = { x: number; y: number }

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

describe('map layout', () => {
  it('gives every Frontier node a position', () => {
    for (const id of Object.keys(nodes)) if (regions[0]?.nodeIds.includes(id)) expect(NODE_POSITIONS[id], id).toBeDefined()
  })

  it('keeps every node and its label inside the viewBox', () => {
    for (const [id, p] of Object.entries(NODE_POSITIONS)) {
      expect(p.y + 32, `${id} label bottom`).toBeLessThanOrEqual(MAP_HEIGHT)
      expect(p.y, `${id} top`).toBeGreaterThanOrEqual(20)
      expect(p.x, `${id} left`).toBeGreaterThanOrEqual(30)
      expect(p.x, `${id} right`).toBeLessThanOrEqual(MAP_WIDTH - 30)
    }
  })

  it('keeps every leg at least 24px from nodes that are not its ends', () => {
    for (const leg of legs.filter((entry) => NODE_POSITIONS[entry.from] !== undefined && NODE_POSITIONS[entry.to] !== undefined)) {
      const a = NODE_POSITIONS[leg.from]
      const b = NODE_POSITIONS[leg.to]
      expect(a).toBeDefined()
      expect(b).toBeDefined()
      for (const [id, p] of Object.entries(NODE_POSITIONS)) {
        if (id === leg.from || id === leg.to) continue
        expect(distanceToSegment(p, a, b), `${leg.from}-${leg.to} near ${id}`).toBeGreaterThanOrEqual(24)
      }
    }
  })

  it('gives every region a layout with a position for each of its nodes except the town and the Road portal', () => {
    for (const region of regions) {
      const layout = REGION_LAYOUTS[region.id]
      expect(layout, region.id).toBeDefined()
      for (const id of region.nodeIds) expect(layout?.positions[id], `${region.id} ${id}`).toBeDefined()
    }
    expect(layoutFor('nowhere')).toBe(REGION_LAYOUTS['fractured-frontier'])
  })

  it('keeps the Reach nodes, portals and labels inside the viewBox and apart from each other', () => {
    const layout = REGION_LAYOUTS['pale-reach']!
    const all = [...Object.entries(layout.positions), ...Object.entries(layout.portals)]
    for (const [id, p] of all) {
      expect(p.x, `${id} left`).toBeGreaterThanOrEqual(30)
      expect(p.x, `${id} right`).toBeLessThanOrEqual(MAP_WIDTH - 30)
      expect(p.y, `${id} top`).toBeGreaterThanOrEqual(20)
      expect(p.y + 32, `${id} label bottom`).toBeLessThanOrEqual(MAP_HEIGHT)
    }
    const labelled = [...Object.values(layout.positions), ...new Set(Object.values(layout.portals))]
    for (const a of labelled) for (const b of labelled) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(60)
  })

  it('draws the Reach legs from portals, and places the Road and the town on the Reach map at the Greyhaven portal', () => {
    const layout = REGION_LAYOUTS['pale-reach']!
    expect(placeOf(layout, 'splintered-road')).toEqual(placeOf(layout, 'greyhaven'))
    expect(layout.portals['splintered-road']?.label).toBe('From Greyhaven')
    const drawn = legs.filter((leg) => leg.travelOnly !== true && placeOf(layout, leg.from) !== undefined && placeOf(layout, leg.to) !== undefined && placeOf(layout, leg.from) !== placeOf(layout, leg.to))
    expect(drawn.map((leg) => `${leg.from}-${leg.to}`)).toEqual(['frontier-breach-frostfall-pass', 'frostfall-pass-shiverglass-mere', 'frostfall-pass-hailstone-barrow', 'shiverglass-mere-rime-throne', 'hailstone-barrow-rime-throne'])
  })
})
