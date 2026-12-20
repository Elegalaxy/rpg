import { useEffect, useState, type ReactNode } from 'react'

import { itemName } from '../../content/items.ts'
import { PLACES, dealsIn, placeTable, type PlaceDef, type PlaceId } from '../../content/places.ts'
import { BUYABLE_MATERIALS, MATERIAL_BUY_PRICE, MATERIAL_SELL_PRICE, repairCost, shopStock } from '../../content/shop.ts'
import { materialSources } from '../../content/materialSources.ts'
import { SUPPLIES } from '../../content/supplies.ts'
import { selectedHero } from '../../persist/character.ts'
import { recipePrice, recipesForSale, supplyLock } from '../../persist/crafting.ts'
import { DRILL_MS, MAX_DRILLS_PER_LEVEL, purseOf, type SaveData } from '../../persist/save.ts'
import { drillInfo, heroAway, trainCheck } from '../../persist/training.ts'
import { wearerOf } from '../../persist/equipment.ts'
import { previewBuy, repairAllCost } from '../../persist/town.ts'
import { GearChanges } from './GearChanges.tsx'
import { groupItems } from './groupItems.ts'
import { SellList } from './SellList.tsx'
import { ITEM_MODIFIERS, appliesToText, modifierTextFor, type ItemBase, type ItemInstance } from '../../sim/economy.ts'
import { SUPPLY_SLOT_COUNT } from '../../sim/expedition.ts'
import { packSlots, stackLimit } from '../../persist/pack.ts'
import { PackWorkshop } from './PackWorkshop.tsx'
import { Collapsible } from '../Collapsible.tsx'
import { Help } from '../Help.tsx'
import { ImplicitLine, Kpi, KpiRow, ShopRow, Tag } from '../Kit.tsx'
import { debugLog } from '../debug.ts'
import { useNarrow } from '../useNarrow.ts'
import {
  buyItemFromUi,
  buyRecipeFromUi,
  brewSupplyFromUi,
  buySupplyFromUi,
  devTownTools,
  payDebtFromUi,
  repairAllFromUi,
  repairOneFromUi,
  sellMaterialFromUi,
  trainHeroFromUi,
  buyMaterialFromUi,
  useSaveStatus,
} from '../store.ts'
import { Contracts } from './Contracts.tsx'
import { Craft, type CraftPart } from './Craft.tsx'
import { markRecipesSeen, newRecipeIds, useSeenRecipes } from './enchanterSeen.ts'
import { SupplyCard } from './SupplyCard.tsx'
import { UniqueTag } from './UniqueLines.tsx'

export { PLACES, type PlaceId }

/** Messages for one place: the last success, or the last problem. */
function useMessages(): { run: (problem: string | null, done: string) => void; clear: () => void; messages: ReactNode } {
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  function run(problem: string | null, done: string): void {
    setError(problem)
    setMessage(problem === null ? done : null)
  }
  function clear(): void {
    setError(null)
    setMessage(null)
  }
  return {
    run,
    clear,
    messages: (
      <>
        {message !== null ? <p data-testid="town-message">{message}</p> : null}
        {error !== null ? <p role="alert">{error}</p> : null}
      </>
    ),
  }
}

export type BoughtGear = { itemId: string; heroId: string; name: string; baseId: string }

/** A failed shop buy, kept on the row that was clicked. */
export type BuyGearError = { baseId: string; reason: string }

