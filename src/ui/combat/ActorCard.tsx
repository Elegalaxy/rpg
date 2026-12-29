import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { TWIST_NAMES, baseEnemyId, enemyDef, twistEffect, twistsAt } from '../../content/twists.ts'
import { skills } from '../../content/skills.ts'
import { queueManualAction, skipReason } from '../../sim/automation.ts'
import type {
  ActorStatuses,
  ActorTelegraph,
  BleedStatus,
  BurnStatus,
  ChillStatus,
  CombatActor,
  CombatState,
  ExposeStatus,
  WitherStatus,
  DamageEvent,
  LogEvent,
  MarkStatus,
  PoisonStatus,
} from '../../sim/types.ts'

import { Tag } from '../Kit.tsx'
import { debugLog } from '../debug.ts'
import { playHit } from '../sound.ts'
import { useCount } from '../useCount.ts'
import { noteHeroQueue } from '../store.ts'
import type { ImbueView } from './imbueMeter.ts'
import type { RaceMeterView } from './raceMeter.ts'
import { interruptText, isHeavy, reprisalText, telegraphSkill } from './telegraphInfo.ts'

const missingSprites = new Set<string>()
let nextFloater = 1

type Floater = { id: number; text: string; crit: boolean }

const STATUS_KEYS = ['bleed', 'poison', 'burn', 'chill', 'mark', 'expose', 'wither'] as const

type ActiveStatus = BleedStatus | PoisonStatus | BurnStatus | ChillStatus | MarkStatus | ExposeStatus | WitherStatus

type StatusBadge = {
  key: (typeof STATUS_KEYS)[number]
  name: string
  stacks: number | null
  intensity: number | null
  remainingMs: number | null
}

type ClassResource = {
  id: string
  current: number
  max: number
}

export type ActorCardProps = {
  actor: CombatActor
  spriteId: string
  timeMs: number
  log: readonly LogEvent[]
  equippedSkillIds?: readonly string[]
  classResource?: ClassResource
  /** Hero only: the racial meter (Dwarf Grit, Elf Focus). Omitted for races without one. */
  raceMeter?: RaceMeterView
  /** Hero only: the Spellblade's Imbue charges, shown as pips beside the Resonance meter. */
  imbue?: ImbueView
  manualQueue?: {
    state: CombatState
    queueError: string | null
  }
}

/** Latest use, basic attack, or telegraph start already in the log. Display only. */
function latestActSignature(log: readonly LogEvent[], actorId: string): string | null {
  for (let index = log.length - 1; index >= 0; index -= 1) {
    const event = log[index]
    if (event === undefined) continue
    if (event.type === 'action' && event.actorId === actorId) {
      if (event.action === 'basicAttack') return `${index}:${event.timeMs}:basicAttack`
      return `${index}:${event.timeMs}:skill:${event.skillId ?? ''}`
    }
    if (event.type === 'telegraph' && event.phase === 'start' && event.actorId === actorId) {
      return `${index}:${event.timeMs}:telegraph:${event.tag}`
    }
  }
  return null
}

