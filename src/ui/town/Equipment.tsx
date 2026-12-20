import { Help } from '../Help.tsx'
import { useEffect, useState } from 'react'
import { purseOf, type SavedHero } from '../../persist/save.ts'
import { debugLog } from '../debug.ts'

import { implicitText, itemBase, itemName } from '../../content/items.ts'
import { selectedHero } from '../../persist/character.ts'
import { changeKind, previewEquip, statLines, statsFor } from '../../persist/equipment.ts'
import { bagCapacity } from '../../persist/bag.ts'
import { SELL_GROUP_LABELS, SELL_GROUP_ORDER, sellGroup } from '../../persist/sellSafety.ts'
import { EQUIPMENT_SLOT_IDS, MODIFIER_STACK_CAP, gearGaps, modifierCapNotes, slotsFor, type EquipmentSlotId, type ItemInstance } from '../../sim/economy.ts'
import { uniqueDef, uniqueSignatureText } from '../../sim/uniques.ts'
import { Row } from '../Row.tsx'
import { ImplicitLine, Tag } from '../Kit.tsx'
import { UniqueLines, UniqueTag } from './UniqueLines.tsx'
import { QualityHelp } from './QualityHelp.tsx'
import { groupItems } from './groupItems.ts'
import { devAddItems, equipFromUi, unequipFromUi, useSaveStatus } from '../store.ts'

const SLOT_LABELS: { [slot in EquipmentSlotId]: string } = {
  mainHand: 'Main hand',
  offHand: 'Off hand',
  head: 'Head',
  chest: 'Chest',
  hands: 'Hands',
  feet: 'Feet',
  accessory0: 'Accessory 1',
  accessory1: 'Accessory 2',
}

/** The stat names in the order the stats panel shows them, so the panel keeps its size when gear is missing. */
const STAT_LABELS = [
  'Maximum HP',
  'Physical Power',
  'Magical Power',
  'Healing Power',
  'Armor',
  'Resistance',
  'Evasion',
  'Accuracy',
  'Critical chance',
  'Critical damage',
  'Cooldown reduction',
  'Base action time',
]

function describeItem(item: ItemInstance): string {
  const implicit = implicitText(item.baseId, item.itemLevel)
  return `${itemName(item)}, item level ${item.itemLevel}, quality ${Math.round(item.quality * 100)}%, durability ${item.durability}/${item.maxDurability}${implicit === null ? '' : `, built-in ${implicit}`}${uniqueDef(item.uniqueId) === undefined ? '' : `, unique, signature ${uniqueSignatureText(item)}`}`
}

/** One piece as a name over muted facts, with worn-down durability called out in colour and text. */
function ItemFacts({ item }: { item: ItemInstance }) {
  const fraction = item.maxDurability <= 0 ? 0 : item.durability / item.maxDurability
  const wear = item.durability <= 0 ? 'bad' : fraction < 0.3 ? 'bad' : fraction < 0.6 ? 'gold' : 'plain'
  return (
    <span className="item-facts" aria-label={describeItem(item)}>
      <strong>
        {itemName(item)} <UniqueTag item={item} />
      </strong>
      <small className="row-note">
        lvl {item.itemLevel} · {Math.round(item.quality * 100)}% quality <QualityHelp /> ·{' '}
        <Tag kind={wear} title="Durability">
          {item.durability <= 0 ? '✕ Broken' : `${wear === 'bad' ? '▼ ' : ''}${item.durability}/${item.maxDurability}`}
        </Tag>
      </small>
      {implicitText(item.baseId, item.itemLevel) === null ? null : <ImplicitLine text={implicitText(item.baseId, item.itemLevel) ?? ''} />}
      <UniqueLines item={item} />
    </span>
  )
}

function format(value: number, unit: string): string {
  return `${Math.round(value * 100) / 100}${unit}`
}

export type GearFocus = { heroId: string; itemId: string }

/** The owned piece with this instance id, worn or in the archive. Null when it is gone. */
function findHeroItem(hero: SavedHero, itemId: string): ItemInstance | null {
  for (const slot of EQUIPMENT_SLOT_IDS) {
    const worn = hero.equipment[slot]
    if (worn?.id === itemId) return worn
  }
  return hero.purse.archive.find((item) => item.id === itemId) ?? null
}

