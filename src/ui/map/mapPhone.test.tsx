import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createHero } from '../../persist/roster.ts'
import { newSave } from '../../persist/save.ts'
import { MapTab } from '../App.tsx'
import { commitSave, startExpeditionFromUi } from '../store.ts'
import { ExpeditionPanel } from './ExpeditionPanel.tsx'
import { MapView } from './MapView.tsx'

vi.mock('../useNarrow.ts', () => ({ useNarrow: () => true }))

function freshHero(): void {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  commitSave(made.save, 'test', false)
}

describe('the map on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })
  afterEach(() => {
    commitSave(newSave(), 'test', false)
    vi.unstubAllGlobals()
  })

  it('folds the world map, hides locked routes behind a button, and pins Start', () => {
    freshHero()
    const html = renderToStaticMarkup(<MapView />)
    console.log('[ui]', 'phone map', { locked: html.match(/Show \d+ locked routes?/)?.[0] })
    expect(html).toContain('<details class="map-fold"><summary>World map</summary>')
    expect(html).toContain('Splintered Road')
    expect(html).not.toContain('Road to the Cinder Scar')
    expect(html).not.toContain('Road to the Bloodthorn Barrens')
    expect(html).toMatch(/Show \d+ locked routes/)
    expect(html).toContain('class="start-dock"')
  })

  it('folds every preparation group but Every run, each with a summary', () => {
    freshHero()
    const html = renderToStaticMarkup(<ExpeditionPanel />)
    expect(html).toMatch(/class="away-box prep-group" data-testid="every-run-box"/)
    expect(html).toMatch(/class="supply-pack prep-group is-folded"/)
    expect(html).toMatch(/class="away-box prep-group is-folded" data-testid="auto-run-box"/)
    expect(html).toContain('0/4 packed')
    expect(html).toContain('Push on at 50%')
    expect(html).toContain('Nothing starts')
  })

  it('keeps the live run above the folded map and does not add a desktop map jump', () => {
    freshHero()
    expect(startExpeditionFromUi('splintered-road')).toBeNull()
    const html = renderToStaticMarkup(<MapTab expeditionLive onGo={() => undefined} onInspectRule={() => undefined} />)
    console.log('[ui]', 'phone map after start', {
      controls: html.indexOf('aria-label="Run controls"'),
      map: html.indexOf('id="region-map"'),
    })
    expect(html.indexOf('aria-label="Run controls"')).toBeGreaterThan(-1)
    expect(html.indexOf('aria-label="Run controls"')).toBeLessThan(html.indexOf('id="region-map"'))
    expect(html).toContain('<details class="map-fold"><summary>World map</summary>')
    expect(html).not.toContain('data-testid="route-map-jump"')
    expect(html.match(/aria-label="Run controls"/g)).toHaveLength(1)
  })
})