/** The hero's purse, shown on every place: gold, debt, and each material side by side. */
function PurseLine({ save }: { save: SaveData }) {
  const hero = selectedHero(save)
  const purse = purseOf(save)
  const narrow = useNarrow()
  const materials = Object.keys(MATERIAL_SELL_PRICE).map((id) => <Kpi compact key={id} label={id} value={purse.materials[id] ?? 0} />)
  return (
    <div className="purse">
      <div className="purse-head">
        <strong>{hero === null ? 'Purse' : `${hero.name}'s purse`}</strong>
        <Help label="About your purse">Gold, materials, and items belong to each hero. Recipes and the map are shared by all your heroes.</Help>
        {import.meta.env.DEV ? (
          <>
            <button type="button" onClick={() => devTownTools('gold')}>
              Dev: +500 gold
            </button>
            <button type="button" onClick={() => devTownTools('wear')}>
              Dev: wear gear down
            </button>
          </>
        ) : null}
      </div>
      <KpiRow label="Purse">
        <Kpi compact tone="gold" label="Gold" value={<span data-testid="gold">{purse.gold}</span>} />
        {narrow && purse.debt === 0 ? null : (
          <Kpi compact tone={purse.debt > 0 ? 'bad' : undefined} label="Debt" value={<span data-testid="debt">{purse.debt}</span>} />
        )}
        {narrow ? null : materials}
      </KpiRow>
      {narrow ? (
        <details className="purse-materials" data-testid="purse-materials">
          <summary>Materials</summary>
          <KpiRow label="Materials">{materials}</KpiRow>
        </details>
      ) : null}
      {save.expedition !== null ? <p>Greyhaven is closed while an expedition is running.</p> : null}
    </div>
  )
}

/** Jobs on a gear counter. One is open at a time so the counter stays one screen. */
type GearJob = 'buy' | 'sell' | 'repair' | 'backpack' | CraftPart

const GEAR_JOBS: { id: GearJob; label: string; hint: string }[] = [
  { id: 'buy', label: 'Buy', hint: 'Pieces for sale at this hero’s level. A purchase goes into the archive.' },
  { id: 'sell', label: 'Sell', hint: 'What you are wearing, and what is in the archive. Archive pieces can be worn from here.' },
  { id: 'repair', label: 'Repair', hint: 'Damaged pieces of this kind. A broken piece stays equipped and does nothing until it is repaired.' },
  { id: 'craft', label: 'Craft', hint: 'Make a new piece. Pick the item, the level, the material, and a modifier you know.' },
  { id: 'upgrade', label: 'Upgrade', hint: 'Raise a piece by one level. It cannot go above the hero’s level.' },
  { id: 'sockets', label: 'Sockets', hint: 'Open a second socket, then infuse a different modifier.' },
  { id: 'ranks', label: 'Ranks', hint: 'Raise a modifier already on a piece, from rank I to II to III.' },
  { id: 'backpack', label: 'Backpack', hint: 'Craft a pack that adds supply slots for every run. Kept through reincarnation.' },
  { id: 'queue', label: 'Queue', hint: 'Jobs being made, from every shop, in order.' },
]

