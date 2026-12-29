import { useLayoutEffect, useRef, useState } from 'react'

import { bossName, echoBossOfRoute, echoClimbRoute, echoRanksOf, isEchoClimbRoute } from '../../persist/echoRanks.ts'
import { selectedHero } from '../../persist/character.ts'
import {
  markerPosition,
  nodeStatus,
  MASTERY_RETURNS,
  routeInfo,
  routeMastery,
  routeRegion,
  visibleRegions,
  type MarkerPosition,
  type NodeState,
} from '../../persist/world.ts'
import { firstClearReward, firstClearRewardText } from '../../content/firstClear.ts'
import { UNIQUE_ITEMS } from '../../sim/uniques.ts'
import { uniqueRewardId } from '../../persist/uniques.ts'
import { legs, nodes, regions, routes, type Route } from '../../content/world.ts'
import { useNarrow } from '../useNarrow.ts'
import { debugLog } from '../debug.ts'
import { canStartRouteNow, getLastRouteId, startExpeditionFromUi, useSaveStatus } from '../store.ts'
import { Help } from '../Help.tsx'
import { Kpi, KpiRow } from '../Kit.tsx'
import { MASTERY_HELP } from '../masteryHelp.ts'
import { ContractTrack } from './ContractTrack.tsx'
import { GoingIn } from './GoingIn.tsx'
import { TwistNotes } from './TwistNotes.tsx'
import type { GoTo } from './goingInLines.ts'
import { MAP_HEIGHT, MAP_WIDTH, layoutFor, placeOf, type RegionLayout } from './layout.ts'

import './map.css'

const WIDTH = MAP_WIDTH
const HEIGHT = MAP_HEIGHT

function point(layout: RegionLayout, position: MarkerPosition): { x: number; y: number } {
  const fallback = { x: 0, y: 0 }
  if (position.kind === 'at') return placeOf(layout, position.nodeId) ?? fallback
  const from = placeOf(layout, position.fromId) ?? fallback
  const to = placeOf(layout, position.toId) ?? fallback
  return { x: from.x + (to.x - from.x) * position.fraction, y: from.y + (to.y - from.y) * position.fraction }
}

