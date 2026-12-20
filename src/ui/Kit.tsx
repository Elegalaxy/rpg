import type { ReactNode } from 'react'

/** Small building blocks for scannable screens: pills, stat cards, durability bars, and shop rows. */

export type PillKind = 'gold' | 'mat' | 'owned' | 'good' | 'bad' | 'info'

/** A short coloured label. Gold is amber, materials are slate, and the rest follow the game's colours. */
export function Pill({ kind, children, title, testId }: { kind: PillKind; children: ReactNode; title?: string; testId?: string }) {
  return (
    <span className={`pill pill-${kind}`} title={title} data-testid={testId}>
      {children}
    </span>
  )
}

export type TagKind = 'gold' | 'mat' | 'good' | 'bad' | 'info' | 'plain'

/** Coloured text with no border or fill. Use it for prices, lists, and inline status; keep Pill for counts and short statuses. */
export function Tag({ kind, children, title, testId }: { kind: TagKind; children: ReactNode; title?: string; testId?: string }) {
  return (
    <span className={`tag tag-${kind}`} title={title} data-testid={testId}>
      {children}
    </span>
  )
}

/** An accessory base's built-in stat (or a unique's signature, with its own label) as a quiet key-value line: label in the muted tier, the figure in tabular numerals. */
export function ImplicitLine({ text, label = 'Built-in' }: { text: string; label?: string }) {
  return (
    <small className="item-implicit" data-testid="implicit-line">
      <span className="item-implicit-label">{label}</span>
      <span className="item-implicit-value">{text}</span>
    </small>
  )
}

export type Cost = { kind: 'gold' | 'mat'; amount: number; label?: string; prefix?: string }

/** A cost as a pill: "15 gold" in amber, or "3 hide" in slate. */
export function CostPill({ cost }: { cost: Cost }) {
  return cost.kind === 'gold' ? (
    <Tag kind="gold" title="Gold">
      {cost.prefix}
      {cost.amount} gold
    </Tag>
  ) : (
    <Tag kind="mat" title="Materials">
      {cost.amount} {cost.label}
    </Tag>
  )
}

/** A big number with a small muted label. */
export function Kpi({
  label,
  value,
  note,
  tone,
  testId,
  tutor,
  compact,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  tone?: 'good' | 'bad' | 'warn' | 'gold'
  testId?: string
  /** `data-tutor` id for the first-run coach. */
  tutor?: string
  /** A smaller card for rows of many numbers, such as the purse. */
  compact?: boolean
}) {
  return (
    <div className={`kpi${tone === undefined ? '' : ` kpi-${tone}`}${compact === true ? ' kpi-compact' : ''}`} data-testid={testId} data-tutor={tutor}>
      <strong className="kpi-value">{value}</strong>
      <span className="kpi-label">{label}</span>
      {note === undefined ? null : <small className="kpi-note">{note}</small>}
    </div>
  )
}

export function KpiRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="kpi-row" role="group" aria-label={label}>
      {children}
    </div>
  )
}

export type DurabilityPiece = { label: string; durability: number; max: number; disabled: boolean }

/** A compact grid of pieces, each with a name and a bar that shrinks as it wears. */
export function DurabilityGrid({ pieces, label }: { pieces: readonly DurabilityPiece[]; label: string }) {
  return (
    <ul className="durability-grid" aria-label={label}>
      {pieces.map((piece) => {
        const fraction = piece.max <= 0 ? 0 : piece.durability / piece.max
        const tone = piece.disabled ? 'bad' : fraction >= 0.6 ? 'good' : fraction >= 0.3 ? 'warn' : 'bad'
        return (
          <li key={piece.label} className={`durability durability-${tone}`} title={`${piece.label}: ${piece.durability}/${piece.max}`}>
            <span className="durability-name">{piece.label}</span>
            <span className="durability-bar" aria-hidden="true">
              <span style={{ width: `${Math.round(fraction * 100)}%` }} />
            </span>
            <span className="durability-value">{piece.disabled ? 'Broken' : `${piece.durability}/${piece.max}`}</span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * One shop line: name with an owned badge, a muted effect, the cost pills, and the buttons.
 * Cost groups are shown side by side with a muted "or" between them.
 */
export function ShopRow({
  name,
  owned,
  ownedTestId,
  effect,
  costs,
  pills,
  actions,
  testId,
  note,
  status,
}: {
  name: ReactNode
  owned?: number
  ownedTestId?: string
  effect?: ReactNode
  costs?: readonly (readonly Cost[])[]
  /** Extra pills after the costs, such as rewards or progress. */
  pills?: ReactNode
  actions?: ReactNode
  testId?: string
  note?: ReactNode
  /** Confirmation or error for this row, shown under the line so it stays next to the item. */
  status?: ReactNode
}) {
  return (
    <li className="shop-row" data-testid={testId}>
      <div className="shop-name">
        <strong>{name}</strong>
        {owned !== undefined && owned > 0 ? (
          <Pill kind="owned" title="You own this many">
            ×<span data-testid={ownedTestId}>{owned}</span>
          </Pill>
        ) : ownedTestId !== undefined ? (
          <span hidden data-testid={ownedTestId}>
            0
          </span>
        ) : null}
      </div>
      <div className="shop-effect">
        {effect}
        {note === undefined ? null : <small className="row-note">{note}</small>}
      </div>
      <div className="shop-costs">
        {(costs ?? []).map((group, index) => (
          <span className="cost-group" key={index}>
            {index > 0 ? <small className="cost-or">or</small> : null}
            {group.map((cost, at) => (
              <CostPill key={at} cost={cost} />
            ))}
          </span>
        ))}
        {pills}
      </div>
      <div className="shop-actions">{actions}</div>
      {status === undefined ? null : <div className="shop-status">{status}</div>}
    </li>
  )
}
