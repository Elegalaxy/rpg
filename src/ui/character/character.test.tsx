import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { classIdentity, raceIdentity } from '../../content/heroes.ts'
import { selectedHero } from '../../persist/character.ts'
import { withView } from '../../persist/offline.ts'
import { createHero } from '../../persist/roster.ts'
import { newSave } from '../../persist/save.ts'
import { beginExpedition } from '../../persist/world.ts'
import { commitSave } from '../store.ts'
import { AwayReportView } from '../AwayPanel.tsx'

import { Attributes } from './Attributes.tsx'
import { CreateHero } from './CreateHero.tsx'
import { Loadout } from './Loadout.tsx'
import { Roster } from './Roster.tsx'
import { Rules, RulesForm } from './Rules.tsx'
import { SkillWeb } from './SkillWeb.tsx'

describe('hero creation screen', () => {
  it('names the empty roster and the starting slots', () => {
    const html = renderToStaticMarkup(<Roster />)
    expect(html).toContain('No heroes yet')
    expect(html).toContain('0 of 2 slots in use')
  })

  it('offers every race and class with the first summaries visible', () => {
    const html = renderToStaticMarkup(<CreateHero />)
    for (const race of ['Human', 'Elf', 'Beastfolk', 'Undead', 'Dwarf']) expect(html).toContain(race)
    for (const name of ['Warrior', 'Assassin', 'Ranger', 'Mage', 'Cleric']) expect(html).toContain(name)
    expect(html).toContain(raceIdentity.human.summary)
    expect(html).toContain(classIdentity.warrior.summary)
    expect(html).toContain('Create hero')
  })
})

describe('allocation screens without a hero', () => {
  it('ask for a selected hero', () => {
    expect(renderToStaticMarkup(<Attributes />)).toContain('Select a hero to allocate attribute points.')
    expect(renderToStaticMarkup(<SkillWeb />)).toContain('Select a hero to see their skill web.')
  })
})

describe('loadout and rules screens without a hero', () => {
  it('ask for a selected hero', () => {
    expect(renderToStaticMarkup(<Loadout />)).toContain('Select a hero to choose their skills.')
    expect(renderToStaticMarkup(<Rules />)).toContain('Select a hero to edit their rules.')
  })
})

describe('rules screen unstocked supplies', () => {
  function freshWarrior() {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    const hero = selectedHero(made.save)
    if (hero === null) throw new Error('no hero')
    return hero
  }

  it('shows eight No supply badges and the summary on a fresh warrior', () => {
    const html = renderToStaticMarkup(<RulesForm hero={freshWarrior()} />)
    const badges = html.match(/>No supply</g) ?? []
    console.log('[ui]', 'fresh warrior no-supply badges', { badges: badges.length, summary: html.includes('8 of these rules use supplies you have none of') })
    expect(badges).toHaveLength(8)
    expect(html).toContain('8 of these rules use supplies you have none of, so the hero skips them for now. Stock and pack them to switch them on, or remove them to make room.')
    expect(html).toContain('Rules: 12 of 12')
  })

  it('drops the badge and the count after the hero has that supply in the stash or packed', () => {
    const hero = freshWarrior()
    const stashed = { ...hero, purse: { ...hero.purse, supplies: { 'healing-draught': 1 } } }
    const stashHtml = renderToStaticMarkup(<RulesForm hero={stashed} />)
    const stashBadges = stashHtml.match(/>No supply</g) ?? []
    console.log('[ui]', 'after stash healing-draught', { badges: stashBadges.length })
    expect(stashBadges).toHaveLength(7)
    expect(stashHtml).toContain('7 of these rules use supplies you have none of')
    const packed = { ...hero, packedSupplies: ['healing-draught'] }
    const packedHtml = renderToStaticMarkup(<RulesForm hero={packed} />)
    expect((packedHtml.match(/>No supply</g) ?? []).length).toBe(7)
    expect(packedHtml).toContain('7 of these rules use supplies you have none of')
  })

  it('never badges a combat skill as No supply', () => {
    const hero = {
      ...freshWarrior(),
      priorityRows: [{ skillId: 'driving-blow', conditions: [] }],
    }
    const html = renderToStaticMarkup(<RulesForm hero={hero} />)
    expect(html).toContain('Driving Blow')
    expect(html).not.toContain('No supply')
    expect(html).not.toContain('of these rules use supplies you have none of')
  })

  it('counts unstocked rules from the active stack', () => {
    const hero = {
      ...freshWarrior(),
      ruleStacks: [{ id: 'stack-1', name: 'Fight', when: [], rows: [{ skillId: 'driving-blow', conditions: [] }] }],
    }
    const defaultHtml = renderToStaticMarkup(<RulesForm hero={hero} />)
    expect(defaultHtml).toContain('8 of these rules use supplies you have none of')
    const stackHtml = renderToStaticMarkup(<RulesForm hero={hero} initialTab="stack-1" />)
    console.log('[ui]', 'active stack unstocked summary', { defaultHas: defaultHtml.includes('8 of these rules'), stackHas: stackHtml.includes('of these rules use supplies you have none of') })
    expect(stackHtml).not.toContain('of these rules use supplies you have none of')
    expect(stackHtml).not.toContain('No supply')
  })
})

