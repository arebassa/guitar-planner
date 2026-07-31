/**
 * Shared data model for app-grid-card and app-row-card. Every visual
 * property (typography, size, color) is owned by those components — no
 * page renders its own p-tag/p-button here, closing the class of bug
 * where a page forgets severity="secondary" on an action button. Not
 * specific to /library/* — exercises-page uses it too. See ADR-0060,
 * ADR-0061.
 */
export interface CardAction {
  icon: string
  ariaLabel: string
  onClick: () => void
  severity?: 'secondary' | 'success' | 'danger'
  disabled?: boolean
  tooltip?: string | null
}

export interface MetaChip {
  label: string
  severity?: 'secondary' | 'info' | 'contrast'
}

export interface TitleIcon {
  icon: string
  color?: string
}