/** A weaponsmith, armorer, or jeweler: buy, sell, repair, then craft and upgrade, all limited to the shop's kind of item. */
function GearShop({
  place,
  startJob = 'buy',
  startBought,
  startBuyError,
  onViewInGear,
}: {
  place: PlaceDef
  startJob?: GearJob
  startBought?: BoughtGear
  startBuyError?: BuyGearError
  onViewInGear?: (bought: BoughtGear) => void
}) {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const { run, clear, messages } = useMessages()
  const [job, setJob] = useState<GearJob>(startJob)
  const [bought, setBought] = useState<BoughtGear | null>(startBought ?? null)
  const [buyError, setBuyError] = useState<BuyGearError | null>(startBuyError ?? null)
  const closed = save.expedition !== null
  const mine = (item: ItemInstance) => dealsIn(place, item.baseId)
  useEffect(() => {
    if (bought === null) return
    const button = document.querySelector<HTMLButtonElement>('[data-testid="view-in-gear"]')
    debugLog('[ui]', 'shop buy confirmation', { itemId: bought.itemId, baseId: bought.baseId, found: button !== null })
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [bought])
  if (hero === null) return <p>Select a hero to trade here.</p>
  const buyGear = (baseId: string, name: string): void => {
    const result = buyItemFromUi(baseId)
    debugLog('[ui]', 'shop buy', { baseId, ok: result.ok, itemId: result.ok ? result.itemId : null, reason: result.ok ? null : result.reason })
    if (!result.ok) {
      setBought(null)
      setBuyError({ baseId, reason: result.reason })
      clear()
      return
    }
    clear()
    setBuyError(null)
    setBought({ itemId: result.itemId, heroId: result.heroId, name, baseId })
  }
  const gold = purseOf(save).gold
  const worn = Object.values(hero.equipment).filter((item): item is ItemInstance => item !== null && mine(item))
  const archived = purseOf(save).archive.filter(mine)
  const damaged = [...worn, ...archived].filter((item) => item.durability < item.maxDurability)
  const repairAllPrice = repairAllCost(hero, mine)
  const queueCount = purseOf(save).craftQueue.length
  // The Backpack counter is the Armorer's only.
  const jobs = GEAR_JOBS.filter((entry) => entry.id !== 'backpack' || place.id === 'armorer')
  const current = jobs.find((entry) => entry.id === job) ?? jobs[0]
  const waiting = (id: GearJob): number => (id === 'repair' ? damaged.length : id === 'queue' ? queueCount : 0)
  const craftPart = job === 'craft' || job === 'upgrade' || job === 'sockets' || job === 'ranks' || job === 'queue' ? job : null
  return (
    <>
      <nav className="gear-jobs" aria-label="Gear jobs">
        {jobs.map((entry) => {
          const count = waiting(entry.id)
          return (
            <button
              key={entry.id}
              type="button"
              aria-pressed={job === entry.id}
              onClick={() => {
                setJob(entry.id)
                if (entry.id !== 'buy') {
                  setBought(null)
                  setBuyError(null)
                }
              }}
            >
              {entry.label}
              {count > 0 ? (
                <span className="badge" role="status" aria-label={`${count} waiting`}>
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>
      <p className="muted">{current?.hint}</p>
      {job === 'buy' ? (
        <>
      <h3>Buy</h3>
      <ul className="shop-rows">
        {shopStock(hero.progress.level, wearerOf(hero))
          .filter((entry) => dealsIn(place, entry.baseId))
          .map((entry) => (
            <ShopRow
              key={entry.baseId}
              testId={`shop-${entry.baseId}`}
              name={entry.name}
              effect={
                <>
                  {`Item level ${entry.itemLevel} · Quality 100%`}
                  {entry.implicit === null ? null : <ImplicitLine text={entry.implicit} />}
                </>
              }
              note={<GearChanges preview={previewBuy(save, hero.id, entry.baseId)} empty="No stat change from what you wear." />}
              costs={[[{ kind: 'gold', amount: entry.price }]]}
              actions={
                <button
                  type="button"
                  className="btn-primary"
                  disabled={closed || gold < entry.price}
                  aria-label={`Buy ${entry.baseId}`}
                  onClick={() => buyGear(entry.baseId, entry.name)}
                >
                  Buy
                </button>
              }
              status={
                bought !== null && bought.baseId === entry.baseId ? (
                  <p data-testid="town-message" role="status">
                    Bought {bought.name}. It is in the archive.{' '}
                    <button
                      type="button"
                      className="btn-primary"
                      data-testid="view-in-gear"
                      onClick={() => {
                        debugLog('[ui]', 'view in gear click', { itemId: bought.itemId, heroId: bought.heroId, selectedHeroId: hero.id })
                        onViewInGear?.(bought)
                      }}
                    >
                      View in Gear
                    </button>
                  </p>
                ) : buyError !== null && buyError.baseId === entry.baseId ? (
                  <p role="alert">{buyError.reason}</p>
                ) : undefined
              }
            />
          ))}
      </ul>
        </>
      ) : null}

      {job === 'sell' ? (
        <>
      <h3>Sell</h3>
      <SellList save={save} hero={hero} worn={worn} archived={archived} closed={closed} run={run} />
        </>
      ) : null}

      {job === 'repair' ? (
        <>
      <h3>Repair</h3>
      {repairAllPrice > 0 ? (
        <div className="upgrade-all">
          <button type="button" className="btn-good" disabled={closed || gold < repairAllPrice} onClick={() => run(repairAllFromUi(mine), 'Repaired everything worn of this kind.')}>
            Repair everything worn here <Tag kind="gold">{repairAllPrice} gold</Tag>
          </button>
        </div>
      ) : null}
      {damaged.length === 0 ? <p>Nothing of this kind is damaged.</p> : null}
      <ul className="shop-rows">
        {groupItems(damaged).map(({ item, count }) => (
          <ShopRow
            key={item.id}
            name={
              <>
                {itemName(item)} <UniqueTag item={item} />
              </>
            }
            owned={count > 1 ? count : undefined}
            effect={item.durability === 0 ? `Broken · ${item.durability}/${item.maxDurability}` : `Durability ${item.durability}/${item.maxDurability}`}
            costs={[[{ kind: 'gold', amount: repairCost(item) }]]}
            actions={
              <button
                type="button"
                className="btn-good"
                disabled={closed || gold < repairCost(item)}
                aria-label={`Repair ${item.id}`}
                onClick={() => run(repairOneFromUi(item.id), `Repaired ${itemName(item)}.`)}
              >
                Repair
              </button>
            }
          />
        ))}
      </ul>
        </>
      ) : null}

      {job === 'backpack' ? <PackWorkshop /> : null}

      {job === 'buy' ? null : messages}
      <Craft accepts={(baseId) => dealsIn(place, baseId)} part={craftPart} />
    </>
  )
}

function PotionShop() {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const { run, messages } = useMessages()
  const closed = save.expedition !== null
  const purse = purseOf(save)
  const gold = purse.gold
  const slots = hero === null ? SUPPLY_SLOT_COUNT : packSlots(hero)
  const limit = stackLimit(slots)
  return (
    <>
      <p>
        "Pack up to {slots} before you set out
        {limit === null ? '' : `, at most ${limit} of each`}. Whatever you don't use, you bring home."
      </p>
      <ul className="supply-cards">
        {SUPPLIES.map((supply) => (
          <SupplyCard
            key={supply.id}
            supply={supply}
            owned={purse.supplies[supply.id] ?? 0}
            haveMaterial={purse.materials[supply.brew.materialId] ?? 0}
            gold={gold}
            closed={closed}
            batch={limit ?? SUPPLY_SLOT_COUNT}
            heroSelected={hero !== null}
            lock={supplyLock(save, supply.id)}
            onBuy={(quantity) => run(buySupplyFromUi(supply.id, quantity), quantity === 1 ? `Bought 1 ${supply.name}.` : `Bought ${quantity} ${supply.name}s.`)}
            onBrew={(quantity) => run(brewSupplyFromUi(supply.id, quantity), quantity === 1 ? `Brewed 1 ${supply.name}.` : `Brewed ${quantity} ${supply.name}s.`)}
          />
        ))}
      </ul>
      {messages}
    </>
  )
}

/** Quantity steps between selling one and selling all. A step larger than the stack is hidden. */
const SELL_STEPS: readonly number[] = [1, 10, 100]
/** Quantity steps for buying a common material. All are always shown so the row does not change shape. */
const BUY_STEPS: readonly number[] = [1, 10, 100]

function TradingPost() {
  const { save } = useSaveStatus()
  const { run, messages } = useMessages()
  const closed = save.expedition !== null
  const owned = purseOf(save).materials
  const gold = purseOf(save).gold
  const ids = [...new Set([...Object.keys(MATERIAL_SELL_PRICE), ...Object.keys(owned)])]
  return (
    <>
      <Help label="About buying materials">Buying costs five times what selling pays; only common materials are for sale.</Help>
      <ul className="shop-rows">
        {ids.map((id) => {
          const quantity = owned[id] ?? 0
          const sources = materialSources(id)
          const buyUnit = BUYABLE_MATERIALS.includes(id) ? MATERIAL_BUY_PRICE[id] : undefined
          const elsewhere = [...sources.enemies, ...sources.resources]
          return (
            <ShopRow
              key={id}
              name={id.charAt(0).toUpperCase() + id.slice(1)}
              owned={quantity}
              effect="Crafting material"
              note={
                sources.routes.length + elsewhere.length === 0 ? undefined : (
                  <span data-testid={`sources-${id}`}>
                    Where to find: {sources.routes.join(', ')}
                    {elsewhere.length === 0 ? null : <span className="muted-inline"> · {elsewhere.join(', ')}</span>}
                  </span>
                )
              }
              costs={[[{ kind: 'gold', amount: MATERIAL_SELL_PRICE[id] ?? 0, prefix: '+' }]]}
              actions={
                <>
                  <span className="trade-group">
                    <span className="trade-label">Sell</span>
                  {SELL_STEPS.filter((step) => step === 1 || step <= quantity).map((step) => (
                    <button
                      key={step}
                      type="button"
                      className="btn-warn"
                      disabled={closed || quantity < step}
                      title={quantity < 1 ? `You have no ${id}` : undefined}
                      aria-label={`Sell ${step} ${id}`}
                      onClick={() => run(sellMaterialFromUi(id, step), `Sold ${step} ${id}.`)}
                    >
                      Sell {step} (+{step * (MATERIAL_SELL_PRICE[id] ?? 0)} g)
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn-warn"
                    disabled={closed || quantity < 1}
                    title={quantity < 1 ? `You have no ${id}` : undefined}
                    aria-label={`Sell all ${id}`}
                    onClick={() => run(sellMaterialFromUi(id, quantity), `Sold ${quantity} ${id}.`)}
                  >
                    Sell all (+{quantity * (MATERIAL_SELL_PRICE[id] ?? 0)} g)
                  </button>
                  </span>
                  {buyUnit === undefined ? null : (
                    <span className="trade-group">
                      <span className="trade-label">Buy</span>
                      {BUY_STEPS.map((step) => {
                        const cost = step * buyUnit
                        const reason = closed ? 'Closed during an expedition' : gold < cost ? `Need ${cost - gold} more gold` : undefined
                        return (
                          <button
                            key={step}
                            type="button"
                            className="btn-info"
                            disabled={reason !== undefined}
                            title={reason}
                            aria-label={`Buy ${step} ${id}`}
                            onClick={() => run(buyMaterialFromUi(id, step), `Bought ${step} ${id}.`)}
                          >
                            Buy {step} (-{cost} g)
                          </button>
                        )
                      })}
                      <small className="row-note trade-reason" data-testid={`buy-reason-${id}`}>
                        {closed ? 'Closed during an expedition' : gold < buyUnit ? `Need ${buyUnit - gold} more gold to buy 1` : ''}
                      </small>
                    </span>
                  )}
                </>
              }
            />
          )
        })}
      </ul>
      {messages}
    </>
  )
}

const RECIPE_GROUPS: { type: ItemBase['type']; name: string }[] = [
  { type: 'weapon', name: 'Weapons' },
  { type: 'offHand', name: 'Off-hands' },
  { type: 'armor', name: 'Armor' },
  { type: 'accessory', name: 'Accessories' },
]

function Enchanter() {
  const { save } = useSaveStatus()
  const { run, messages } = useMessages()
  const closed = save.expedition !== null
  const forSale = recipesForSale(save)
  const heroLevel = selectedHero(save)?.progress.level ?? 1
  const heroClass = selectedHero(save)?.classId
  const gold = purseOf(save).gold
  const seen = useSeenRecipes()
  // The recipes that were new when the player opened this place keep their tag until they leave.
  const [fresh] = useState(() => newRecipeIds(save, seen))
  useEffect(() => {
    markRecipesSeen(fresh)
  }, [fresh])

  const entries = forSale.flatMap((entry) => {
    const modifier = ITEM_MODIFIERS[entry.modifierId]
    return modifier === undefined ? [] : [{ entry, modifier, price: recipePrice(entry.modifierId) }]
  })
  type Listed = (typeof entries)[number]
  const learnable = (item: Listed) => item.entry.locked === null && heroLevel >= item.modifier.minLevel
  const newest = entries
    .filter(learnable)
    .reduce<Listed | null>((best, item) => (best === null || item.modifier.minLevel >= best.modifier.minLevel ? item : best), null)
  const groups = RECIPE_GROUPS.map((group) => ({
    ...group,
    items: entries
      .filter((item) => item.modifier.appliesTo[0] === group.type)
      .sort((a, b) => a.modifier.minLevel - b.modifier.minLevel || a.price - b.price || a.modifier.name.localeCompare(b.modifier.name)),
  })).filter((group) => group.items.length > 0)
  const firstOpen = newest !== null ? groups.find((group) => group.items.includes(newest)) : groups[0]
  return (
    <>
      <p>
        {forSale.length === 0 ? 'You know every recipe.' : 'Recipes for sale'}
        <Help label="About recipes">
          A recipe lets every hero craft gear with that modifier at the matching shop. A recipe that fits several kinds of item is listed under its first kind.
        </Help>
      </p>
      {groups.map((group) => {
        const ready = group.items.filter((item) => learnable(item) && gold >= item.price).length
        return (
          <Collapsible
            key={group.type}
            testId={`recipes-${group.type}`}
            defaultOpen={group === firstOpen}
            summary={
              <>
                <strong>{group.name}</strong>
                <span className="fold-count" title="Recipes you can learn right now">
                  {ready} of {group.items.length} ready
                </span>
              </>
            }
          >
            <ul className="shop-rows">
              {group.items.map(({ entry, modifier, price }) => (
                <ShopRow
                  key={entry.modifierId}
                  name={
                    <>
                      {modifier.name}
                      {fresh.includes(entry.modifierId) ? (
                        <>
                          {' '}
                          <Tag kind="good">New</Tag>
                        </>
                      ) : null}
                    </>
                  }
                  effect={`${modifierTextFor(modifier, heroClass)} · ${appliesToText(modifier)}`}
                  costs={[[{ kind: 'gold', amount: price }]]}
                  note={
                    <>
                      <Tag kind="info">Needs level {modifier.minLevel}</Tag>
                      {entry.locked === null ? null : (
                        <>
                          {' '}
                          <Tag kind="bad">Locked</Tag> <span data-testid="recipe-lock">{entry.locked}</span>
                        </>
                      )}
                    </>
                  }
                  actions={
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={closed || entry.locked !== null || gold < price || heroLevel < modifier.minLevel}
                      title={entry.locked ?? (heroLevel < modifier.minLevel ? `Needs hero level ${modifier.minLevel}` : undefined)}
                      aria-label={`Learn ${modifier.name} recipe`}
                      onClick={() => run(buyRecipeFromUi(entry.modifierId), `Learned the ${modifier.name} recipe.`)}
                    >
                      Learn
                    </button>
                  }
                />
              ))}
            </ul>
          </Collapsible>
        )
      })}
      {messages}
    </>
  )
}

/** The Trainer: up to three paid drills a level, each a tenth of the level's XP (a fifth from level 10). */
function Trainer() {
  const { save } = useSaveStatus()
  const { run, messages } = useMessages()
  const hero = selectedHero(save)
  if (hero === null) return <p>Select a hero to train.</p>
  const info = drillInfo(hero)
  const refusal = trainCheck(save, hero)
  const level = hero.progress.level
  const queue = hero.training?.queue ?? []
  const away = heroAway(save, hero)
  return (
    <>
      <KpiRow label="Next drill">
        <Kpi compact label="XP gained" value={<span data-testid="drill-xp">+{info.xp}</span>} />
        <Kpi compact tone="gold" label="Price" value={<span data-testid="drill-price">{info.left === 0 ? '-' : info.price}</span>} />
        <Kpi compact label="Drills left" value={<span data-testid="drill-left">{info.left} of {MAX_DRILLS_PER_LEVEL}</span>} />
        <Kpi compact label="Level" value={level} />
      </KpiRow>
      <button
        type="button"
        className="btn-primary"
        disabled={refusal !== null}
        aria-describedby={refusal === null ? undefined : 'drill-why'}
        onClick={() => run(trainHeroFromUi(), `Drill queued: ${info.xp} XP in ${DRILL_MS / 1000} s.`)}
      >
        Queue drill <Tag kind="gold">{info.left === 0 ? 'none left' : `${info.price} gold`}</Tag>
      </button>
      {refusal === null ? null : (
        <p id="drill-why" data-testid="drill-why" className="muted">
          {refusal}
        </p>
      )}
      {queue.length > 0 ? (
        <ul className="shop-rows" aria-label="Drill queue">
          {queue.map((drill, index) => (
            <ShopRow
              key={index}
              testId="drill"
              name={`Drill ${index + 1}`}
              effect={<span data-testid="drill-job-xp">+{drill.xp} XP</span>}
              pills={
                index > 0 ? (
                  <Tag kind="plain">Waiting</Tag>
                ) : away ? (
                  <Tag kind="plain">Paused: away</Tag>
                ) : (
                  <Tag kind="info">
                    ▶ <span data-testid="drill-left-s">{Math.ceil((hero.training?.remainingMs ?? 0) / 1000)}</span> s left
                  </Tag>
                )
              }
            />
          ))}
        </ul>
      ) : null}
      <p>
        <Help label="About drills">
          A drill takes {DRILL_MS / 1000} seconds and gives a tenth of the XP this level needs, a fifth from level 10. You can queue up to three; the XP lands as each one finishes, and the queue waits while the hero is away.
          The first costs {level * 40} gold, the second {level * 80} and the third {level * 120}; the count starts again at every level.
          Skill and attribute points arrive as with any XP.
        </Help>
      </p>
      {messages}
    </>
  )
}

function Bank() {
  const { save } = useSaveStatus()
  const { run, messages } = useMessages()
  const [pay, setPay] = useState('')
  const closed = save.expedition !== null
  const debt = purseOf(save).debt
  return (
    <>
      {debt === 0 ? (
        <p>You owe nothing.</p>
      ) : (
        <div className="controls">
          <p>
            You owe {debt} gold from rescue fees.
            <Help label="About debt">Debt blocks nothing. Pay it when you can.</Help>
          </p>
          <label>
            Pay{' '}
            <input aria-label="Debt payment" value={pay} inputMode="numeric" size={5} onChange={(event) => setPay(event.target.value)} />
          </label>{' '}
          <button
            type="button"
            className="btn-good"
            disabled={closed}
            onClick={() => {
              run(payDebtFromUi(Number(pay.trim())), `Paid ${Math.min(Number(pay.trim()), debt)} gold of debt.`)
              setPay('')
            }}
          >
            Pay debt
          </button>
        </div>
      )}
      {messages}
    </>
  )
}

/** One of Greyhaven's places. */
export function Town({
  place: id,
  startJob,
  startBought,
  startBuyError,
  onViewInGear,
}: {
  place: PlaceId
  /** Which gear counter tab opens first. Used by tests. */
  startJob?: GearJob
  /** Shows the successful purchase confirmation. Used by tests. */
  startBought?: BoughtGear
  /** Shows a failed purchase on that shop row. Used by tests. */
  startBuyError?: BuyGearError
  onViewInGear?: (bought: BoughtGear) => void
}) {
  const { save } = useSaveStatus()
  const place = placeTable[id]
  return (
    <section aria-label={place.name}>
      <h2>{place.name}</h2>
      <p>{place.blurb}</p>
      <PurseLine save={save} />
      {place.gear !== undefined ? <GearShop place={place} startJob={startJob} startBought={startBought} startBuyError={startBuyError} onViewInGear={onViewInGear} /> : null}
      {id === 'potion-shop' ? <PotionShop /> : null}
      {id === 'trading-post' ? <TradingPost /> : null}
      {id === 'trainer' ? <Trainer /> : null}
      {id === 'enchanter' ? <Enchanter /> : null}
      {id === 'contract-board' ? <Contracts /> : null}
      {id === 'bank' ? <Bank /> : null}
    </section>
  )
}
