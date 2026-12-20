import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { selectedHero } from '../../persist/character.ts'
import { newSave, updatePurse } from '../../persist/save.ts'
import { buyItemFromUi, chooseHero, commitSave, createHeroFromUi, equipFromUi, getSaveStatus } from '../store.ts'
import { Equipment } from './Equipment.tsx'
import { groupItems } from './groupItems.ts'
import { Town } from './Town.tsx'

function reset(): void {
  commitSave(newSave(), 'test', false)
}

function heroReady(name = 'Ash', gold = 100): string {
  expect(createHeroFromUi({ name, race: 'human', classId: 'warrior' })).toBeNull()
  const hero = selectedHero(getSaveStatus().save)
  if (hero === null) throw new Error('no hero')
  commitSave(updatePurse(getSaveStatus().save, { gold }, hero.id), 'test gold', false)
  return hero.id
}

function wornIds(): { [slot: string]: string | null } {
  const hero = selectedHero(getSaveStatus().save)
  if (hero === null) throw new Error('no hero')
  return Object.fromEntries(Object.entries(hero.equipment).map(([slot, item]) => [slot, item?.id ?? null]))
}

function shopRowHtml(html: string, baseId: string): string {
  const marker = `data-testid="shop-${baseId}"`
  const start = html.indexOf(marker)
  if (start < 0) throw new Error(`missing shop row ${baseId}`)
  const from = html.lastIndexOf('<li', start)
  const end = html.indexOf('</li>', start)
  return html.slice(from, end)
}

