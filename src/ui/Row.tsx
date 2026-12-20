import type { ReactNode } from 'react'

/** One list row: the text on the left and the buttons at the end, so changing words never moves the buttons. */
export function Row({
  children,
  actions,
  testId,
  className,
  itemId,
  tabIndex,
}: {
  children: ReactNode
  actions?: ReactNode
  testId?: string
  className?: string
  itemId?: string
  tabIndex?: number
}) {
  return (
    <li className={className === undefined ? 'row' : `row ${className}`} data-testid={testId} data-item-id={itemId} tabIndex={tabIndex}>
      <div className="row-text">{children}</div>
      {actions === undefined ? null : <div className="row-actions">{actions}</div>}
    </li>
  )
}