describe('rules screen telegraph hint', () => {
  it('explains a telegraph condition in the open rule', () => {
    const made = createHero(newSave(), { name: 'Ash', race: 'human', classId: 'warrior' })
    if (!made.ok) throw new Error(made.reason)
    const hero = selectedHero(made.save)
    if (hero === null) throw new Error('no hero')
    const telegraphRow = hero.priorityRows.findIndex((row) => (row.conditions ?? []).some((condition) => condition.kind === 'telegraph'))
    expect(telegraphRow).toBeGreaterThanOrEqual(0)
    const html = renderToStaticMarkup(<RulesForm hero={hero} initialOpenRule={telegraphRow} />)
    expect(html).toContain('Watches every enemy. Answer with Shield Brace, Ward, Mana Ward, Fade Back or Ward Charm.')
  })
})

describe('roster away badges', () => {
  it('shows a background run on the hero card, with the route, fights and bag', () => {
    let save = newSave()
    for (const name of ['Ash', 'Brin']) {
      const made = createHero(save, { name, race: 'human', classId: 'warrior' })
      if (!made.ok) throw new Error(made.reason)
      save = made.save
    }
    save = withView({ ...save, selectedHeroId: 'hero-1' }, 'hero-2', (view) => {
      const begun = beginExpedition(view, 'splintered-road', 3)
      if (!begun.ok) throw new Error(begun.reason)
      return begun.save
    })
    commitSave(save, 'test', false)
    const html = renderToStaticMarkup(<Roster />)
    expect(html).toContain('Away: Splintered Road, 0 fights, bag 0/20')
    expect(html).toContain('away-status-hero-2')
    expect(html).not.toContain('away-status-hero-1')
  })
})

describe('away report table', () => {
  it('has one row per hero and the shared crafts and discoveries below', () => {
    const hero = {
      heroId: 'hero-1',
      heroName: 'Ash',
      routeId: 'splintered-road',
      runs: 4,
      fightsWon: 12,
      retreats: 0,
      defeated: false,
      xp: 340,
      levelsGained: 1,
      gold: 95,
      materials: { shard: 6 },
      contractsFinished: 0,
      stopped: 'runLimit' as const,
      note: null,
    }
    const html = renderToStaticMarkup(
      <AwayReportView
        report={{
          awayMs: 3_600_000,
          replayedMs: 3_600_000,
          crafts: ['Brin finished a sword.'],
          craftBaseIds: [],
          discovered: ['Withered Grove'],
          heroes: [hero, { ...hero, heroId: 'hero-2', heroName: 'Brin', stopped: 'defeat', defeated: true, materials: {} }],
        }}
      />,
    )
    expect(html).toContain('Route')
    expect(html).toContain('Splintered Road')
    expect(html).toContain('away-row-hero-1')
    expect(html).toContain('away-row-hero-2')
    expect(html).toContain('Run limit reached')
    expect(html).toContain('Defeated')
    expect(html).toContain('Brin finished a sword.')
    expect(html).toContain('Discovered: Withered Grove.')
    expect(html).toContain('Materials brought home by Ash (6)')
  })
})
