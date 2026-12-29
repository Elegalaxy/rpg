import { BOSS_TWISTS, TWIST_NAMES, TWIST_RANKS, twistEffect } from '../../content/twists.ts'
import { Tag } from '../Kit.tsx'

/** A late boss's twists at an Echo rank: which are on, which start later, and what each does. Nothing for other enemies. */
export function TwistNotes({ bossId, rank, label }: { bossId: string; rank: number; label?: string }) {
  const twists = BOSS_TWISTS[bossId]
  if (twists === undefined) return null
  return (
    <div className="twist-notes" data-testid={`twists-${bossId}`}>
      {label === undefined ? null : <p className="twist-notes-label">{label}</p>}
      <ul className="twist-list">
        {twists.map((twist, index) => {
          const from = TWIST_RANKS[index]!
          const on = rank >= from
          return (
            <li key={twist.id} data-on={on}>
              <Tag kind={on ? 'bad' : 'plain'}>
                {TWIST_NAMES[twist.id]} {on ? '· active' : `· from rank ${from}`}
              </Tag>
              <span className="twist-effect">{twistEffect(twist)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
