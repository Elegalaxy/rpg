import { Help } from '../Help.tsx'
import { GuideLink } from '../guide/GuideLink.tsx'
import { skillFacts } from '../skillInfo.ts'
import { useState } from 'react'

import { skills } from '../../content/skills.ts'
import { classWebIntro, clusterIntro, racialIntro } from '../../content/webs/intro.ts'
import { nodeText } from '../../content/webs/nodeText.ts'
import { SOLO_KEYSTONE_REASON, confirmationText, keystoneRules, nodeViews, selectedHero, type NodeView } from '../../persist/character.ts'
import { Kpi, KpiRow, Tag } from '../Kit.tsx'
import { takeNodeFromUi, useSaveStatus } from '../store.ts'

import './character.css'

const COLUMN_X = 70
const COLUMN_GAP = 150
const ROW_Y = 44
const ROW_GAP = 56
const WIDTH = 4 * COLUMN_GAP + 40
const HEIGHT = 5 * ROW_GAP + 40

type Placed = { view: NodeView; x: number; y: number }

function place(views: NodeView[]): Placed[] {
  const clusters: string[] = []
  for (const view of views) {
    if (view.kind === 'class' && !clusters.includes(view.node.cluster)) clusters.push(view.node.cluster)
  }
  return views.map((view) => {
    const column = view.kind === 'racial' ? clusters.length : clusters.indexOf(view.node.cluster)
    return { view, x: COLUMN_X + column * COLUMN_GAP, y: ROW_Y + (view.node.index - 1) * ROW_GAP }
  })
}

function nodeDescription(id: string): string {
  const text = nodeText[id] ?? ''
  return text.length === 0 ? '' : text.charAt(0).toUpperCase() + text.slice(1)
}

function stateOf(view: NodeView): 'allocated' | 'available' | 'blocked' | 'locked' {
  if (view.allocated) return 'allocated'
  if (view.preview.canTake) return 'available'
  if (view.preview.reasons.some((reason) => reason.includes('keystone'))) return 'blocked'
  return 'locked'
}