describe('View in Gear after a shop purchase', () => {
  afterEach(reset)

  it('returns the new instance id, leaves worn gear alone, and shows View in Gear', () => {
    reset()
    const heroId = heroReady()
    const before = wornIds()
    const bought = buyItemFromUi('weapon-one-handed')
    expect(bought.ok).toBe(true)
    if (!bought.ok) throw new Error(bought.reason)
    const hero = selectedHero(getSaveStatus().save)!
    console.log('[ui]', 'buy success', { bought, archive: hero.purse.archive.map((item) => item.id), worn: wornIds() })
    expect(bought.itemId).toMatch(/^shop-/)
    expect(bought.heroId).toBe(heroId)
    expect(hero.purse.archive.map((item) => item.id)).toEqual([bought.itemId])
    expect(wornIds()).toEqual(before)
    const shop = renderToStaticMarkup(
      <Town place="weaponsmith" startBought={{ itemId: bought.itemId, heroId, name: 'One-handed Weapon', baseId: 'weapon-one-handed' }} />,
    )
    const boughtRow = shopRowHtml(shop, 'weapon-one-handed')
    console.log('[ui]', 'buy confirmation placement', { itemId: bought.itemId, inRow: boughtRow.includes('View in Gear'), afterList: shop.indexOf('View in Gear') > shop.indexOf('</ul>') })
    expect(boughtRow).toContain('Bought One-handed Weapon. It is in the archive.')
    expect(boughtRow).toContain('View in Gear')
    expect(boughtRow).toContain('role="status"')
    expect(shop).toContain('View in Gear')
    expect(shop).not.toContain('under Sell')
    expect(shopRowHtml(shop, 'weapon-two-handed')).not.toContain('View in Gear')
    const gear = renderToStaticMarkup(<Equipment focus={{ heroId, itemId: bought.itemId }} />)
    expect(gear).toContain(`data-item-id="${bought.itemId}"`)
    expect(gear).toContain('Just purchased')
    expect(gear).toContain('is-just-purchased')
  })

  it('keeps the error and hides View in Gear when the purchase fails', () => {
    reset()
    heroReady('Ash', 0)
    const before = wornIds()
    const failed = buyItemFromUi('weapon-one-handed')
    console.log('[ui]', 'buy failure', failed)
    expect(failed).toEqual({ ok: false, reason: 'That costs 10 gold. You have 0.' })
    expect(selectedHero(getSaveStatus().save)?.purse.archive).toEqual([])
    expect(wornIds()).toEqual(before)
    const shop = renderToStaticMarkup(
      <Town place="weaponsmith" startBuyError={{ baseId: 'weapon-one-handed', reason: failed.ok ? '' : failed.reason }} />,
    )
    const failedRow = shopRowHtml(shop, 'weapon-one-handed')
    console.log('[ui]', 'buy error placement', { inRow: failedRow.includes('That costs 10 gold. You have 0.') })
    expect(failedRow).toContain('role="alert"')
    expect(failedRow).toContain('That costs 10 gold. You have 0.')
    expect(shop).not.toContain('View in Gear')
    expect(shop).not.toContain('Just purchased')
    expect(shopRowHtml(shop, 'weapon-two-handed')).not.toContain('That costs 10 gold')
  })

  it('replaces the previous row confirmation after a later successful buy', () => {
    reset()
    const heroId = heroReady('Ash', 200)
    const first = buyItemFromUi('weapon-one-handed')
    const second = buyItemFromUi('weapon-two-handed')
    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) throw new Error('buy failed')
    const shop = renderToStaticMarkup(
      <Town
        place="weaponsmith"
        startBought={{ itemId: second.itemId, heroId, name: 'Two-handed Weapon', baseId: 'weapon-two-handed' }}
      />,
    )
    console.log('[ui]', 'later buy confirmation', { first: first.itemId, second: second.itemId })
    expect(shopRowHtml(shop, 'weapon-two-handed')).toContain('View in Gear')
    expect(shopRowHtml(shop, 'weapon-two-handed')).toContain('Bought Two-handed Weapon. It is in the archive.')
    expect(shopRowHtml(shop, 'weapon-one-handed')).not.toContain('View in Gear')
    expect(shop.match(/View in Gear/g)).toHaveLength(1)
  })

  it('marks the latest duplicate by instance id, not by name', () => {
    reset()
    const heroId = heroReady()
    const first = buyItemFromUi('weapon-one-handed')
    const second = buyItemFromUi('weapon-one-handed')
    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) throw new Error('buy failed')
    const archive = selectedHero(getSaveStatus().save)!.purse.archive
    console.log('[ui]', 'duplicate buy', { first: first.itemId, second: second.itemId, grouped: groupItems(archive).map((group) => [group.item.id, group.count]) })
    expect(first.itemId).not.toBe(second.itemId)
    expect(groupItems(archive)).toEqual([{ item: archive[0], count: 2 }])
    const gear = renderToStaticMarkup(<Equipment focus={{ heroId, itemId: second.itemId }} />)
    expect(gear).toContain(`data-testid="archive-${first.itemId}"`)
    expect(gear).toContain(`data-testid="archive-${second.itemId}"`)
    expect(gear).toContain(`class="row is-just-purchased" data-testid="archive-${second.itemId}"`)
    expect(gear).toContain(`data-testid="archive-${first.itemId}"`)
    expect(gear).not.toContain(`class="row is-just-purchased" data-testid="archive-${first.itemId}"`)
    expect(selectedHero(getSaveStatus().save)!.purse.archive.some((item) => item.id === second.itemId)).toBe(true)
  })

  it('still finds a bought off-hand when a two-handed weapon disables that slot', () => {
    reset()
    const heroId = heroReady('Ash', 200)
    const twoHand = buyItemFromUi('weapon-two-handed')
    expect(twoHand.ok).toBe(true)
    if (!twoHand.ok) throw new Error(twoHand.reason)
    expect(equipFromUi(twoHand.itemId, 'mainHand')).toBeNull()
    const wornBefore = wornIds()
    const shield = buyItemFromUi('offhand-shield')
    expect(shield.ok).toBe(true)
    if (!shield.ok) throw new Error(shield.reason)
    console.log('[ui]', 'offhand buy with two-hander', { shield: shield.itemId, worn: wornIds() })
    expect(wornIds()).toEqual(wornBefore)
    expect(wornBefore.mainHand).toBe(twoHand.itemId)
    const gear = renderToStaticMarkup(<Equipment focus={{ heroId, itemId: shield.itemId }} />)
    expect(gear).toContain('disabled by the two-handed weapon')
    expect(gear).toContain(`data-item-id="${shield.itemId}"`)
    expect(gear).toContain('Just purchased')
  })

  it('fails gracefully when the hero changed or the item is gone', () => {
    reset()
    const firstId = heroReady('Ash')
    const bought = buyItemFromUi('weapon-one-handed')
    expect(bought.ok).toBe(true)
    if (!bought.ok) throw new Error(bought.reason)
    expect(createHeroFromUi({ name: 'Brin', race: 'human', classId: 'warrior' })).toBeNull()
    const second = getSaveStatus().save.heroes.find((hero) => hero.name === 'Brin')
    if (second === undefined) throw new Error('no second hero')
    expect(chooseHero(second.id)).toBeNull()
    const switched = renderToStaticMarkup(<Equipment focus={{ heroId: firstId, itemId: bought.itemId }} />)
    console.log('[ui]', 'switched hero focus', { firstId, selected: selectedHero(getSaveStatus().save)?.id, itemId: bought.itemId })
    expect(switched).toContain('That purchase is no longer in this hero')
    expect(switched).not.toContain('Just purchased')
    expect(chooseHero(firstId)).toBeNull()
    const gone = renderToStaticMarkup(<Equipment focus={{ heroId: firstId, itemId: 'shop-missing' }} />)
    expect(gone).toContain('That purchase is no longer in this hero')
    expect(gone).not.toContain('Just purchased')
  })
})
