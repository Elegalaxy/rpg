import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createHero } from '../persist/roster.ts'
import { newSave } from '../persist/save.ts'
import { applyAccess, storedAccess } from './access.ts'
import App, { ThemeSwitch } from './App.tsx'
import { commitSave } from './store.ts'

vi.mock('./useNarrow.ts', () => ({ useNarrow: () => true }))

function stubAccessStore(): Map<string, string> {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
  return store
}

describe('Welcome accessibility on a phone', () => {
  afterEach(() => {
    commitSave(newSave(), 'test', false)
    vi.unstubAllGlobals()
  })

  it('offers Text, Contrast and Motion above the hero form, and keeps the first-run coach', () => {
    commitSave(newSave(), 'test', false)
    const html = renderToStaticMarkup(<App />)
    console.log('[ui]', 'welcome access', {
      accessAt: html.indexOf('Accessibility settings'),
      formAt: html.indexOf('aria-label="Create a hero"'),
      coach: html.includes('data-testid="tutorial"'),
    })
    const welcomeAt = html.indexOf('aria-label="Welcome"')
    const accessAt = html.indexOf('Accessibility settings')
    const formAt = html.indexOf('aria-label="Create a hero"')
    expect(welcomeAt).toBeGreaterThan(-1)
    expect(accessAt).toBeGreaterThan(welcomeAt)
    expect(formAt).toBeGreaterThan(accessAt)
    expect(html).toContain('class="welcome-access"')
    expect(html).toContain('<summary>Accessibility settings</summary>')
    expect(html).toContain('Text')
    expect(html).toContain('<option value="default" selected="">Default</option>')
    expect(html).toContain('<option value="large">Large</option>')
    expect(html).toContain('Contrast')
    expect(html).toContain('<option value="high">High</option>')
    expect(html).toContain('Motion')
    expect(html).toContain('<option value="system" selected="">System</option>')
    expect(html).toContain('<option value="reduce">Reduce</option>')
    expect(html).toContain('data-tutor="hero-name"')
    expect(html).toContain('data-testid="tutorial"')
    expect(html).toContain('Skip')
    expect(html).not.toContain('Style')
    expect(html).not.toContain('Sound')
  })

  it('shows a saved Welcome choice after reload, including Large text', () => {
    stubAccessStore()
    applyAccess({ text: 'large', contrast: 'high', motion: 'reduce' })
    commitSave(newSave(), 'test', false)
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('<option value="large" selected="">Large</option>')
    expect(html).toContain('<option value="high" selected="">High</option>')
    expect(html).toContain('<option value="reduce" selected="">Reduce</option>')
    expect(storedAccess()).toEqual({ text: 'large', contrast: 'high', motion: 'reduce' })
  })

  it('keeps a Welcome choice after the hero is created, and phone More still holds the same controls', () => {
    stubAccessStore()
    applyAccess({ text: 'large', contrast: 'high', motion: 'reduce' })

    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    commitSave(made.save, 'test', false)
    const html = renderToStaticMarkup(<App />)
    expect(html).not.toContain('aria-label="Welcome"')
    expect(html).not.toContain('Accessibility settings')
    expect(html).toContain('aria-label="Tabs"')
    expect(html).toContain('More')
    expect(storedAccess()).toEqual({ text: 'large', contrast: 'high', motion: 'reduce' })

    const more = renderToStaticMarkup(<ThemeSwitch />)
    expect(more).toContain('Style')
    expect(more).toContain('Sound')
    expect(more).toContain('<option value="large" selected="">Large</option>')
    expect(more).toContain('<option value="high" selected="">High</option>')
    expect(more).toContain('<option value="reduce" selected="">Reduce</option>')
    expect(more).toContain('Text')
  })
})