export function SkillWeb() {
  const { save } = useSaveStatus()
  const hero = selectedHero(save)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (hero === null) {
    return (
      <section aria-label="Skill web">
        <h2>Skill web</h2>
        <p>Select a hero to see their skill web.</p>
      </section>
    )
  }

  const views = nodeViews(hero)
  const placed = place(views)
  const chosen = views.find((view) => view.node.id === chosenId) ?? null
  const points = hero.progress.unspentSkillPoints + hero.progress.legacySkillPoints
  const rules = keystoneRules(hero)
  const keystonesTaken = views.filter((view) => view.node.keystone && view.allocated).length
  const soloRuleBites = chosen !== null && rules.limit > 1 && chosen.node.keystone && views.some((view) => view.node.keystone && rules.soloIds.includes(view.node.id))

  function choose(id: string): void {
    setChosenId(id)
    setConfirming(false)
    setError(null)
    setNotice(null)
  }

  function take(): void {
    if (chosen === null) return
    const result = takeNodeFromUi(chosen.node.id)
    setError(result.error)
    setNotice(result.notice)
    if (result.error === null) setConfirming(false)
  }

  return (
    <section aria-label="Skill web">
      <h2>Skill web — {hero.name}</h2>
      <KpiRow label="Skill points">
        <Kpi
          compact
          tone={points > 0 ? 'good' : undefined}
          label="Skill points"
          value={<span data-testid="skill-points">{points}</span>}
          note={<Help label="About the colours">Class clusters are blue; the racial branch is teal.</Help>}
        />
        <Kpi compact label="Keystones" value={<span data-testid="keystone-count">{`${keystonesTaken} / ${rules.limit}`}</span>} />
      </KpiRow>
      <p data-testid="web-intro">
        {classWebIntro[hero.classId]}
        <GuideLink id={`class-${hero.classId}`} label={`${hero.classId} class`} />
      </p>
      <ul aria-label="Clusters" data-testid="cluster-intros">
        {Object.entries(clusterIntro[hero.classId]).map(([name, text]) => (
          <li key={name}>
            <strong>{name}.</strong> {text}
          </li>
        ))}
        <li>
          <strong>{hero.progress.race.charAt(0).toUpperCase() + hero.progress.race.slice(1)} branch (teal).</strong> {racialIntro[hero.progress.race]}
        </li>
      </ul>
      <div className="split">
      <svg className="skill-web" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label="Skill web nodes">
        {placed.map(({ view, x, y }) => {
          if (view.node.requires === null) return null
          const from = placed.find((entry) => entry.view.node.id === view.node.requires)
          if (from === undefined) return null
          return (
            <line
              key={`line-${view.node.id}`}
              className={`web-line web-line--${view.kind}`}
              x1={from.x}
              y1={from.y}
              x2={x}
              y2={y}
            />
          )
        })}
        {placed.map(({ view, x, y }) => {
          const state = stateOf(view)
          const picked = view.node.id === chosenId
          return (
            <g
              key={view.node.id}
              className={`web-node web-node--${view.kind} web-node--${state}${picked ? ' web-node--picked' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`${view.node.name}, ${state}`}
              aria-pressed={picked}
              onClick={() => choose(view.node.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  choose(view.node.id)
                }
              }}
            >
              {view.node.keystone ? (
                <rect x={x - 16} y={y - 16} width={32} height={32} transform={`rotate(45 ${x} ${y})`} />
              ) : (
                <circle cx={x} cy={y} r={15} />
              )}
              <title>{`${view.node.name}: ${nodeDescription(view.node.id)}`}</title>
              <text x={x} y={y + 30} textAnchor="middle">
                {view.node.name}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="node-preview sticky-panel" aria-label="Node preview">
        {chosen === null ? (
          <p>Select a node to preview it.</p>
        ) : (
          <>
            <h3>
              {chosen.node.name} {chosen.node.keystone ? '(keystone)' : chosen.kind === 'racial' ? '(racial)' : ''}
            </h3>
            <p data-testid="node-description" style={{ whiteSpace: 'pre-line' }}>
              {nodeDescription(chosen.node.id)}
            </p>
            {chosen.node.unlocksSkillId !== null && skillFacts(chosen.node.unlocksSkillId) !== null ? (
              <p className="skill-facts" data-testid="node-skill-facts">
                {skillFacts(chosen.node.unlocksSkillId, [...hero.progress.allocatedNodeIds, chosen.node.id])?.stats.join(' · ')}
                <br />
                {skillFacts(chosen.node.unlocksSkillId, [...hero.progress.allocatedNodeIds, chosen.node.id])?.effects.join('. ')}
              </p>
            ) : null}
            <dl className="node-facts">
              <dt>Cluster</dt>
              <dd>{chosen.node.cluster}</dd>
              <dt>Cost</dt>
              <dd>
                <Tag kind="plain">1 skill point</Tag>
              </dd>
              <dt>Requires</dt>
              <dd>
                {chosen.node.requires === null
                  ? 'nothing (starts this line)'
                  : (views.find((view) => view.node.id === chosen.node.requires)?.node.name ?? chosen.node.requires)}
              </dd>
              {chosen.node.unlocksSkillId !== null ? (
                <>
                  <dt>{chosen.preview.unlocksSkillId === null ? 'Skill (already known)' : 'Unlocks skill'}</dt>
                  <dd>{skills[chosen.node.unlocksSkillId]?.name ?? chosen.node.unlocksSkillId}</dd>
                </>
              ) : null}
              {chosen.node.keystone ? (
                <>
                  <dt>Closes</dt>
                  <dd>
                    {chosen.preview.blockedKeystoneIds.length === 0 ? (
                      'nothing'
                    ) : (
                      <Tag kind="bad">
                        {chosen.preview.blockedKeystoneIds.map((id) => views.find((view) => view.node.id === id)?.node.name ?? id).join(', ')}
                      </Tag>
                    )}
                  </dd>
                </>
              ) : null}
            </dl>
            {soloRuleBites ? <p data-testid="keystone-solo-note">{SOLO_KEYSTONE_REASON}</p> : null}
            {chosen.allocated ? (
              <p>Already taken.</p>
            ) : chosen.preview.canTake ? (
              confirming ? (
                <div role="dialog" aria-label="Confirm node">
                  <p>{confirmationText(chosen, hero)}</p>
                  <button type="button" onClick={take}>
                    Confirm
                  </button>{' '}
                  <button type="button" onClick={() => setConfirming(false)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirming(true)}>
                  Take node…
                </button>
              )
            ) : (
              <p data-testid="node-blocked">Cannot take yet: {chosen.preview.reasons.join('; ')}.</p>
            )}
          </>
        )}
        {error !== null ? <p role="alert">{error}</p> : null}
        {notice !== null ? <p role="status">{notice}</p> : null}
      </div>
      </div>
    </section>
  )
}
