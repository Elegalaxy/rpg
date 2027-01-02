/** Where each node sits in the map's coordinate space. The Frontier is painted in /map/frontier.png. */
export const MAP_WIDTH = 540
export const MAP_HEIGHT = 330

export const NODE_POSITIONS: { readonly [id: string]: { x: number; y: number } } = {
  greyhaven: { x: 85, y: 80 },
  'withered-grove': { x: 150, y: 100 },
  'fallen-bastion': { x: 300, y: 72 },
  'fracture-gate': { x: 470, y: 120 },
  'splintered-road': { x: 200, y: 190 },
  'drowned-causeway': { x: 120, y: 290 },
  'rift-hollows': { x: 360, y: 290 },
  'cinder-scar': { x: 500, y: 270 },
  'bloodthorn-barrens': { x: 430, y: 205 },
  'frontier-breach': { x: 475, y: 200 },
}

/** Nodes whose name is drawn above the circle, where a name below would run into a neighbour. */
export const LABEL_ABOVE: ReadonlySet<string> = new Set(['frontier-breach'])

type Point = { x: number; y: number }

/** A way in from another region: a labelled edge tag standing for a node (or the town) that lives on another map. */
export type Portal = Point & { label: string }

/** One region's map: its painted art, where its nodes sit, and the portals standing for places on other maps (Step 15.3). */
export type RegionLayout = {
  /** The painted land, under `BASE_URL`. */
  art: string
  positions: { readonly [nodeId: string]: Point }
  labelAbove: ReadonlySet<string>
  portals: { readonly [nodeId: string]: Portal }
}

const FROM_GREYHAVEN: Portal = { x: 62, y: 250, label: 'From Greyhaven' }
const DEEP_FROM_GREYHAVEN: Portal = { x: 62, y: 60, label: 'From Greyhaven' }

export const REGION_LAYOUTS: { readonly [regionId: string]: RegionLayout } = {
  'fractured-frontier': { art: 'map/frontier.png', positions: NODE_POSITIONS, labelAbove: LABEL_ABOVE, portals: {} },
  'pale-reach': {
    // Painted by tools/paint-reach-map.mjs; its features sit at the positions below.
    art: 'map/reach.png',
    positions: {
      'frostfall-pass': { x: 270, y: 160 },
      'shiverglass-mere': { x: 430, y: 90 },
      'hailstone-barrow': { x: 430, y: 235 },
      'rime-throne': { x: 480, y: 162 },
    },
    labelAbove: new Set<string>(),
    portals: {
      greyhaven: FROM_GREYHAVEN,
      'splintered-road': FROM_GREYHAVEN,
      'frontier-breach': { x: 62, y: 90, label: 'From the Breach' },
    },
  },
  gloamdeep: {
    // Painted by tools/paint-deep-map.mjs; its features sit at the positions below.
    art: 'map/deep.png',
    positions: {
      'sunless-stair': { x: 270, y: 95 },
      'mirelight-grotto': { x: 140, y: 205 },
      'marrow-warrens': { x: 400, y: 205 },
      'first-wound': { x: 270, y: 278 },
    },
    labelAbove: new Set<string>(),
    portals: {
      greyhaven: DEEP_FROM_GREYHAVEN,
      'splintered-road': DEEP_FROM_GREYHAVEN,
      'rime-throne': { x: 400, y: 60, label: 'From the Rime Throne' },
    },
  },
  'brass-assize': {
    // Painted by tools/paint-assize-map.mjs; its features sit at the positions below.
    art: 'map/assize.png',
    positions: {
      'tollgate-steps': { x: 270, y: 110 },
      'whispering-gallery': { x: 140, y: 210 },
      'oathless-foundry': { x: 400, y: 210 },
      'high-bench': { x: 270, y: 278 },
    },
    labelAbove: new Set<string>(),
    portals: {
      greyhaven: DEEP_FROM_GREYHAVEN,
      'splintered-road': DEEP_FROM_GREYHAVEN,
      'first-wound': { x: 400, y: 60, label: 'From the First Wound' },
    },
  },
  evertend: {
    // Painted by tools/paint-evertend-map.mjs; its features sit at the positions below.
    art: 'map/evertend.png',
    positions: {
      'linden-wards': { x: 270, y: 110 },
      'stillwater-cisterns': { x: 140, y: 208 },
      'suture-orchard': { x: 400, y: 208 },
      'last-bedside': { x: 270, y: 278 },
    },
    labelAbove: new Set<string>(),
    portals: {
      greyhaven: DEEP_FROM_GREYHAVEN,
      'splintered-road': DEEP_FROM_GREYHAVEN,
      'high-bench': { x: 400, y: 60, label: 'From the High Bench' },
    },
  },
}

/** The layout for a region id, falling back to the Frontier's. */
export function layoutFor(regionId: string): RegionLayout {
  return REGION_LAYOUTS[regionId] ?? REGION_LAYOUTS['fractured-frontier']!
}

/** Where a node is drawn on a layout: its own position, else its portal, else the Frontier's default for the marker. */
export function placeOf(layout: RegionLayout, nodeId: string): Point | undefined {
  return layout.positions[nodeId] ?? layout.portals[nodeId]
}
