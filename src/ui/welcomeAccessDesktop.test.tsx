import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { createHero } from '../persist/roster.ts'
import { newSave } from '../persist/save.ts'
import App from './App.tsx'
import { commitSave } from './store.ts'

describe('Welcome accessibility on a wide screen', () => {
  afterEach(() => {
    commitSave(newSave(), 'test', false)
  })

  it('keeps Text, Contrast and Motion in the top bar, without the phone Welcome disclosure', () => {
    commitSave(newSave(), 'test', false)
    const welcome = renderToStaticMarkup(<App />)
    expect(welcome).toContain('aria-label="Welcome"')
    expect(welcome).toContain('Style')
    expect(welcome).toContain('Text')
    expect(welcome).toContain('Contrast')
    expect(welcome).toContain('Motion')
    expect(welcome).not.toContain('Accessibility settings')

    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    commitSave(made.save, 'test', false)
    const play = renderToStaticMarkup(<App />)
    expect(play).not.toContain('aria-label="Welcome"')
    expect(play).toContain('Style')
    expect(play).toContain('Text')
    expect(play).not.toContain('Accessibility settings')
  })
})
