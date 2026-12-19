import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createHero } from '../../persist/roster.ts'
import { newSave } from '../../persist/save.ts'
import { MapTab } from '../App.tsx'
import { commitSave, setPreparationProblem, startExpeditionFromUi } from '../store.ts'
import { MapView } from './MapView.tsx'

function freshHero(): void {
  const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
  if (!made.ok) throw new Error(made.reason)
  commitSave(made.save, 'test', false)
}

function renderMapTab(): string {
  return renderToStaticMarkup(<MapTab expeditionLive={false} onGo={() => undefined} onInspectRule={() => undefined} />)
}

function renderLiveMapTab(): string {
  return renderToStaticMarkup(<MapTab expeditionLive onGo={() => undefined} onInspectRule={() => undefined} />)
}

describe('desktop expedition handoff', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })
  afterEach(() => {
    setPreparationProblem(null)
    commitSave(newSave(), 'test', false)
    vi.unstubAllGlobals()
  })

  it('keeps Start and preparation around the map until a run begins', () => {
    freshHero()
    const html = renderMapTab()
    console.log('[ui]', 'desktop map before start', {
      start: html.indexOf('data-tutor="start-expedition"'),
      map: html.indexOf('id="region-map"'),
      prep: html.indexOf('Preparation'),
    })
    expect(html.indexOf('data-tutor="start-expedition"')).toBeGreaterThan(-1)
    expect(html.indexOf('data-tutor="start-expedition"')).toBeLessThan(html.indexOf('id="region-map"'))
    expect(html.indexOf('id="region-map"')).toBeLessThan(html.indexOf('Preparation'))
    expect(html).not.toContain('data-testid="route-map-jump"')
    expect(html).not.toContain('aria-label="Run controls"')
  })

  it('puts live run controls above the route map, with one panel and a map jump', () => {
    freshHero()
    expect(startExpeditionFromUi('splintered-road')).toBeNull()
    const html = renderLiveMapTab()
    const controls = html.indexOf('aria-label="Run controls"')
    const travel = html.indexOf('data-testid="travel-status"')
    const jump = html.indexOf('data-testid="route-map-jump"')
    const map = html.indexOf('id="region-map"')
    console.log('[ui]', 'desktop map after start', { controls, travel, jump, map })
    expect(controls).toBeGreaterThan(-1)
    expect(travel).toBeGreaterThan(-1)
    expect(jump).toBeGreaterThan(-1)
    expect(jump).toBeLessThan(controls)
    expect(controls).toBeLessThan(map)
    expect(travel).toBeLessThan(map)
    expect(html.match(/aria-label="Run controls"/g)).toHaveLength(1)
    expect(html).toContain('href="#region-map"')
    expect(html).toContain('Follow it above.')
    expect(html).toContain('tabindex="-1"')
  })

  it('leaves a failed start on the map with the refusal still visible', () => {
    freshHero()
    setPreparationProblem('Unsaved changes: fix the preparation first.')
    const html = renderMapTab()
    console.log('[ui]', 'desktop failed start', { blocked: html.includes('Unsaved changes: fix the preparation first.') })
    expect(html).toContain('data-testid="start-blocked"')
    expect(html).toContain('Unsaved changes: fix the preparation first.')
    expect(html.indexOf('data-testid="start-blocked"')).toBeLessThan(html.indexOf('id="region-map"'))
    expect(html).not.toContain('aria-label="Run controls"')
    expect(renderToStaticMarkup(<MapView />)).toContain('disabled=""')
  })
})
