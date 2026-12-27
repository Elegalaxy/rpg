import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { contractList } from '../../content/contracts.ts'
import { acceptContract } from '../../persist/contracts.ts'
import { createHero } from '../../persist/roster.ts'
import { newSave, updatePurse } from '../../persist/save.ts'
import { commitSave } from '../store.ts'
import { REGION_LAYOUTS } from './layout.ts'
import { MapView } from './MapView.tsx'

// The picked route comes from the last route the player started; a test can pin it here.
const pinned: { route: string | null } = { route: null }
vi.mock('../store.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../store.ts')>()
  return { ...actual, getLastRouteId: () => pinned.route ?? actual.getLastRouteId() }
})

describe('world map without a hero', () => {
  it('shows every node with its state and the road route, and says why it cannot start', () => {
    const html = renderToStaticMarkup(<MapView />)
    for (const name of ['Greyhaven', 'Splintered Road', 'Withered Grove', 'Fallen Bastion', 'Fracture Gate']) {
      expect(html).toContain(name)
    }
    expect(html).toContain('aria-label="Withered Grove, locked. Not discovered yet."')
    expect(html).toContain('aria-label="Splintered Road, discovered"')
    expect(html).toContain('Level band')
    expect(html).toContain('1–7')
    expect(html).toContain('Select a hero first.')
    expect(html).toContain('Pounce · 1.5 s wind-up')
    expect(html).not.toContain('hero-marker')
  })
})

describe('world map with the Drowned Causeway', () => {
  it('shows the Causeway node as undiscovered', () => {
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('Drowned Causeway')
    expect(html).toContain('aria-label="Drowned Causeway, locked. Not discovered yet."')
  })
})

describe('world map with the Rift Hollows', () => {
  it('shows the Hollows node as undiscovered', () => {
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('Rift Hollows')
    expect(html).toContain('aria-label="Rift Hollows, locked. Not discovered yet."')
  })
})

describe('world map with the Cinder Scar', () => {
  it('shows the Cinder Scar node as undiscovered', () => {
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('Cinder Scar')
    expect(html).toContain('aria-label="Cinder Scar, locked. Not discovered yet."')
  })
})

describe('world map with the Bloodthorn Barrens', () => {
  it('shows the Bloodthorn Barrens node as undiscovered', () => {
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('Bloodthorn Barrens')
    expect(html).toContain('aria-label="Bloodthorn Barrens, locked. Not discovered yet."')
  })
})

describe('map contract track', () => {
  afterEach(() => {
    commitSave(newSave(), 'test', false)
  })

  it('lists accepted contracts before a run', () => {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    const board = updatePurse(made.save, { board: contractList.map((def) => ({ ...def })) })
    const accepted = acceptContract(board, 'cull-the-pack')
    if (!accepted.ok) throw new Error(accepted.reason)
    commitSave(accepted.save, 'test', false)
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('data-testid="contract-track"')
    expect(html).toContain('Cull the Pack')
    expect(html).toContain('0/6')
  })

  it('says when none are accepted', () => {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    commitSave(made.save, 'test', false)
    expect(renderToStaticMarkup(<MapView />)).toContain('None accepted')
  })
})

function heroSave(patch: Record<string, unknown> = {}) {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  return { ...made.save, heroes: made.save.heroes.map((hero) => ({ ...hero, ...patch })) }
}

it('puts the first expedition action before the desktop map and folds away locked routes', () => {
  commitSave(heroSave(), 'test', false)
  try {
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toMatch(/<h3>Splintered Road<\/h3>.*data-tutor="start-expedition".*id="region-map"/)
    expect(html).toMatch(/Show \d+ locked routes/)
    expect(html).not.toContain('Road to the Cinder Scar')
  } finally {
    commitSave(newSave(), 'test', false)
  }
})

/** The markup of the Unique KPI card alone. */
const uniqueKpi = (html: string): string => /<div class="kpi[^"]*" data-testid="route-unique">.*?<\/div>/.exec(html)?.[0] ?? ''