export function MapView({ onGo }: { onGo?: (to: GoTo) => void }) {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const [routeId, setRouteId] = useState<string>(() => getLastRouteId() ?? 'splintered-road')
  const [error, setError] = useState<string | null>(null)
  const startedFromHere = useRef(false)
  // The tab the player picked. Null follows the chosen route, or the running expedition.
  const [tab, setTab] = useState<string | null>(null)
  const expedition = save.expedition
  // Echo climb keeps a picked late-boss route and otherwise takes the Bastion gate, at the highest unlocked rank.
  const echoClimb = hero?.autoRun === true && hero.autoRunMode === 'echo'
  const picked = echoClimb ? echoClimbRoute(routeId) : routeId
  const climbBoss = echoClimb ? echoBossOfRoute(picked) : null
  const info = routeInfo(picked, save)
  const start = canStartRouteNow(save, picked)
  const mastery = routeMastery(hero, picked)
  // The late boss at the end of the picked route, once the hero has seen it, and the rank they would fight it at.
  const routeBoss = echoBossOfRoute(picked)
  const bossRanks = hero === null || routeBoss === null ? null : echoRanksOf(hero, routeBoss)
  const twistBoss = routeBoss !== null && bossRanks !== null && (bossRanks.rank > 0 || !info.bossHidden) ? routeBoss : null
  const lastNodeId = routes[picked]?.nodeIds[(routes[picked]?.nodeIds.length ?? 1) - 1]
  const firstClear = lastNodeId === undefined ? null : firstClearReward(lastNodeId)
  const firstClearClaimed = hero?.firstClearIds?.includes(lastNodeId ?? '') === true
  // A unique paid by an enemy that waits at the last node of the route (an elite or the capstone boss).
  const lastNode = lastNodeId === undefined ? undefined : nodes[lastNodeId]
  const routeUnique = lastNode === undefined ? undefined : UNIQUE_ITEMS.find((def) => lastNode.encounterIds.includes(def.enemyId))
  const routeUniqueClaimed = routeUnique !== undefined && hero?.firstClearIds?.includes(uniqueRewardId(routeUnique.id)) === true
  const chosen = new Set(routes[picked]?.nodeIds ?? [])
  const position = expedition === null ? null : markerPosition(expedition)
  const shownRoute = expedition === null ? routeId : expedition.id
  const shownRegions = visibleRegions(save)
  const followed = routes[shownRoute] === undefined ? undefined : routeRegion(routes[shownRoute])
  const activeRegion = (expedition === null && tab !== null ? shownRegions.find((region) => region.id === tab) : undefined) ?? followed ?? regions[0]!
  const layout = layoutFor(activeRegion.id)
  const marker = position === null || followed?.id !== activeRegion.id ? null : point(layout, position)
  const onRoute = new Set(routes[shownRoute]?.nodeIds ?? [])
  const remembered = Object.values(nodes).filter((node) => nodeStatus(node, save, hero).remembered === true).map((node) => node.name)
  const narrow = useNarrow()
  useLayoutEffect(() => {
    if (!startedFromHere.current || expedition === null) return
    startedFromHere.current = false
    if (narrow || typeof document === 'undefined') return
    const controls = document.querySelector<HTMLElement>('[aria-label="Run controls"]')
    debugLog('[ui]', 'desktop expedition handoff', { found: controls !== null, route: expedition.id })
    controls?.focus({ preventScroll: true })
  }, [expedition, narrow])
  const [showLocked, setShowLocked] = useState(false)
  const isLocked = (route: Route) =>
    route.nodeIds.some((id) => {
      const node = nodes[id]
      return node !== undefined && node.kind !== 'town' && nodeStatus(node, save, hero).state === 'locked'
    })
  const allRoutes = Object.values(routes).filter((route) => {
    const region = routeRegion(route)
    return region === undefined || shownRegions.includes(region) || route.id === routeId
  })
  const unlockedRoutes = allRoutes.filter((route) => route.id === picked || !isLocked(route))
  const shownRoutes = showLocked ? allRoutes : unlockedRoutes
  const hiddenRoutes = allRoutes.length - unlockedRoutes.length

  const mapArt = (
    <>
      <div className="map-frame">
        <img className="map-art" src={`${import.meta.env.BASE_URL}${layout.art}`} alt="" />
        <svg className="world-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label="Map nodes">
          {legs.map((leg) => {
          if (leg.travelOnly === true) return null
          const from = placeOf(layout, leg.from)
          const to = placeOf(layout, leg.to)
          if (from === undefined || to === undefined || (from.x === to.x && from.y === to.y)) return null
          const used = onRoute.has(leg.from) && onRoute.has(leg.to)
          return (
            <line
              key={`${leg.from}-${leg.to}`}
              className={`map-leg${used ? ' map-leg--chosen' : ''}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
            />
          )
        })}
        {[...new Set(Object.values(layout.portals))].map((portal) => (
          <text key={portal.label} className="map-portal" x={portal.x + 12} y={portal.y + 4} textAnchor="start" data-testid="map-portal">
            {portal.label}
          </text>
        ))}
        {Object.values(nodes).map((node) => {
          const position = layout.positions[node.id]
          if (position === undefined) return null
          const status = nodeStatus(node, save, hero)
          const state: NodeState = status.state
          return (
            <g
              key={node.id}
              className={`map-node map-node--${state}${chosen.has(node.id) ? ' map-node--chosen' : ''}`}
              aria-label={`${node.name}, ${state}${status.reason !== null ? `. ${status.reason}` : ''}${status.remembered === true ? '. Remembered from an earlier life.' : ''}`}
              role="img"
            >
              <circle cx={position.x} cy={position.y} r={node.kind === 'town' ? 18 : 15} />
              <text x={position.x} y={position.y + (layout.labelAbove.has(node.id) ? -22 : 32)} textAnchor="middle">
                {node.name}
              </text>
            </g>
          )
        })}
        {marker !== null ? (
          <circle className="map-marker" data-testid="hero-marker" cx={marker.x} cy={marker.y} r={7}>
            <title>{hero?.name ?? 'Hero'}</title>
          </circle>
        ) : null}
      </svg>
      </div>
      {remembered.length > 0 ? (
        <p className="map-remembered" data-testid="map-remembered">
          Remembered from an earlier life: {remembered.join(', ')}.
        </p>
      ) : null}
    </>
  )

  return (
    <section aria-label="World map">
      <h2>{activeRegion.name}</h2>
      {shownRegions.length > 1 ? (
        <div className="region-tabs" role="tablist" aria-label="Map regions">
          {shownRegions.map((region) => (
            <button
              key={region.id}
              type="button"
              role="tab"
              id={`region-tab-${region.id}`}
              aria-selected={region.id === activeRegion.id}
              aria-controls="region-map"
              disabled={expedition !== null && region.id !== activeRegion.id}
              onClick={() => setTab(region.id)}
            >
              {region.name}
            </button>
          ))}
        </div>
      ) : null}
      {expedition === null ? (
        <div className="route-start">
          <h3>{info.route.name}</h3>
          <div className={narrow ? 'start-dock' : undefined} data-testid="start-area">
            <button
              type="button"
              className="btn-primary"
              disabled={!start.ok}
              aria-describedby={!start.ok ? 'start-blocked' : undefined}
              data-tutor="start-expedition"
              onClick={() => {
                const reason = startExpeditionFromUi(picked)
                debugLog('[ui]', 'map start', { route: picked, ok: reason === null, reason, narrow })
                setError(reason)
                if (reason === null) startedFromHere.current = true
              }}
            >
              Start expedition
            </button>
            {!start.ok ? <p id="start-blocked" data-testid="start-blocked">{start.reason}</p> : null}
          </div>
          {error !== null ? <p role="alert">{error}</p> : null}
        </div>
      ) : null}
      <div id="region-map" tabIndex={-1} role={shownRegions.length > 1 ? 'tabpanel' : undefined} aria-labelledby={shownRegions.length > 1 ? `region-tab-${activeRegion.id}` : undefined}>
        {narrow ? (
          <details className="map-fold">
            <summary>World map</summary>
            {mapArt}
          </details>
        ) : (
          mapArt
        )}
      </div>
      <fieldset className="choices" disabled={expedition !== null}>
        <legend>Route</legend>
        {shownRegions.map((region) => {
          const group = shownRoutes.filter((route) => routeRegion(route) === region)
          if (group.length === 0) return null
          const routeLabels = group.map((route) => (
            <label key={route.id}>
              <input type="radio" name="rpg-route" checked={picked === route.id} disabled={echoClimb && !isEchoClimbRoute(route.id)} onChange={() => { setRouteId(route.id); setTab(null) }} />
              {route.name}
            </label>
          ))
          // One region needs no heading.
          if (shownRegions.length === 1) return routeLabels
          return (
            <div key={region.id} className="route-group" role="group" aria-label={region.name}>
              <p className="route-group-title">{region.name}</p>
              {routeLabels}
            </div>
          )
        })}
        {hiddenRoutes > 0 ? (
          <button type="button" className="link-button" data-testid="show-locked-routes" aria-expanded={showLocked} onClick={() => setShowLocked(!showLocked)}>
            {showLocked ? 'Hide' : 'Show'} {hiddenRoutes} locked {hiddenRoutes === 1 ? 'route' : 'routes'}
          </button>
        ) : null}
        {hero !== null && climbBoss !== null ? (
          <p className="muted" data-testid="echo-climb-note">
            Echo climb fights the {bossName(climbBoss)} at Echo rank {echoRanksOf(hero, climbBoss).rank}. It runs Fracture Gate through the Bastion, or a late boss's route if you pick one.
          </p>
        ) : null}
      </fieldset>
      <div aria-label="Route info">
        {expedition !== null ? <h3>{info.route.name}</h3> : null}
        <KpiRow label="Route numbers">
          <Kpi label="Level band" value={info.levels === null ? '—' : `${info.levels.min}–${info.levels.max}`} />
          <Kpi label="Fights" value={info.fights} />
          <Kpi label="One way" value={`${info.travelSeconds} s`} />
          <Kpi
            label="Mastery"
            value={`${Math.min(mastery.returns, MASTERY_RETURNS)}/${MASTERY_RETURNS}`}
            note={
              <>
                {mastery.mastered ? '8× speed unlocked' : 'Safe returns'} <Help label="About mastery">{MASTERY_HELP}</Help>
              </>
            }
            tone={mastery.mastered ? 'good' : undefined}
            testId="route-mastery"
          />
          {firstClear === null ? null : (
            <Kpi
              label="First clear"
              value={firstClearRewardText(firstClear)}
              note={firstClearClaimed ? 'Claimed' : 'Not claimed yet'}
              tone={firstClearClaimed ? undefined : 'gold'}
              testId="route-first-clear"
            />
          )}
          {routeUnique === undefined ? null : (
            <Kpi
              label="Unique"
              value={routeUnique.name}
              note={routeUniqueClaimed ? 'Claimed' : 'Not claimed yet'}
              tone={routeUniqueClaimed ? undefined : 'gold'}
              testId="route-unique"
            />
          )}
        </KpiRow>
        <dl className="route-facts">
          <dt>Path</dt>
          <dd>{info.nodeNames.join(' → ')}</dd>
          <dt>Enemies</dt>
          <dd>
            <ul className="fact-list">
              {info.enemyNames.map((name) => {
                const fact = info.enemyFacts.find((entry) => entry.name === name)
                return (
                  <li key={name}>
                    {name}
                    {fact !== undefined ? <span className="enemy-fact muted-inline">{fact.line}</span> : null}
                  </li>
                )
              })}
              {info.bossHidden ? <li className="muted-inline">Boss unseen until arrival</li> : null}
            </ul>
          </dd>
          {twistBoss === null || bossRanks === null ? null : (
            <>
              <dt>Boss twists</dt>
              <dd>
                <TwistNotes bossId={twistBoss} rank={bossRanks.fight} label={`${bossName(twistBoss)} at Echo rank ${bossRanks.fight}`} />
              </dd>
            </>
          )}
          <dt>Resources</dt>
          <dd>
            <ul className="fact-list">
              {info.resources.map((resource) => (
                <li key={resource.name}>
                  {resource.name} <span className="muted-inline">· {resource.quantity} {resource.materialId}</span>
                </li>
              ))}
            </ul>
          </dd>
        </dl>
        {expedition === null ? (
          <>
            {hero !== null ? <GoingIn hero={hero} onGo={onGo} /> : null}
            {hero !== null ? <ContractTrack /> : null}
          </>
        ) : (
          <p data-testid="map-expedition-note">
            {expedition.outcome === 'ongoing'
              ? 'An expedition is under way. Follow it above.'
              : 'The expedition has ended. See the outcome above.'}
          </p>
        )}
      </div>
    </section>
  )
}
