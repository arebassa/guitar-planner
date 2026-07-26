/**
 * Shared data model for app-library-grid-card and app-library-row-card.
 * Every visual property (typography, size, color) is owned by those
 * components — no page renders its own p-tag/p-button here, closing the
 * class of bug where a page forgets severity="secondary" on an action
 * button. See ADR-0060.
 */
export interface CardAction {
  icon: string
  ariaLabel: string
  onClick: () => void
  severity?: 'secondary' | 'danger'
  disabled?: boolean
  tooltip?: string | null
}

export interface MetaChip {
  label: string
  severity?: 'secondary' | 'info' | 'contrast'
}