describe('route Unique KPI', () => {
  afterEach(() => {
    pinned.route = null
    commitSave(newSave(), 'test', false)
  })

  it('shows the capstone unique on the Frontier Breach route, gold until claimed', () => {
    pinned.route = 'frontier-breach'
    commitSave(heroSave(), 'test', false)
    const open = renderToStaticMarkup(<MapView />)
    expect(open).toContain('data-testid="route-unique"')
    expect(open).toContain('Sovereign&#x27;s Grasp')
    expect(uniqueKpi(open)).toContain('Not claimed yet')
    expect(uniqueKpi(open)).toContain('kpi-gold')
    commitSave(heroSave({ firstClearIds: ['unique:sovereigns-grasp'] }), 'test', false)
    const claimed = renderToStaticMarkup(<MapView />)
    expect(claimed).toContain('Sovereign&#x27;s Grasp')
    expect(uniqueKpi(claimed)).toContain('Claimed')
    expect(uniqueKpi(claimed)).not.toContain('Not claimed yet')
    expect(uniqueKpi(claimed)).not.toContain('kpi-gold')
  })

  it('shows each Reach unique on its route (Step 15.7)', () => {
    const cases = [
      ['pale-pass', 'Rimefang Striders', 'rimefang-striders'],
      ['shiverglass-mere', 'Shiverglass Prism', 'shiverglass-prism'],
      ['hailstone-barrow', 'Cairnstone Hauberk', 'cairnstone-hauberk'],
      ['throne-via-mere', 'Regent&#x27;s Rimebrand', 'regents-rimebrand'],
    ] as const
    for (const [route, name, id] of cases) {
      pinned.route = route
      commitSave(heroSave(), 'test', false)
      const open = renderToStaticMarkup(<MapView />)
      expect(uniqueKpi(open), route).toContain(name)
      expect(uniqueKpi(open), route).toContain('Not claimed yet')
      commitSave(heroSave({ firstClearIds: [`unique:${id}`] }), 'test', false)
      expect(uniqueKpi(renderToStaticMarkup(<MapView />)), route).toContain('Claimed')
    }
  })

  it('shows each Gloamdeep unique on its route (Step 16.5)', () => {
    const cases = [
      ['sunless-stair', 'Blightmaw Grips', 'blightmaw-grips'],
      ['mirelight-grotto', 'Wickless Crown', 'wickless-crown'],
      ['marrow-warrens', 'Marrowbone Charm', 'marrowbone-charm'],
      ['wound-via-grotto', 'Hollow Eye', 'hollow-eye'],
    ] as const
    for (const [route, name, id] of cases) {
      pinned.route = route
      commitSave(heroSave(), 'test', false)
      const open = renderToStaticMarkup(<MapView />)
      expect(uniqueKpi(open), route).toContain(name)
      expect(uniqueKpi(open), route).toContain('Not claimed yet')
      commitSave(heroSave({ firstClearIds: [`unique:${id}`] }), 'test', false)
      expect(uniqueKpi(renderToStaticMarkup(<MapView />)), route).toContain('Claimed')
    }
  })

  it('shows each Assize unique on its route (Step 17.5)', () => {
    const cases = [
      ['tollgate-steps', "Bailiff's Stride", 'bailiffs-stride'],
      ['whispering-gallery', 'Hushbound Vestment', 'hushbound-vestment'],
      ['oathless-foundry', "Headsman's Verdict", 'headsmans-verdict'],
      ['bench-via-gallery', "Arbiter's Seal", 'arbiters-seal'],
    ] as const
    for (const [route, name, id] of cases) {
      pinned.route = route
      commitSave(heroSave(), 'test', false)
      const open = renderToStaticMarkup(<MapView />)
      expect(uniqueKpi(open), route).toContain(name.replace("'", '&#x27;'))
      expect(uniqueKpi(open), route).toContain('Not claimed yet')
      commitSave(heroSave({ firstClearIds: [`unique:${id}`] }), 'test', false)
      expect(uniqueKpi(renderToStaticMarkup(<MapView />)), route).toContain('Claimed')
    }
  })

  it('shows nothing on a route whose last node holds no unique source', () => {
    pinned.route = 'splintered-road'
    commitSave(heroSave(), 'test', false)
    expect(renderToStaticMarkup(<MapView />)).not.toContain('data-testid="route-unique"')
  })
})

describe('map regions (Step 15.3)', () => {
  afterEach(() => {
    pinned.route = null
    commitSave(newSave(), 'test', false)
  })

  function withDiscoveries(ids: string[]) {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    commitSave({ ...made.save, account: { ...made.save.account, discoveries: [...made.save.account.discoveries, ...ids] } }, 'test', false)
  }

  it('hides the Reach tab, its routes and its node until the Frostfall Pass is discovered', () => {
    withDiscoveries([])
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('<h2>Fractured Frontier</h2>')
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('Pale Reach')
    expect(html).not.toContain('Frostfall Pass')
    expect(html).not.toContain('route-group')
  })

  it('shows both region tabs after discovery but folds away routes the current life has not unlocked', () => {
    withDiscoveries(['node:frostfall-pass'])
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>Fractured Frontier</)
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*>The Pale Reach</)
    expect(html).toContain('aria-label="Fractured Frontier"')
    expect(html).not.toContain('Road to the Frostfall Pass')
    expect(html).toMatch(/Show \d+ locked routes/)
    expect(html).not.toContain('map/reach.png')
  })

  it('follows the chosen Reach route to the Reach map with the portal, the cold art and no Road legs', () => {
    withDiscoveries(['node:frostfall-pass'])
    pinned.route = 'pale-pass'
    const html = renderToStaticMarkup(<MapView />)
    expect(html).toContain('<h2>The Pale Reach</h2>')
    expect(html).toContain('aria-label="The Pale Reach"')
    expect(html).toContain('Road to the Frostfall Pass')
    expect(html).toContain('map/reach.png')
    expect(html).toContain('From Greyhaven')
    expect(html).toContain('From the Breach')
    expect(html).toContain('Frostfall Pass, locked. Defeat Sundered Sovereign first.')
    expect(html).not.toContain('aria-label="Withered Grove')
    expect(html.match(/class="map-leg/g)).toHaveLength(5)
  })
})

describe('region layouts', () => {
  it.each(Object.entries(REGION_LAYOUTS))('draws each portal label of %s once', (_id, layout) => {
    const labels = [...new Set(Object.values(layout.portals))].map((portal) => portal.label)
    expect(new Set(labels).size).toBe(labels.length)
  })
})