export function Equipment({ focus = null }: { focus?: GearFocus | null }) {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const [error, setError] = useState<string | null>(null)
  const [openSlot, setOpenSlot] = useState<EquipmentSlotId | null>(null)
  const focusedId = hero !== null && focus !== null && focus.heroId === hero.id ? focus.itemId : null
  const focusedItem = hero === null || focusedId === null ? null : findHeroItem(hero, focusedId)
  const focusMissing = focus !== null && (hero === null || focus.heroId !== hero.id || focusedItem === null)

  const focusHeroId = focus?.heroId ?? null
  const selectedHeroId = hero?.id ?? null
  const focusedPresent = focusedItem !== null
  const focusedWorn = focusedId !== null && hero !== null && Object.values(hero.equipment).some((item) => item?.id === focusedId)

  useEffect(() => {
    if (focusedId === null || !focusedPresent) {
      if (focusHeroId !== null) debugLog('[ui]', 'view in gear missed', { heroId: focusHeroId, itemId: focusedId, selectedHeroId, found: focusedPresent })
      return
    }
    const row = document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(focusedId)}"]`)
    debugLog('[ui]', 'view in gear', { itemId: focusedId, heroId: selectedHeroId, found: row !== null, worn: focusedWorn })
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [focusHeroId, focusedId, focusedPresent, focusedWorn, selectedHeroId])

  if (hero === null) {
    return (
      <section aria-label="Equipment">
        <h2>Equipment</h2>
        <p>Select a hero to see their equipment.</p>
        {focusMissing ? <p role="status">That purchase is no longer in this hero's gear.</p> : null}
      </section>
    )
  }
  const stats = statsFor(hero)
  const earlier = new Set(hero.pastLifeItemIds ?? [])
  const lines = stats === null ? null : statLines(stats)
  const capNotes = modifierCapNotes(hero.equipment)
  const gaps = gearGaps(hero.equipment, itemBase)
  const locked = save.expedition !== null
  const mainBase = hero.equipment.mainHand === null ? undefined : itemBase(hero.equipment.mainHand.baseId)
  const twoHanded = mainBase?.type === 'weapon' && mainBase.weaponKind === 'twoHanded'

  function candidatesFor(slot: EquipmentSlotId): ItemInstance[] {
    return purseOf(save).archive.filter((item) => {
      const base = itemBase(item.baseId)
      return base !== undefined && slotsFor(base).includes(slot)
    })
  }

  return (
    <section aria-label="Equipment">
      <h2>Equipment — {hero.name}</h2>
      {import.meta.env.DEV ? (
        <p>
          <button type="button" onClick={devAddItems}>
            Dev: add test weapons to the archive
          </button>
        </p>
      ) : null}
      {locked ? <p>Equipment is locked while an expedition is running.</p> : null}
      {focusMissing ? <p role="status">That purchase is no longer in this hero's gear.</p> : null}
      <div className="split">
        <div>
          <ul className="rows" aria-label="Worn gear">
            {EQUIPMENT_SLOT_IDS.map((slot) => {
              const item = hero.equipment[slot]
              const disabled = slot === 'offHand' && twoHanded
              const open = openSlot === slot
              const choices = open ? candidatesFor(slot) : []
              return (
                <Row
                  key={slot}
                  testId={`slot-${slot}`}
                  itemId={item?.id}
                  className={item !== null && item.id === focusedId ? 'is-just-purchased' : undefined}
                  tabIndex={item !== null && item.id === focusedId ? -1 : undefined}
                  actions={
                    <>
                      <button
                        type="button"
                        className={item === null ? 'btn-good' : undefined}
                        disabled={locked || disabled}
                        aria-expanded={open}
                        aria-label={`${item === null ? 'Choose' : 'Swap'} ${SLOT_LABELS[slot]}`}
                        onClick={() => setOpenSlot(open ? null : slot)}
                      >
                        {item === null ? 'Choose' : 'Swap'}
                      </button>
                      <button type="button" disabled={locked || item === null} aria-label={`Unequip ${SLOT_LABELS[slot]}`} onClick={() => setError(unequipFromUi(slot))}>
                        Unequip
                      </button>
                    </>
                  }
                >
                  <small className="slot-label">{SLOT_LABELS[slot]}</small>
                  {item === null ? <span className="row-note">{disabled ? 'disabled by the two-handed weapon' : 'empty'}</span> : <ItemFacts item={item} />}
                  {item !== null && item.id === focusedId ? <Tag kind="info">Just purchased</Tag> : null}
                  {open ? (
                    <div className="chooser">
                      {choices.length === 0 ? (
                        <p>Nothing in the archive fits this slot.</p>
                      ) : (
                        <ul className="rows" aria-label={`Items for ${SLOT_LABELS[slot]}`}>
                          {groupItems(choices).map(({ item: choice, count }) => {
                            const preview = previewEquip(save, hero.id, choice.id, slot)
                            return (
                              <Row
                                key={choice.id}
                                actions={
                                  <button
                                    type="button"
                                    className="btn-good"
                                    disabled={locked || preview.block !== null}
                                    aria-label={`Equip ${itemName(choice)} in ${SLOT_LABELS[slot]}`}
                                    onClick={() => {
                                      const problem = equipFromUi(choice.id, slot)
                                      setError(problem)
                                      if (problem === null) setOpenSlot(null)
                                    }}
                                  >
                                    Equip
                                  </button>
                                }
                              >
                                <ItemFacts item={choice} />
                                {count > 1 ? <strong> ×{count}</strong> : null}
                                {preview.block !== null ? (
                                  <small className="row-note" data-testid="equip-block">
                                    {preview.block}
                                  </small>
                                ) : stats === null ? (
                                  <small className="row-note">Fills the empty slot.</small>
                                ) : preview.changes.length === 0 ? (
                                  <small className="row-note">No stat changes.</small>
                                ) : (
                                  <small className="row-note change-list" data-testid="equip-changes">
                                    {preview.changes.map((change) => {
                                      const kind = changeKind(change.label, change.before, change.after)
                                      if (kind === 'same') return null
                                      return (
                                        <span key={change.label} className={kind === 'better' ? 'change-better' : 'change-worse'}>
                                          {change.label} {format(change.before, change.unit)} → {format(change.after, change.unit)}
                                        </span>
                                      )
                                    })}
                                  </small>
                                )}
                              </Row>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </Row>
              )
            })}
          </ul>
          {gaps.length > 0 ? <p role="alert">Cannot fight yet. Missing: {gaps.map((gap) => SLOT_LABELS[gap as EquipmentSlotId] ?? gap).join(', ')}.</p> : null}
          {error !== null ? <p role="alert">{error}</p> : null}
          <h3>In the archive</h3>
          {purseOf(save).archive.length === 0 ? (
            <p>The archive is empty.</p>
          ) : (
            <p>
              Your spare gear
              <Help label="About the archive">Pick a slot above to equip one of these.</Help>
            </p>
          )}
          {SELL_GROUP_ORDER.filter((group) => group !== 'worn').map((group) => {
            const members = purseOf(save).archive.filter((item) => sellGroup(item, false, earlier) === group)
            if (members.length === 0) return null
            return (
              <section key={group} aria-label={`Archive: ${SELL_GROUP_LABELS[group]}`}>
                <h4 className="sell-group">
                  {SELL_GROUP_LABELS[group]} <span className="muted">({members.length})</span>
                </h4>
                <ul className="rows" aria-label={`Archive, ${SELL_GROUP_LABELS[group]}`}>
                  {members.map((item) => (
                    <Row
                      key={item.id}
                      testId={`archive-${item.id}`}
                      itemId={item.id}
                      className={item.id === focusedId ? 'is-just-purchased' : undefined}
                      tabIndex={item.id === focusedId ? -1 : undefined}
                    >
                      <ItemFacts item={item} />
                      <Tag kind={group === 'current' ? 'plain' : 'info'}>{group === 'heirloom' ? 'Heirloom' : group === 'earlier' ? 'Earlier life' : 'Current life'}</Tag>
                      {item.id === focusedId ? <Tag kind="info">Just purchased</Tag> : null}
                    </Row>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
        <aside className="sticky-panel stats-panel" aria-label="Derived stats">
          <h3>Stats</h3>
          <table>
            <tbody>
              {STAT_LABELS.map((label) => {
                const line = lines?.find((entry) => entry.label === label)
                return (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td data-testid={`stat-${label}`}>{line === undefined ? '—' : format(line.value, line.unit)}</td>
                  </tr>
                )
              })}
              <tr>
                <th scope="row">Bag room</th>
                <td data-testid="stat-Bag room">{bagCapacity(hero)}</td>
              </tr>
            </tbody>
          </table>
          {capNotes.map((note) => (
            <p key={note} className="row-note" data-testid="modifier-cap-note">
              {note}
              <Help label="About the modifier limit">
                The same modifier counts at most {MODIFIER_STACK_CAP} times across worn gear. Extra pieces still work as gear but add nothing for that modifier.
              </Help>
            </p>
          ))}
          {stats === null ? (
            <p className="row-note">
              Stats pending
              <Help label="About stats">Stats show once every slot is filled.</Help>
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  )
}
