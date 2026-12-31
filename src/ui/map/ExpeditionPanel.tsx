import { useEffect, useState, type ReactNode } from 'react'

import { selectedHero } from '../../persist/character.ts'
import { repairAllCost } from '../../persist/town.ts'
import {
  AUTO_RUN_MAX,
  AUTO_RUN_MIN,
  STOP_AFTER_MAX,
  STOP_AFTER_MIN,
  RETREAT_MAX_PERCENT,
  RETREAT_MIN_PERCENT,
  canPickCurse,
  checkPreparation,
  clampToStash,
  snapEchoRank,
  draftFor,
  packedCounts,
  quiverLimit,
  packRefusal,
  stepPacked,
  type PreparationDraft,
} from '../../persist/preparation.ts'
import { PACKS, STACK_LIMIT_REASON, packSlots } from '../../persist/pack.ts'
import { REPEAT_LIMITS, purseOf, type SavedHero } from '../../persist/save.ts'
import { firstClearRewardText } from '../../content/firstClear.ts'
import { routeCleared, routeRegion, visibleRegions } from '../../persist/world.ts'
import { CROWNED_BOSS_IDS, CROWNED_LEGACY_RANK_CAP, WARDEN_ID, bossName, echoGrowthOf, echoRanksOf } from '../../persist/echoRanks.ts'
import { echoRewardId, echoRewardText } from '../../persist/firstClear.ts'
import { nodes, routes } from '../../content/world.ts'
import { supplyLock } from '../../persist/crafting.ts'
import { countNames } from '../town/groupItems.ts'
import { bossFellText, firstClearPreview, outcomeStats, uniquePreview } from '../../persist/world.ts'
import { tutorialStep } from '../../persist/tutorial.ts'
import { ContractTrack } from './ContractTrack.tsx'
import { explainFirstFightRule, findFirstFightRule, type FirstFightRule } from './firstFightRule.ts'
import { TwistNotes } from './TwistNotes.tsx'
import { CLERIC_VOWS } from '../../sim/classes/cleric.ts'
import { MOMENTUM_CAP, bagIsFull, hpRegenRate, lootCapacityOf, safePouch, type ExpeditionState } from '../../sim/expedition.ts'
import { CURSES } from '../../sim/races/racialNodes.ts'
import { SUPPLIES, supplyName } from '../../content/supplies.ts'
import { Collapsible } from '../Collapsible.tsx'
import { debugLog } from '../debug.ts'
import { Help } from '../Help.tsx'
import { GuideLink } from '../guide/GuideLink.tsx'
import { HoldActions } from '../HoldActions.tsx'
import { DurabilityGrid, Kpi, KpiRow, Tag } from '../Kit.tsx'
import { Row } from '../Row.tsx'
import { FightView } from '../combat/FightView.tsx'
import { useNarrow } from '../useNarrow.ts'
import {
  escapeNowFromUi,
  getLastRouteId,
  setAutoEscapeFromUi,
  setAutoRunFromUi,
  setAwayRouteFromUi,
  getAutoFights,
  getAutoNotice,
  savePreparationFromUi,
  setPreparationProblem,
  settleExpeditionFromUi,
  settleAndRepeatFromUi,
  expeditionWaiting,
  getDiscoveryNotices,
  getFinishedFights,
  travelSpeedup,
  useSaveStatus,
} from '../store.ts'

const VOW_LABELS: { [vow: string]: string } = { zeal: 'Zeal', endurance: 'Endurance', temperance: 'Temperance' }
const CURSE_LABELS: { [curse: string]: string } = {
  'hollow-hunger': 'Hollow Hunger',
  'grave-patience': 'Grave Patience',
  'soul-debt': 'Soul Debt',
}

function vowLabel(vow: string | null): string | null {
  if (vow === null || vow.length === 0) return null
  return VOW_LABELS[vow] ?? vow
}

/** A cleared route AFK can start: the one named, else the last one the player picked, else the first cleared route. */
function defaultAwayRoute(hero: SavedHero, prefer?: string): string | null {
  if (prefer !== undefined && routeCleared(hero, prefer)) return prefer
  const last = getLastRouteId()
  if (last !== null && routeCleared(hero, last)) return last
  return Object.keys(routes).find((id) => routeCleared(hero, id)) ?? null
}

/** Turns the away route on or off. Off means nothing starts when the player leaves with no run. */
function AfkSwitch({ hero, routeId }: { hero: SavedHero; routeId?: string }) {
  const on = hero.awayRouteId != null
  const next = defaultAwayRoute(hero, routeId)
  return (
    <span className="run-bar-escape">
      <button
        type="button"
        data-testid="afk-toggle"
        aria-pressed={on}
        disabled={!on && next === null}
        title={!on && next === null ? 'Clear a route before AFK can start it.' : undefined}
        onClick={() => setAwayRouteFromUi(on ? null : next)}
      >
        AFK: {on ? 'On' : 'Off'}
      </button>
      <Help label="About AFK">
        Off: nothing starts when you leave with no run. On: a cleared route starts then. A run already out still follows Auto run.
      </Help>
    </span>
  )
}

/** Whether the place where a late boss waits has been discovered. */
function bossDiscovered(bossId: string, discoveries: readonly string[]): boolean {
  return Object.values(nodes).some((node) => node.encounterIds.includes(bossId) && discoveries.includes(node.discoveryId))
}

type PrepGroup = 'every' | 'pack' | 'auto' | 'orders' | 'afk'

/** A short tag: which kind of run this control belongs to. */
function PrepWho({ of }: { of: string }) {
  return <small className="prep-who">{of}</small>
}