/** Whole numbers for large values, one decimal for small ones, never a long float. */
function shown(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

/** Milliseconds as seconds with one decimal, such as `4.6 s`. */
function seconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`
}

function capitalized(text: string): string {
  return text.length === 0 ? text : text.charAt(0).toUpperCase() + text.slice(1)
}

function skillLabel(skillId: string): string {
  return skills[skillId]?.name ?? capitalized(skillId.replaceAll('-', ' '))
}

function ratioPercent(current: number, max: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(max) || max <= 0) return 0
  if (current <= 0) return 0
  if (current >= max) return 100
  return (current / max) * 100
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => word.length > 0)
  if (words.length === 0) return '?'
  const first = words[0]
  if (words.length === 1) return (first ?? '?').slice(0, 2).toUpperCase()
  let text = ''
  for (const word of words) {
    text += word.charAt(0).toUpperCase()
    if (text.length === 3) break
  }
  return text.length === 0 ? '?' : text
}

function fallbackColor(seed: string): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash, 31) + seed.charCodeAt(index)
  }
  const hue = Math.abs(hash) % 360
  return `hsl(${hue} 45% 42%)`
}

function cooldownRemainingMs(
  cooldowns: CombatActor['cooldowns'],
  skillId: string,
  timeMs: number,
): number | null {
  if (!Object.hasOwn(cooldowns, skillId)) return null
  const readyAt = cooldowns[skillId]
  if (readyAt === undefined) return null
  return readyAt - timeMs
}

function readStatus(key: StatusBadge['key'], status: ActiveStatus, timeMs: number): StatusBadge {
  let stacks: number | null = null
  if ('stacks' in status) {
    const value = status.stacks
    stacks = Array.isArray(value) ? value.length : value
  }
  const intensity = 'intensity' in status ? status.intensity : null
  let remainingMs: number | null = null
  if ('expiresMs' in status && typeof status.expiresMs === 'number') {
    remainingMs = status.expiresMs - timeMs
  }
  return { key, name: status.name, stacks, intensity, remainingMs }
}

function statusBadges(statuses: ActorStatuses, timeMs: number): StatusBadge[] {
  const badges: StatusBadge[] = []
  for (const key of STATUS_KEYS) {
    const status = statuses[key]
    if (status === null) continue
    badges.push(readStatus(key, status, timeMs))
  }
  return badges
}

function badgeText(badge: StatusBadge): string {
  let text = badge.name
  if (badge.stacks !== null) text += ` · ${badge.stacks} stacks`
  if (badge.intensity !== null) text += ` · intensity ${badge.intensity}`
  if (badge.remainingMs !== null) text += ` · ${seconds(badge.remainingMs)}`
  return text
}

/** An Echo boss's rank, shown for the whole fight. Other enemies have none. */
function echoRankText(actor: CombatActor): string | null {
  if (actor.side !== 'enemy' || enemyDef(actor.defId)?.echoRank !== true) return null
  return `Echo rank ${actor.rank}`
}

/** The twists this boss is being fought with: empty for every other actor. */
function actorTwists(actor: CombatActor) {
  return actor.side !== 'enemy' || actor.defId === baseEnemyId(actor.defId) ? [] : twistsAt(baseEnemyId(actor.defId), actor.rank)
}

function phaseLabel(actor: CombatActor): string {
  for (const phase of actor.phases) {
    if (phase.phase === actor.bossPhase) return `Phase ${actor.bossPhase}: ${phase.name}`
  }
  return `Phase ${actor.bossPhase}`
}

function telegraphFillPercent(telegraph: ActorTelegraph, timeMs: number): number {
  const remaining = telegraph.resolvesAtMs - timeMs
  const started = telegraph.startedAtMs
  if (typeof started !== 'number' || telegraph.resolvesAtMs <= started) return remaining > 0 ? 100 : 0
  return ratioPercent(remaining, telegraph.resolvesAtMs - started)
}

function ActorSprite({ spriteId, name }: { spriteId: string; name: string }) {
  const [failed, setFailed] = useState(() => spriteId.length === 0 || missingSprites.has(spriteId))
  if (failed) {
    return (
      <span className="actor-fallback" style={{ background: fallbackColor(spriteId.length === 0 ? name : spriteId) }} aria-hidden="true">
        {initials(name)}
      </span>
    )
  }
  return (
    <img
      className="actor-sprite"
      src={`${import.meta.env.BASE_URL}sprites/${encodeURIComponent(spriteId)}.png`}
      alt=""
      width={64}
      height={64}
      draggable={false}
      onError={() => {
        if (!missingSprites.has(spriteId)) {
          missingSprites.add(spriteId)
          debugLog('[ui]', 'sprite missing', { spriteId })
        }
        setFailed(true)
      }}
    />
  )
}

function Meter({
  label,
  current,
  max,
  kind,
}: {
  label: string
  current: number
  max: number
  kind: 'hp' | 'barrier' | 'resource'
}) {
  const shownCurrent = useCount(Math.round(current), 180)
  return (
    <div className={`meter meter-${kind}`}>
      <div className="meter-row">
        <span className="meter-label">{label}</span>
        <span className="meter-value">
          {shown(shownCurrent)} / {shown(max)}
        </span>
      </div>
      <div
        className="meter-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={current}
      >
        <div className={`meter-fill meter-fill-${kind}`} style={{ width: `${ratioPercent(current, max)}%` }} />
      </div>
    </div>
  )
}

function ImbuePips({ view }: { view: ImbueView }) {
  const pips = Array.from({ length: view.max }, (_, index) => index < view.charges)
  return (
    <div className="imbue-meter" data-testid="imbue-meter">
      <span className="meter-label">Imbue</span>
      <span
        className="imbue-pips"
        role="meter"
        aria-label="Imbue charges"
        aria-valuemin={0}
        aria-valuemax={view.max}
        aria-valuenow={view.charges}
        aria-valuetext={`${view.charges} of ${view.max}. ${view.effect}`}
      >
        {pips.map((on, index) => (
          <span key={index} className={on ? 'imbue-pip imbue-pip--on' : 'imbue-pip'} />
        ))}
      </span>
      <span className="imbue-element">{view.element}</span>
      <span className="meter-value">
        {view.charges} / {view.max}
      </span>
    </div>
  )
}

function RaceMeter({ view }: { view: RaceMeterView }) {
  const current = Math.round(view.current)
  return (
    <div className={`race-meter race-meter-${view.id}`} data-testid="race-meter">
      <div className="meter-row">
        <span className="meter-label">{view.label}</span>
        <span className="meter-value">
          {shown(current)} / {shown(view.max)}
        </span>
      </div>
      <div
        className="meter-track"
        role="meter"
        aria-label={view.label}
        aria-valuemin={0}
        aria-valuemax={view.max}
        aria-valuenow={current}
        aria-valuetext={`${current} of ${view.max}. ${view.effect}`}
      >
        <div className="meter-fill meter-fill-race" style={{ width: `${ratioPercent(current, view.max)}%` }} />
      </div>
      <p className="race-meter-effect">{view.effect}</p>
    </div>
  )
}

/** Why a skill cannot be queued right now, or null when it can. */
function queueBlock(state: CombatState, skillId: string, timeMs: number): string | null {
  const skill = skills[skillId]
  if (skill === undefined) return 'Unknown skill.'
  return skipReason(state, state.hero, skill, timeMs)
}

function SkillList({
  skillIds,
  cooldowns,
  timeMs,
  manualQueue,
}: {
  skillIds: readonly string[]
  cooldowns: CombatActor['cooldowns']
  timeMs: number
  manualQueue?: ActorCardProps['manualQueue']
}) {
  return (
    <ul className="skill-list">
      {skillIds.map((skillId, index) => {
        const remaining = cooldownRemainingMs(cooldowns, skillId, timeMs)
        const cooling = remaining !== null && remaining > 0
        const queueState = manualQueue?.state
        const block = queueState === undefined ? null : queueBlock(queueState, skillId, timeMs)
        return (
          <li key={`${skillId}:${index}`} className={cooling ? 'skill cooling' : 'skill ready'}>
            <span className="skill-id">{skillLabel(skillId)}</span>
            {queueState !== undefined ? (
              <button
                type="button"
                className="skill-queue"
                aria-label={`Queue ${skillLabel(skillId)}`}
                disabled={block !== null}
                title={block ?? `Queue ${skillLabel(skillId)} as the next action`}
                onClick={() => {
                  if (queueState === undefined) return
                  debugLog('[ui]', 'queue skill', { skillId })
                  try {
                    queueManualAction(queueState, skillId)
                    noteHeroQueue(null)
                  } catch (error) {
                    const message = error instanceof Error ? error.message : `cannot queue '${skillId}'`
                    debugLog('[ui]', 'queue rejected', { skillId, message })
                    noteHeroQueue(message)
                  }
                }}
              >
                Queue
              </button>
            ) : null}
            {cooling ? <span className="cooldown-overlay">{seconds(remaining)}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

function TimingBar({
  label,
  kind,
  telegraph,
  timeMs,
  defId,
  maxHp,
}: {
  label: string
  kind: 'telegraph' | 'reaction'
  telegraph: ActorTelegraph
  timeMs: number
  defId: string
  maxHp: number
}) {
  const remaining = telegraph.resolvesAtMs - timeMs
  const skill = telegraphSkill(defId, telegraph)
  const interrupt = interruptText(telegraph, maxHp)
  const reprisal = reprisalText(skill, telegraph, maxHp)
  return (
    <div className={`timing timing-${kind}`}>
      <div className="timing-row">
        <span className="timing-label">{label}</span>
        <span className="timing-tag">
          {skill === null ? telegraph.tag : skill.name}
          {isHeavy(skill) ? (
            <>
              {' '}
              <Tag kind="bad" title="A heavy attack: 150% Power or more. Answer it with a barrier, a ward, or an interrupt.">
                Heavy
              </Tag>
            </>
          ) : null}
        </span>
        <span className="timing-remaining">{seconds(remaining)}</span>
      </div>
      {interrupt !== null ? (
        <div className="timing-row timing-interrupt" data-testid="interrupt-progress">
          <span className="timing-label">{interrupt}</span>
        </div>
      ) : null}
      {reprisal !== null ? (
        <div className="timing-row timing-reprisal" data-testid="reprisal-progress" title="Reprisal: damage you deal during this wind-up makes it hit harder. It cannot be interrupted.">
          <span className="timing-label">
            <span aria-hidden="true">⚠ </span>Do not strike
          </span>
          <span className="timing-reprisal-value">{reprisal}</span>
        </div>
      ) : null}
      <div className="timing-track" aria-hidden="true">
        <div className={`timing-fill timing-fill-${kind}`} style={{ width: `${telegraphFillPercent(telegraph, timeMs)}%` }} />
      </div>
    </div>
  )
}

function StatusList({ statuses, timeMs }: { statuses: ActorStatuses; timeMs: number }) {
  const badges = statusBadges(statuses, timeMs)
  if (badges.length === 0) return null
  return (
    <ul className="status-list">
      {badges.map((badge) => (
        <li key={badge.key} className="status-badge">
          {badgeText(badge)}
        </li>
      ))}
    </ul>
  )
}

function useDisplayedChange(actorId: string, kind: 'telegraph' | 'boss phase', value: string | number | null): void {
  const previous = useRef<string | number | null | undefined>(undefined)
  useEffect(() => {
    if (previous.current === value) return
    const prior = previous.current
    previous.current = value
    if (prior === undefined && value === null) return
    debugLog('[ui]', kind, { actorId, [kind === 'telegraph' ? 'tag' : 'bossPhase']: value, previous: prior ?? null })
  }, [actorId, kind, value])
}

export function ActorCard({ actor, spriteId, timeMs, log, equippedSkillIds, classResource, raceMeter, imbue, manualQueue }: ActorCardProps) {
  const cardRef = useRef<HTMLElement>(null)
  const seenAct = useRef<string | null | undefined>(undefined)
  const seenLog = useRef<number | null>(null)
  const [floaters, setFloaters] = useState<Floater[]>([])
  const actSignature = latestActSignature(log, actor.id)
  const telegraphTag = actor.telegraph === null ? null : actor.telegraph.tag
  const bossPhase = actor.boss ? actor.bossPhase : null
  const echoRank = echoRankText(actor)
  const barrierActive = actor.barrier > 0 && timeMs < actor.barrierExpiresMs

  useDisplayedChange(actor.id, 'telegraph', telegraphTag)
  useDisplayedChange(actor.id, 'boss phase', bossPhase)
  useEffect(() => {
    if (echoRank !== null) debugLog('[ui]', 'echo rank shown', { actorId: actor.id, rank: actor.rank })
  }, [actor.id, actor.rank, echoRank])

  useLayoutEffect(() => {
    const card = cardRef.current
    if (card === null) return
    if (seenAct.current === undefined) {
      seenAct.current = actSignature
      return
    }
    if (actSignature === null) {
      card.classList.remove('is-acting')
      seenAct.current = null
      return
    }
    if (actSignature === seenAct.current) return
    seenAct.current = actSignature
    card.classList.remove('is-acting')
    void card.offsetWidth
    card.classList.add('is-acting')
    debugLog('[ui]', 'act', { actorId: actor.id, signature: actSignature })
  }, [actSignature, actor.id])

  useLayoutEffect(() => {
    if (seenLog.current === null || seenLog.current > log.length) {
      seenLog.current = log.length
      return
    }
    const fresh = log.slice(seenLog.current)
    seenLog.current = log.length
    const hits = fresh.filter((event): event is DamageEvent => event.type === 'damage' && event.targetId === actor.id)
    const card = cardRef.current
    if (hits.length === 0 || card === null) return
    const added = hits.map((event) => ({
      id: nextFloater++,
      text: event.hit ? `−${shown(event.hpDamage)}` : 'Miss',
      crit: event.hit && event.crit,
    }))
    debugLog('[ui]', 'hit', { actorId: actor.id, text: added.map((item) => item.text) })
    playHit()
    setFloaters((current) => [...current, ...added].slice(-4))
    card.classList.remove('is-hit')
    void card.offsetWidth
    card.classList.add('is-hit')
    const ids = new Set(added.map((item) => item.id))
    setTimeout(() => setFloaters((current) => current.filter((item) => !ids.has(item.id))), 700)
  }, [log, actor.id])

  return (
    <article
      ref={cardRef}
      className="actor-card"
      data-side={actor.side}
      data-alive={actor.alive ? 'true' : 'false'}
      data-actor-id={actor.id}
    >
      <div className="actor-head">
        <ActorSprite key={spriteId} spriteId={spriteId} name={actor.name} />
        <div>
          <h2 className="actor-name">{actor.name}</h2>
          {actor.alive ? null : <p className="actor-dead">Dead</p>}
          {echoRank !== null ? <p className="actor-phase">{echoRank}</p> : null}
          {actorTwists(actor).map((twist) => (
            <p key={twist.id} className="actor-phase actor-twist" title={twistEffect(twist)}>
              <Tag kind="bad">{TWIST_NAMES[twist.id]}</Tag>
            </p>
          ))}
          {actor.boss ? <p className="actor-phase">{phaseLabel(actor)}</p> : null}
          {actor.pressureStacks > 0 ? <p className="actor-pressure">Pressure {actor.pressureStacks}</p> : null}
        </div>
      </div>
      <Meter label="HP" current={actor.hp} max={actor.maxHp} kind="hp" />
      {barrierActive ? <Meter label="Barrier" current={actor.barrier} max={actor.maxHp} kind="barrier" /> : null}
      {classResource !== undefined ? (
        <Meter label={capitalized(classResource.id)} current={classResource.current} max={classResource.max} kind="resource" />
      ) : null}
      {imbue !== undefined ? <ImbuePips view={imbue} /> : null}
      {raceMeter !== undefined ? <RaceMeter view={raceMeter} /> : null}
      {equippedSkillIds !== undefined ? (
        <SkillList skillIds={equippedSkillIds} cooldowns={actor.cooldowns} timeMs={timeMs} manualQueue={manualQueue} />
      ) : null}
      {equippedSkillIds !== undefined ? (
        // Both lines keep their height when empty, so a queued skill or a refusal never pushes the card down.
        <>
          <p className="skill-queued">{manualQueue !== undefined && manualQueue.state.queuedSkillId !== null ? `Queued: ${skillLabel(manualQueue.state.queuedSkillId)}` : ''}</p>
          <p
            className="skill-queue-error"
            role={manualQueue !== undefined && manualQueue.queueError !== null ? 'alert' : undefined}
            title={manualQueue?.queueError ?? undefined}
          >
            {manualQueue?.queueError ?? ''}
          </p>
        </>
      ) : null}
      {actor.telegraph !== null ? (
        <TimingBar label="Telegraph" kind="telegraph" telegraph={actor.telegraph} timeMs={timeMs} defId={actor.defId} maxHp={actor.maxHp} />
      ) : null}
      {actor.reaction !== null ? (
        <TimingBar label="Reaction" kind="reaction" telegraph={actor.reaction} timeMs={timeMs} defId={actor.defId} maxHp={actor.maxHp} />
      ) : null}
      <StatusList statuses={actor.statuses} timeMs={timeMs} />
      {floaters.map((floater, index) => (
        <span key={floater.id} className={floater.crit ? 'hit-float is-crit' : 'hit-float'} style={{ top: `${index * 1.1}rem` }}>
          {floater.text}
        </span>
      ))}
    </article>
  )
}