function PreparationForm({ hero }: { hero: SavedHero }) {
  const status = useSaveStatus()
  const repairNeed = repairAllCost(hero)
  const nextEchoRank = hero.echoRank + 1
  const nextEchoReward = (hero.firstClearIds ?? []).includes(echoRewardId(nextEchoRank)) ? null : echoRewardText(nextEchoRank)
  // A late boss gets a picker once a rank of it is unlocked, and a reward line once its place is discovered.
  const crowned = CROWNED_BOSS_IDS.filter((bossId) => echoRanksOf(hero, bossId).rank > 0 || bossDiscovered(bossId, status.save.account.discoveries))
  const repairGold = purseOf(status.save).gold
  const [draft, setDraft] = useState<PreparationDraft>(() => {
    const start = draftFor(hero)
    return { ...start, supplies: clampToStash(start.supplies, hero.purse.supplies, packSlots(hero)) }
  })
  const [problems, setProblems] = useState<string[]>([])
  const [saved, setSaved] = useState(false)
  const checked = checkPreparation(hero, draft)
  const limit = quiverLimit(hero)
  const counts = packedCounts(draft.supplies)
  const packedTotal = draft.supplies.filter((id) => id !== '').length
  const slotCount = packSlots(hero)
  const narrow = useNarrow()
  const [openGroup, setOpenGroup] = useState<PrepGroup | null>('every')

  // Every change is saved as soon as it is valid, so Start never runs on stale settings. A draft that is not valid yet blocks Start.
  useEffect(() => () => setPreparationProblem(null), [])

  function patch(next: Partial<PreparationDraft>): void {
    const changed = { ...draft, ...next }
    setDraft(changed)
    const check = checkPreparation(hero, changed)
    if (!check.ok) {
      setSaved(false)
      setProblems([])
      setPreparationProblem('Unsaved changes: fix the preparation first (see the problems listed).')
      return
    }
    const refused = savePreparationFromUi(changed)
    setProblems(refused)
    setSaved(refused.length === 0)
    setPreparationProblem(refused.length === 0 ? null : 'Unsaved changes: the preparation was refused.')
  }

  function save(): void {
    const result = savePreparationFromUi(draft)
    setProblems(result)
    setSaved(result.length === 0)
  }

  /** On a phone each group folds to its legend and a one-line summary; one group is open at a time. */
  function groupClass(base: string, id: PrepGroup): string {
    return narrow ? `${base} prep-group${openGroup === id ? '' : ' is-folded'}` : base
  }

  function legend(id: PrepGroup, title: ReactNode, summary: string) {
    if (!narrow) return <legend>{title}</legend>
    const open = openGroup === id
    return (
      <legend>
        <button
          type="button"
          className="prep-toggle"
          aria-expanded={open}
          onClick={() => {
            debugLog('[ui]', 'prep group', { id, open: !open })
            setOpenGroup(open ? null : id)
          }}
        >
          <span>{title}</span>
          <span className="prep-summary">{summary}</span>
        </button>
      </legend>
    )
  }

  return (
    <section aria-label="Preparation">
      <h3>Preparation — {hero.name}</h3>
      <fieldset className={groupClass('away-box', 'every')} data-testid="every-run-box">
        {legend(
          'every',
          <>
            Every run <PrepWho of="Always" />
          </>,
          `${draft.retreatPercent.trim() === '' ? 'Never retreat' : `Retreat at ${draft.retreatPercent}%`} · ${draft.carryGold.trim() === '' ? 0 : draft.carryGold} g`,
        )}
        <div className="controls">
          <label>
            Retreat when HP is at most (%){' '}
            <input
              aria-label="Retreat threshold percent"
              value={draft.retreatPercent}
              inputMode="numeric"
              size={4}
              onChange={(event) => patch({ retreatPercent: event.target.value })}
            />
          </label>{' '}
          <small>
            {RETREAT_MIN_PERCENT} to {RETREAT_MAX_PERCENT}. Empty never retreats.
          </small>
        </div>
        {hero.classId === 'cleric' ? (
          <div className="controls">
            <label>
              Vow{' '}
              <select aria-label="Vow" value={draft.vow} onChange={(event) => patch({ vow: event.target.value })}>
                {CLERIC_VOWS.map((vow) => (
                  <option key={vow} value={vow}>
                    {VOW_LABELS[vow]}
                  </option>
                ))}
              </select>
            </label>{' '}
            <Help label="About vows">Your vow is locked for the whole expedition.</Help>
            <GuideLink id={draft.vow === '' ? 'class-cleric' : `vow-${draft.vow}`} label="Cleric vows" />
          </div>
        ) : null}
        {canPickCurse(hero) ? (
          <div className="controls">
            <label>
              Curse{' '}
              <select aria-label="Curse" value={draft.curse} onChange={(event) => patch({ curse: event.target.value })}>
                <option value="">None</option>
                {CURSES.map((curse) => (
                  <option key={curse} value={curse}>
                    {CURSE_LABELS[curse]}
                  </option>
                ))}
              </select>
            </label>{' '}
            <GuideLink id={draft.curse === '' ? 'race-undead' : `curse-${draft.curse}`} label="Undead curses" />
          </div>
        ) : null}
        {hero.classId === 'ranger' ? (
          <div className="controls">
            <label>
              Special arrows in the quiver{' '}
              <input
                aria-label="Special arrows"
                value={draft.specialAmmo}
                inputMode="numeric"
                size={3}
                onChange={(event) => patch({ specialAmmo: event.target.value })}
              />
            </label>{' '}
            <small>0 to {limit}.</small>
          </div>
        ) : null}
        <div className="controls">
          <label>
            Gold to carry{' '}
            <input
              aria-label="Gold to carry"
              value={draft.carryGold}
              inputMode="numeric"
              size={5}
              onChange={(event) => patch({ carryGold: event.target.value })}
            />
          </label>
          <Help label="About carried gold">
            The rest of your gold stays deposited and safe. Carried gold pays the rescue fee after a defeat. While a run is out your purse shows 0: the run panel
            lists what you carry and what is banked.
          </Help>
        </div>
        {hero.echoRank > 0 ? (
          <div className="controls">
            <label>
              Fractured Warden Echo rank{' '}
              <input
                aria-label="Echo rank"
                value={draft.fightRank}
                inputMode="numeric"
                size={3}
                onChange={(event) => {
                  const typed = event.target.value
                  const snapped = snapEchoRank(typed, hero.echoRank)
                  if (snapped !== typed) debugLog('[ui]', 'echo rank snapped', { typed, snapped, max: hero.echoRank })
                  patch({ fightRank: snapped })
                }}
              />
            </label>{' '}
            <Help label="About Echo ranks">
              Choose 0 to {hero.echoRank}. Each rank multiplies the Warden's HP, Power, Armor, and Resistance by {echoGrowthOf(WARDEN_ID)}. A victory unlocks the next rank.
            </Help>
            {nextEchoReward === null ? null : (
              <p data-testid="echo-next-reward">
                Beating the Warden at rank {hero.echoRank} unlocks rank {hero.echoRank + 1}: {nextEchoReward}.
              </p>
            )}
          </div>
        ) : nextEchoReward === null ? null : (
          <p data-testid="echo-next-reward">Beating the Fractured Warden unlocks Echo rank 1: {nextEchoReward}.</p>
        )}
        {crowned.map((bossId) => {
          const { rank } = echoRanksOf(hero, bossId)
          const reward = (hero.firstClearIds ?? []).includes(echoRewardId(rank + 1, bossId)) ? null : echoRewardText(rank + 1)
          if (rank === 0) {
            return (
              <div key={bossId}>
                {reward === null ? null : (
                  <p data-testid={`echo-next-reward-${bossId}`}>
                    Beating the {bossName(bossId)} unlocks Echo rank 1: {reward}.
                  </p>
                )}
                <TwistNotes bossId={bossId} rank={0} label={`${bossName(bossId)} at higher ranks`} />
              </div>
            )
          }
          return (
            <div key={bossId} className="controls">
              <label>
                {bossName(bossId)} Echo rank{' '}
                <input
                  aria-label={`${bossName(bossId)} Echo rank`}
                  value={draft.bossRanks?.[bossId] ?? String(echoRanksOf(hero, bossId).fight)}
                  inputMode="numeric"
                  size={3}
                  onChange={(event) => {
                    const typed = event.target.value
                    const snapped = snapEchoRank(typed, rank)
                    if (snapped !== typed) debugLog('[ui]', 'echo rank snapped', { bossId, typed, snapped, max: rank })
                    patch({ bossRanks: { ...draft.bossRanks, [bossId]: snapped } })
                  }}
                />
              </label>{' '}
              <Help label={`About ${bossName(bossId)} Echo ranks`}>
                Choose 0 to {rank}. Each rank multiplies the {bossName(bossId)}'s HP, Power, Armor, and Resistance by {echoGrowthOf(bossId)}. A victory unlocks
                the next rank. Legacy is paid for ranks up to {CROWNED_LEGACY_RANK_CAP}.
              </Help>
              <TwistNotes bossId={bossId} rank={Number(draft.bossRanks?.[bossId] ?? echoRanksOf(hero, bossId).fight) || 0} />
              {reward === null ? null : (
                <p data-testid={`echo-next-reward-${bossId}`}>
                  Beating the {bossName(bossId)} at rank {rank} unlocks rank {rank + 1}: {reward}.
                </p>
              )}
            </div>
          )
        })}
      </fieldset>
      <fieldset className={groupClass('supply-pack', 'pack')}>
        {legend('pack', 'Pack for the road', `${packedTotal}/${slotCount} packed`)}
        <p>
          Backpack: <strong data-testid="pack-used">{packedTotal}</strong> of {slotCount} slots{hero.pack === undefined ? '' : ` (${PACKS[hero.pack].name})`}.
        </p>
        <ul className="rows">
          {SUPPLIES.filter((supply) => (hero.purse.supplies[supply.id] ?? 0) > 0 || supplyLock(status.save, supply.id) === null).map((supply) => {
            const owned = hero.purse.supplies[supply.id] ?? 0
            const count = counts[supply.id] ?? 0
            const refusal = packRefusal(draft.supplies, supply.id, owned, slotCount)
            return (
              <Row
                key={supply.id}
                actions={
                  <span className="stepper">
                    <button
                      type="button"
                      aria-label={`Pack one fewer ${supply.name}`}
                      disabled={count === 0}
                      onClick={() => patch({ supplies: stepPacked(draft.supplies, supply.id, -1, owned, slotCount) })}
                    >
                      −
                    </button>
                    <output aria-label={`${supply.name} packed`} data-testid={`pack-${supply.id}`}>
                      {count}
                    </output>
                    <button
                      type="button"
                      aria-label={`Pack one more ${supply.name}`}
                      disabled={refusal !== null}
                      title={refusal ?? undefined}
                      onClick={() => patch({ supplies: stepPacked(draft.supplies, supply.id, 1, owned, slotCount) })}
                    >
                      +
                    </button>
                  </span>
                }
              >
                <strong>{supply.name}</strong> — {supply.effect}
                {refusal === STACK_LIMIT_REASON ? (
                  <small className="row-note" data-testid={`pack-limit-${supply.id}`}>
                    {refusal}
                  </small>
                ) : null}
                <small className="row-note">{owned === 0 ? (supply.price === null ? 'None in your stash. Brew some at the Potion Shop.' : 'None in your stash. Buy some at the Potion Shop.') : `${owned} in your stash.`}</small>
              </Row>
            )
          })}
        </ul>
        {packedTotal > 0 ? (
          <button type="button" onClick={() => patch({ supplies: stepPacked([], '', 1, 0, slotCount) })}>
            Empty the backpack
          </button>
        ) : null}
      </fieldset>
      <fieldset className={groupClass('away-box', 'auto')} data-testid="auto-run-box">
        {legend(
          'auto',
          <>
            Auto run <PrepWho of="Live · AFK" />
          </>,
          draft.autoRun !== true ? 'Off' : draft.autoRunMode === 'endless' ? 'On · keep going' : 'On · repeat',
        )}
        {getAutoNotice() === null ? null : (
          <p className="muted" role="status" data-testid="auto-run-notice">
            {getAutoNotice()}
          </p>
        )}
        <div className="controls">
          <label>
            <input type="checkbox" aria-label="Auto run" checked={draft.autoRun === true} onChange={(event) => patch({ autoRun: event.target.checked })} />
            Play the run for me, then rerun the route
          </label>
          <label>
            Stop after total fights{' '}
            <input
              aria-label="Auto run fight limit"
              value={draft.autoRunMaxFights ?? ''}
              inputMode="numeric"
              size={5}
              placeholder="No limit"
              onChange={(event) => patch({ autoRunMaxFights: event.target.value })}
            />
          </label>
          <label>
            When the route ends{' '}
            <select
              aria-label="Auto run mode"
              data-testid="auto-run-mode"
              className="auto-mode-select"
             
              disabled={draft.autoRun !== true}
              title={draft.autoRun === true ? undefined : 'Turn on Auto run to choose what happens when the route ends.'}
              value={draft.autoRunMode ?? 'repeat'}
              onChange={(event) => {
                const mode = event.target.value
                patch({ autoRunMode: mode === 'endless' || mode === 'echo' ? mode : 'repeat' })
              }}
            >
              <option value="repeat">Repeat the route</option>
              <option value="endless">Keep going until I retreat or fall</option>
              <option value="echo">Climb Echo ranks</option>
            </select>
          </label>
          <Help label="About Auto run">
            Uses the orders below. Off: you press Push on, and a run that is out waits there when you leave. On: the hero pushes on, walks home, and reruns the
            route, while you watch and when you leave. {AUTO_RUN_MIN}–{AUTO_RUN_MAX} total fights, empty for none; then it walks home and switches off.
            Keep going ignores the walk-home orders below (fight limit, HP floor, full bag): the hero fights on past the route's last stop until a retreat
            brings it home safely, it is defeated, or the total fight limit is reached. After a retreat the route reruns. Climb Echo ranks follows those same
            walk-home orders. It runs Fracture Gate through the Bastion, or a late boss's route if you pick it on the map. A boss win raises that boss by one rank, in that same run and on the next run. A loss to the boss stops Auto run.
          </Help>
        </div>
        <div className="controls">
          <label>
            <input
              type="checkbox"
              aria-label="Auto run contracts"
              data-testid="auto-contracts"
              disabled={draft.autoRun !== true}
              title={draft.autoRun === true ? undefined : 'Turn on Auto run to hand in and take contracts at home.'}
              checked={draft.autoContracts === true}
              onChange={(event) => patch({ autoContracts: event.target.checked })}
            />
            Hand in and take contracts at home
          </label>
          <Help label="About Auto run contracts">
            When Auto run gets home: hand in finished contracts and take board contracts that fit the route. Needs Auto run on. Up to the active limit; offers
            that do not fit the route are left on the board.
          </Help>
        </div>
        {draft.autoRun === true ? null : <p className="muted">Turn on Auto run to hand in and take contracts at home.</p>}
        <div className="controls">
          <label>
            <input
              type="checkbox"
              aria-label="Auto run repair"
              data-testid="auto-repair"
              disabled={draft.autoRun !== true}
              title={draft.autoRun === true ? undefined : 'Turn on Auto run to repair at home.'}
              checked={draft.autoRepair === true}
              onChange={(event) => patch({ autoRepair: event.target.checked })}
            />
            Repair at home
          </label>
          <Help label="About Auto run repair">Repairs worn gear at the normal price when the hero is home between runs.</Help>
        </div>
        <p className="muted" data-testid="auto-repair-cost">
          {repairNeed === 0 ? 'Worn gear needs no repair now.' : `Repairing worn gear now costs ${repairNeed.toLocaleString('en-US')} g; you have ${repairGold.toLocaleString('en-US')} g.`}
        </p>
        {draft.autoRun === true ? null : <p className="muted">Turn on Auto run to repair at home.</p>}
        <p className="muted auto-mode-note" data-testid="auto-run-mode-note">
          {draft.autoRun !== true
            ? 'Turn on Auto run to choose what happens when the route ends.'
            : draft.autoRunMode === 'endless'
              ? 'Keep going: ignores the walk-home orders below. Loot that does not fit the bag is lost.'
              : draft.autoRunMode === 'echo'
                ? "Climb Echo ranks: the next run is Fracture Gate through the Bastion, or a late boss's route if picked, and its boss is fought at your highest unlocked rank. A win raises that boss by one rank from the next run, so one run climbs at most one rank. If the boss defeats you, Auto run stops."
                : 'Repeat: the orders below walk the hero home, then the route reruns.'}
        </p>
        {draft.autoRun === true && draft.autoRunMode === 'endless' && draft.retreatPercent.trim() === '' ? (
          <p role="alert" data-testid="auto-run-endless-warning">
            Warning: no retreat level is set, so an endless run can only end by defeat or the total fight limit. Set a retreat level above.
          </p>
        ) : null}
      </fieldset>
      <fieldset className={groupClass('away-box', 'orders')} data-testid="standing-orders-box">
        {legend(
          'orders',
          <>
            Orders <PrepWho of="Auto · AFK" />
          </>,
          `Push on at ${draft.pushOnPercent}%`,
        )}
        <div className="controls">
          <label>
            Push on while HP is at least (%){' '}
            <input
              aria-label="Push on percent"
              value={draft.pushOnPercent}
              inputMode="numeric"
              size={4}
              onChange={(event) => patch({ pushOnPercent: event.target.value })}
            />
          </label>
        </div>
        <div className="controls">
          <label>
            Stop after fights{' '}
            <input
              aria-label="Stop after fights"
              value={draft.stopAfterFights ?? ''}
              inputMode="numeric"
              size={4}
              placeholder="No limit"
              onChange={(event) => patch({ stopAfterFights: event.target.value })}
            />
          </label>
          <PrepWho of="also Live" />
          <Help label="About the fight limit">
            {STOP_AFTER_MIN}–{STOP_AFTER_MAX}, empty for none. Walks home after this many fights in one run, including while you watch. A new run counts again.
          </Help>
        </div>
        <div className="controls">
          <label>
            When the bag is nearly full{' '}
            <select aria-label="Bag full order" value={draft.bagFullOrder} onChange={(event) => patch({ bagFullOrder: event.target.value === 'ask' ? 'ask' : event.target.value === 'keep' ? 'keep' : 'home' })}>
              <option value="home">Walk home</option>
              <option value="ask">Hold and wait for me</option>
              <option value="keep">Keep going (loot that does not fit is lost)</option>
            </select>
          </label>
          <Help label="About a full bag">
            Full means fewer than 4 room left. Hold also waits while you are away, but Auto run never waits: it walks home, banks the loot and reruns the route. Keep going still earns gold and XP; loot that does not fit is lost.
          </Help>
        </div>
      </fieldset>
      <fieldset className={groupClass('away-box', 'afk')} data-testid="away-box">
        {legend(
          'afk',
          <>
            AFK <PrepWho of="When you leave" />
          </>,
          draft.awayRouteId === '' ? 'Nothing starts' : (routes[draft.awayRouteId]?.name ?? 'A route'),
        )}
        <div className="controls">
          <button
            type="button"
            data-testid="afk-toggle"
            aria-pressed={draft.awayRouteId !== ''}
            disabled={draft.awayRouteId === '' && defaultAwayRoute(hero) === null}
            title={draft.awayRouteId === '' && defaultAwayRoute(hero) === null ? 'Clear a route before AFK can start it.' : undefined}
            onClick={() => patch({ awayRouteId: draft.awayRouteId === '' ? (defaultAwayRoute(hero) ?? '') : '' })}
          >
            AFK: {draft.awayRouteId === '' ? 'Off' : 'On'}
          </button>
          <Help label="About AFK">
            Off: nothing starts when you leave with no run. On: the route below starts if you have cleared it. A run already out still follows Auto run.
          </Help>
        </div>
        <div className="controls">
          <label>
            If I have no run, start{' '}
            <select aria-label="Away route" value={draft.awayRouteId} onChange={(event) => patch({ awayRouteId: event.target.value })}>
              <option value="">Never</option>
              {visibleRegions(status.save).map((region) => {
                const group = Object.values(routes).filter((route) => routeRegion(route) === region)
                const options = group.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.name}
                    {route.nodeIds.every((id) => id === 'greyhaven' || hero.clearedNodeIds.includes(id)) ? '' : ' (not cleared yet)'}
                  </option>
                ))
                return visibleRegions(status.save).length > 1 ? (
                  <optgroup key={region.id} label={region.name}>
                    {options}
                  </optgroup>
                ) : (
                  options
                )
              })}
            </select>
          </label>
          <Help label="About starting while away">
            Only if you have no run when you leave (for at least 5 seconds). The route must be cleared. That run uses the pack, gold and orders above.
          </Help>
        </div>
        <div className="controls">
          <label>
            <input type="checkbox" checked={draft.repeatRoute} onChange={(event) => patch({ repeatRoute: event.target.checked })} />
            Repeat that AFK route
          </label>
          <label>
            Run limit{' '}
            <select aria-label="Run limit" value={draft.repeatLimit} onChange={(event) => patch({ repeatLimit: Number(event.target.value) })}>
              {REPEAT_LIMITS.map((limit) => (
                <option key={limit} value={limit}>
                  {limit === 0 ? 'No limit' : `${limit} ${limit === 1 ? 'run' : 'runs'}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p data-testid="away-plan">
          {draft.autoRun === true ? 'Leave now: the run keeps going.' : 'Leave now: finishes the fight, then waits at Push on.'}{' '}
          {draft.awayRouteId === ''
            ? 'No run: nothing starts.'
            : `No run: starts ${routes[draft.awayRouteId]?.name ?? 'that route'}${draft.autoRun === true || !draft.repeatRoute ? '.' : ' and repeats it.'}`}{' '}
          AFK fights drop half loot and gold.
        </p>
      </fieldset>
      <button type="button" disabled={!checked.ok} onClick={save}>
        Save preparation
      </button>
      {!checked.ok ? (
        <ul role="alert" aria-label="Preparation problems">
          {checked.errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
      {problems.length > 0 ? (
        <ul role="alert">
          {problems.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
      <p className="prep-status" role="status" data-testid="prep-status">
        {!checked.ok ? <Tag kind="bad">Unsaved changes. Start is blocked until the problems above are fixed.</Tag> : saved ? 'Preparation saved. Changes save automatically.' : 'Changes save automatically.'}
      </p>
    </section>
  )
}

/**
 * The fight area of a run. It follows the live fight, and the same view then stays on the fight that
 * just ended, so the result never snaps away. Chips above it open any earlier fight of the run.
 */
function FightArea({ live, escapePending, expedition }: { live: ExpeditionState['combat']; escapePending: boolean; expedition: ExpeditionState }) {
  const fights = getFinishedFights()
  // Fights played while the page was closed have no kept log. Their chips say so instead of vanishing.
  const unplayed = expedition.history.filter((entry) => !fights.some((fight) => fight.fight === entry.index + 1))
  const retreatedFights = new Set(expedition.history.filter((entry) => entry.outcome === 'retreat').map((entry) => entry.index + 1))
  const [chosen, setChosen] = useState<number | 'follow'>('follow')
  const latest = fights[fights.length - 1]
  const picked = chosen === 'follow' ? undefined : fights.find((entry) => entry.fight === chosen)
  const showLive = live !== null && picked === undefined
  if (live === null && fights.length === 0 && unplayed.length === 0) return null
  const shown = picked ?? (showLive ? undefined : latest)
  return (
    <section aria-label="Fights">
      <div className="fight-tabs" role="group" aria-label="Fights of this run">
        {unplayed.map((entry) => (
          <button
            key={`away-${entry.index}`}
            type="button"
            className={entry.outcome === 'victory' ? 'btn-good' : 'btn-danger'}
            disabled
            title="This fight was played on an AFK run, so there is no log to replay."
          >
            Fight {entry.index + 1} · AFK run{entry.outcome === 'retreat' ? ' · ↩ Escaped' : ''}
          </button>
        ))}
        {fights.map((entry) => (
          <button
            key={entry.fight}
            type="button"
            className={entry.combat.outcome === 'victory' ? 'btn-good' : 'btn-danger'}
            aria-pressed={shown !== undefined && shown.fight === entry.fight}
            onClick={() => setChosen(entry.fight)}
          >
            Fight {entry.fight}
            {retreatedFights.has(entry.fight) ? ' · ↩ Escaped' : ''}
          </button>
        ))}
        {live !== null ? (
          <button type="button" className="btn-primary" aria-pressed={showLive} onClick={() => setChosen('follow')}>
            Live
          </button>
        ) : null}
      </div>
      {showLive && live !== null ? (
        <FightView
          combat={live}
          title={`Fight ${expedition.encounterIndex + 1}`}
          onEscapeNow={escapeNowFromUi}
          escapePending={escapePending}
        />
      ) : null}
      {shown !== undefined ? <FightView combat={shown.combat} title={`Fight ${shown.fight}: ${encounterLabel(shown.encounterId)}`} /> : null}
    </section>
  )
}

function encounterLabel(id: string): string {
  return id.replace(/-/g, ' ')
}

const SLOT_LABELS: { [slot: string]: string } = {
  mainHand: 'Main Hand',
  offHand: 'Off Hand',
  head: 'Head',
  chest: 'Chest',
  hands: 'Hands',
  feet: 'Feet',
  accessory0: 'Accessory 1',
  accessory1: 'Accessory 2',
}

function lootPills(stacks: readonly { materialId: string; quantity: number }[], empty: string) {
  if (stacks.length === 0) return <span className="muted-inline">{empty}</span>
  return (
    <>
      {stacks.map((stack) => (
        <Tag key={stack.materialId} kind="mat">
          {stack.quantity} {stack.materialId}
        </Tag>
      ))}
    </>
  )
}

function DiscoveredLine() {
  const found = getDiscoveryNotices()
  if (found.length === 0) return null
  return (
    <div className="pill-line" data-testid="discovered">
      <small className="pill-label">Discovered</small>
      <span className="pill-row">
        {found.map((name) => (
          <Tag key={name} kind="good">
            {name}
          </Tag>
        ))}
      </span>
    </div>
  )
}

/** Desktop jump to the route map once the run panel sits above it. Phone keeps the folded map in place. */
function RouteMapJump() {
  const narrow = useNarrow()
  if (narrow) return null
  return (
    <p className="route-map-jump">
      <a href="#region-map" data-testid="route-map-jump">
        Route map
      </a>
    </p>
  )
}

/** The pinned strip of a run: what is happening, Push on / Return, and Auto-escape. It stays in view while the fight scrolls. */
function RunBar({ expedition, waiting, firstFight }: { expedition: ExpeditionState; waiting: boolean; firstFight: ReactNode }) {
  const { save } = useSaveStatus()
  const limit = selectedHero(save)?.stopAfterFights ?? null
  // The fight being fought or walked to; between fights and on the way home it is the fight that just ended.
  const fightNumber = Math.min(expedition.history.length + (waiting || expedition.returning ? 0 : 1), limit ?? 0)
  const hero = selectedHero(save)
  const autoOn = hero?.autoRun === true
  const autoMax = hero?.autoRunMaxFights ?? null
  const autoFights = getAutoFights()
  const vow = vowLabel(expedition.hero.vow)
  const narrow = useNarrow()
  useEffect(() => {
    if (vow !== null) debugLog('[ui]', 'run vow', { vow: expedition.hero.vow, label: vow })
  }, [expedition.hero.vow, vow])
  return (
    <div className="run-bar" role="group" aria-label="Run controls" tabIndex={-1} data-tutor-context={firstFight !== null ? '' : undefined}>
      <div className="run-bar-status">
        {waiting ? (
          <p className="run-bar-text" data-testid="travel-status">
            <strong>The fight is over.</strong>
          </p>
        ) : (
          <p
            className="run-bar-text"
            data-testid="travel-status"
            title={
              expedition.phase === 'combat' || expedition.returning
                ? undefined
                : `Walking to the next fight: ${Math.floor(expedition.travelMs / 1000)} of ${Math.floor(expedition.travelGapMs / 1000)} s (${travelSpeedup()}× faster).`
            }
          >
            {expedition.phase === 'combat'
              ? `Fight ${expedition.encounterIndex + 1} is under way.`
              : expedition.returning
                ? 'Walking back to Greyhaven.'
                : `Next fight: ${Math.floor(expedition.travelMs / 1000)} / ${Math.floor(expedition.travelGapMs / 1000)} s · ${travelSpeedup()}×`}
          </p>
        )}
      </div>
      <div className="run-bar-meta">
        {limit === null ? null : (
          <p className="run-bar-limit" data-testid="fight-limit">
            Fight {fightNumber} / {limit}
          </p>
        )}
        {vow !== null ? (
          <p className="run-bar-limit" data-testid="run-vow">
            Vow: {vow}
          </p>
        ) : null}
        {autoOn ? (
          <p className="run-bar-limit" data-testid="auto-run-status">
            {autoMax === null ? 'Auto run on' : `Auto run: fight ${Math.min(autoFights, autoMax)} / ${autoMax}`}
          </p>
        ) : null}
      </div>
      <div className="run-bar-actions">
        <HoldActions waiting={waiting} whyDisabled="Available once the fight is over." compact={narrow} />
        {expedition.outcome === 'ongoing' ? (
          <span className="run-bar-escape">
            <button
              type="button"
              data-testid="auto-run-toggle"
              aria-pressed={autoOn}
              aria-label={narrow ? 'Auto run' : undefined}
              onClick={() => setAutoRunFromUi(!autoOn)}
            >
              {narrow ? 'Auto' : 'Auto run'}: {autoOn ? 'On' : 'Off'}
            </button>
            <Help label="About Auto run">
              When on, the hero pushes on or walks home after each fight by your standing orders, and reruns this route after each safe return. Switch it off to take over; Push on and Return
              always work.
            </Help>
          </span>
        ) : null}
        {expedition.outcome === 'ongoing' && hero !== null ? (
          <AfkSwitch hero={hero} routeId={expedition.id} />
        ) : null}
        {expedition.retreatThresholds.length > 0 && expedition.outcome === 'ongoing' ? (
          <span className="run-bar-escape">
            <button
              type="button"
              aria-pressed={expedition.autoEscapeOff !== true}
              aria-label={narrow ? 'Auto-escape' : undefined}
              onClick={() => setAutoEscapeFromUi(expedition.autoEscapeOff === true)}
            >
              {narrow ? 'Escape' : 'Auto-escape'}: {expedition.autoEscapeOff === true ? 'Off' : 'On'}
            </button>
            <Help label="About auto-escape">
              When on, the hero tries to escape once HP falls to your retreat setting. Switch it off to fight on; it also stops a pending retry.
            </Help>
          </span>
        ) : null}
      </div>
      {waiting ? (
        <div className="run-bar-stakes">
          <RunHeadline expedition={expedition} />
          <p>Return to bank your haul and reset momentum, or risk the haul for another fight.</p>
          {firstFight}
        </div>
      ) : null}
    </div>
  )
}

/** One row of the numbers that matter at a glance. Everything else is under Run details. */
function RunHeadline({ expedition }: { expedition: ExpeditionState }) {
  const carried = expedition.unsecured.reduce((sum, stack) => sum + stack.quantity, 0)
  const resource = expedition.combat?.hero ?? expedition.hero
  const hpFraction = resource.maxHp > 0 ? resource.hp / resource.maxHp : 0
  return (
    <KpiRow label="Run status">
      <Kpi label="HP" value={`${Math.round(resource.hp)}/${Math.round(resource.maxHp)}`} tone={hpFraction < 0.4 ? 'bad' : hpFraction < 0.7 ? 'warn' : 'good'} />
      <Kpi label="Fights won" value={expedition.history.filter((entry) => entry.outcome === 'victory').length} />
      <Kpi label="Loot bag" value={`${carried}/${lootCapacityOf(expedition)}`} testId="loot-bag" note={bagIsFull(expedition) ? (carried >= lootCapacityOf(expedition) ? 'Full' : 'Nearly full') : undefined} tone={bagIsFull(expedition) ? 'warn' : undefined} />
      <Kpi label="Carried gold" value={`${expedition.carriedGold} g`} tone="gold" testId="gold-carried" />
    </KpiRow>
  )
}

/** Everything that is not needed to watch the fight, folded away. */
function RunDetails({ expedition }: { expedition: ExpeditionState }) {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const runGold = expedition.carriedGold - (expedition.startGold ?? 0)
  // A leg whose fights drop no materials (before the route's last zone) still drops gold.
  const legFight = expedition.current ?? expedition.opening[expedition.encounterIndex] ?? null
  const legEnemies = legFight === null ? [] : legFight.enemies
  const goldOnly = legEnemies.length > 0 && legEnemies.every((enemy) => enemy.materialId === undefined) && legEnemies.some((enemy) => (enemy.gold ?? 0) > 0)
  const pouch = safePouch(expedition.unsecured)
  const resource = expedition.hero
  // During a fight the carried supplies change at once; the run's own slots catch up when the fight ends.
  const fight = expedition.combat
  const held = fight !== null ? fight.hero.supplies.map(supplyName) : expedition.supplySlots.flatMap((slot) => (slot === null ? [] : [supplyName(slot.id)]))
  const usedNow = fight === null ? [] : fight.log.flatMap((event) => (event.type === 'supplyUse' && event.actorId === fight.hero.id ? [event.supplyId] : []))
  const usedIds = [...expedition.consumedSupplyIds, ...usedNow]
  return (
    <Collapsible summary="Run details" persistKey="rpg.runDetailsOpen" testId="run-details">
      <KpiRow label="Run numbers">
        <Kpi label="Banked gold" value={`${expedition.depositedGold} g`} testId="gold-banked" />
        <Kpi
          label="Run gold"
          value={`${runGold >= 0 ? '+' : '−'}${Math.abs(runGold)} g`}
          tone={runGold > 0 ? 'good' : undefined}
          testId="gold-run"
          note={goldOnly ? 'Gold only on this leg' : undefined}
        />
        <Kpi label="Momentum" value={`${expedition.momentum}/${MOMENTUM_CAP}`} testId="momentum" />
        {resource.classResourceId.length > 0 ? (
          <Kpi label={resource.classResourceId} value={`${Math.round(resource.classResource)}/${resource.classResourceMax}`} />
        ) : null}
        <Kpi label="Regen" value={`+${Math.round(hpRegenRate(expedition) * 100) / 100}/s`} note="HP between fights" />
      </KpiRow>
      <p className="muted" data-testid="standing-orders">
        <strong>Standing orders:</strong> push on at {hero?.pushOnHpPercent ?? '?'}% HP or more, {typeof hero?.stopAfterFights === 'number' ? `stop after ${hero.stopAfterFights} ${hero.stopAfterFights === 1 ? 'fight' : 'fights'}` : 'no fight limit'}, repeat {hero?.repeatRoute === true ? 'on' : 'off'}.{' '}
        {hero?.autoRun === true ? 'Applies live and while you are away, because Auto run is on.' : 'Used by a run that starts when you leave (Auto run is off); the fight limit applies live and while you are away too.'}
        <Help label="About standing orders">
          Push on and repeat apply live and while you are away when Auto run is on, and to a run that starts when you leave; the fight limit applies while you watch too. Carried gold is with you and pays the rescue fee; banked gold is safe in town and the purse reads 0 meanwhile.
        </Help>
      </p>
      <div className="pill-lines">
        <div className="pill-line" data-testid="unsecured" title="Lost if you are defeated, except the safe pouch">
          <small className="pill-label">Carrying</small>
          <span className="pill-row">{lootPills(expedition.unsecured, 'nothing yet')}</span>
        </div>
        <div className="pill-line" data-testid="safe-pouch" title="The most valuable 5 you carry. Kept if you are defeated.">
          <small className="pill-label">Safe pouch</small>
          <span className="pill-row">
            {pouch.length === 0 ? (
              <span className="muted-inline">nothing yet</span>
            ) : (
              pouch.map((stack) => (
                <Tag key={stack.materialId} kind="good">
                  Safe {stack.quantity} {stack.materialId}
                </Tag>
              ))
            )}
          </span>
        </div>
        <div className="pill-line">
          <small className="pill-label">Secured</small>
          <span className="pill-row">{lootPills(expedition.secured, 'nothing yet')}</span>
        </div>
        <div className="pill-line" data-testid="supplies">
          <small className="pill-label">Supplies</small>
          <span className="pill-row">
            {held.length === 0 ? <span className="muted-inline">none left</span> : null}
            {countNames(held).map(([name, count]) => (
              <Tag key={name} kind="plain">
                {name}
                {count > 1 ? ` ×${count}` : ''}
              </Tag>
            ))}
            {countNames(usedIds.map(supplyName)).map(([name, count]) => (
              <Tag key={`used-${name}`} kind="bad" title="Used up">
                {name}
                {count > 1 ? ` ×${count}` : ''} used
              </Tag>
            ))}
          </span>
        </div>
        <DiscoveredLine />
      </div>
    </Collapsible>
  )
}

function Ended({ expedition, firstFight }: { expedition: ExpeditionState; firstFight: ReactNode }) {
  const { save } = useSaveStatus()
  const stats = outcomeStats(expedition, selectedHero(save))
  const firstClears = firstClearPreview(save)
  const uniques = uniquePreview(save)
  const [error, setError] = useState<string | null>(null)
  const defeated = expedition.outcome === 'defeat'
  const lootTotal = stats.secured.reduce((sum, stack) => sum + stack.quantity, 0)
  const notes: string[] = []
  for (const win of stats.echoWins) notes.push(bossFellText(win))
  if (stats.retreatedIn !== null) notes.push(`You retreated in fight ${stats.retreatedIn}. That fight gave no loot or momentum.`)
  if (defeated) notes.push(stats.defeatedIn === null ? 'You were defeated.' : `You were defeated in fight ${stats.defeatedIn}. Loot outside the safe pouch was destroyed.`)
  if (stats.gearWear > 0) notes.push(`Gear wear: -${stats.gearWear} durability on each worn piece.`)
  if (stats.bossWon) notes.push('You defeated a boss this life. You can now reincarnate.')
  if (stats.bossLoss) notes.push('A boss defeated you this life. You can now reincarnate.')
  return (
    <section aria-label="Expedition outcome">
      <h3 data-testid="expedition-ended">{stats.title}</h3>
      <KpiRow label="Outcome">
        <Kpi label="Fights won" value={stats.fightsWon} />
        <Kpi label="XP earned" value={stats.xp} tone={stats.xp > 0 ? 'good' : undefined} note={stats.recall > 0 ? `Recall +${stats.recall}` : undefined} />
        {defeated ? (
          <>
            <Kpi label="Rescue fee" tutor="rescue-fee" value={`${stats.rescueFee} g`} tone="bad" note={`${stats.carriedGold} g left · debt ${stats.debt}`} />
            <Kpi label="Recovery" value={`${stats.recoveryMinutes} min`} tone="warn" />
          </>
        ) : (
          <>
            <Kpi label="Gold home" value={`${stats.carriedGold} g`} tone="good" />
            <Kpi label="Loot secured" value={lootTotal} />
          </>
        )}
      </KpiRow>
      <div className="pill-lines">
        <div className="pill-line" data-tutor={defeated ? 'kept-loot' : undefined}>
          <small className="pill-label">{defeated ? 'Kept' : 'Secured'}</small>
          <span className="pill-row">
            {lootPills(stats.secured, 'nothing')}
            {stats.pouchSaved.map((stack) => (
              <Tag key={`pouch-${stack.materialId}`} kind="good" title="Saved by the safe pouch">
                Safe pouch {stack.quantity} {stack.materialId}
              </Tag>
            ))}
            {stats.overflow > 0 ? (
              <Tag kind="bad" title="Did not fit in the bag">
                {stats.overflow} lost
              </Tag>
            ) : null}
          </span>
        </div>
        <DiscoveredLine />
        {firstClears.length > 0 ? (
          <div className="pill-line" data-testid="first-clear">
            <small className="pill-label">First clear</small>
            <span className="pill-row">
              {firstClears.map((reward) => (
                <Tag key={reward.nodeId} kind="good">
                  {reward.name} +{firstClearRewardText(reward)}
                </Tag>
              ))}
            </span>
          </div>
        ) : null}
        {uniques.length > 0 ? (
          <div className="pill-line" data-testid="unique-earned">
            <small className="pill-label">Unique earned</small>
            <span className="pill-row">
              {uniques.map((def) => (
                <Tag key={def.id} kind="gold">
                  {def.name} (in your archive)
                </Tag>
              ))}
            </span>
          </div>
        ) : null}
      </div>
      {defeated ? (
        <>
          <h4>Gear after the fall</h4>
          <DurabilityGrid
            label="Gear wear"
            pieces={stats.gear.map((piece) => ({
              label: SLOT_LABELS[piece.slot] ?? piece.slot,
              durability: piece.durability,
              max: piece.maxDurability,
              disabled: piece.disabled,
            }))}
          />
        </>
      ) : null}
      {notes.map((note) => (
        <p key={note} className="muted">
          {note}
        </p>
      ))}
      {firstFight}
      <div className="button-row">
        <button type="button" className="btn-primary" data-tutor="settle" onClick={settleExpeditionFromUi}>
          Return to town
        </button>
        <button type="button" onClick={() => setError(settleAndRepeatFromUi())}>
          Return and run this route again
        </button>
      </div>
      {error !== null ? <p role="alert">{error}</p> : null}
    </section>
  )
}

function FirstFightExplainer({ used, hero, onInspect }: { used: FirstFightRule; hero: SavedHero; onInspect?: (used: FirstFightRule) => void }) {
  const canInspect = onInspect !== undefined && findFirstFightRule(hero, used) !== null
  return (
    <div className="first-fight-rule" data-testid="first-fight-rule">
      <p><strong>Automation chose {used.skillName}.</strong> {used.reason}</p>
      {canInspect ? (
        <button type="button" onClick={() => onInspect(used)}>See this rule</button>
      ) : null}
    </div>
  )
}

export function ExpeditionPanel({ onInspectRule }: { onInspectRule?: (used: FirstFightRule) => void }) {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const expedition = save.expedition
  const waiting = expeditionWaiting()
  useEffect(() => {
    if (waiting) debugLog('[ui]', 'showing stakes for the run decision')
  }, [waiting])

  if (expedition !== null) {
    const record = expedition.history.length === 1 ? expedition.history[0] : undefined
    const finished = hero !== null && record !== undefined && (waiting || expedition.outcome === 'defeat') && tutorialStep(save) !== 'done'
      ? getFinishedFights().find((fight) =>
        fight.firstTutorialFight && fight.encounterId === record.encounterId && fight.combat.seed === record.seed && fight.combat.hero.id === hero.id)
      : undefined
    const used = finished === undefined ? null : explainFirstFightRule(finished.combat)
    const firstFight = used === null || hero === null ? null : <FirstFightExplainer used={used} hero={hero} onInspect={onInspectRule} />
    return (
      expedition.outcome === 'ongoing' ? (
        <section aria-label="Expedition" className="run-area">
          <RouteMapJump />
          <RunBar expedition={expedition} waiting={waiting} firstFight={firstFight} />
          <ContractTrack />
          <FightArea live={expedition.combat} escapePending={expedition.escapeNow === true} expedition={expedition} />
          {waiting ? null : <RunHeadline expedition={expedition} />}
          <RunDetails expedition={expedition} />
        </section>
      ) : (
        <>
          <RouteMapJump />
          <Ended expedition={expedition} firstFight={firstFight} />
          <ContractTrack />
          <FightArea live={expedition.combat} escapePending={expedition.escapeNow === true} expedition={expedition} />
        </>
      )
    )
  }
  if (hero === null) return null
  return <PreparationForm key={hero.id} hero={hero} />
}
