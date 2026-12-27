/** Fields an Exercise or Variation may override (ADR-0080): absent = inherited,
 *  `null` = no limit, anything else = its own value. */
export type Overrides = Record<string, unknown>

export interface OverrideOption {
  value: string | number
  /** Translation key, or literal text when there is none. */
  label: string
  /** The number a `mode` option also needs. */
  setting?: { name: string; label: string; min: number; max?: number; initial: number }
}

export type OverrideField = {
  name: string
  label: string
  /** What inheriting means when there is no inherited value. */
  unset?: string
} & (
  | { kind: 'number' | 'limit'; min: number; max?: number; initial: number }
  | { kind: 'choice' | 'multi' | 'mode'; options: OverrideOption[] }
)

export type OverrideState = 'inherit' | 'custom' | 'none'

export function stateOf(overrides: Overrides, name: string): OverrideState {
  if (!(name in overrides)) return 'inherit'
  return overrides[name] === null ? 'none' : 'custom'
}

/** A value to start editing from: the inherited one when it can be. */
function startingValue(field: OverrideField, inherited: unknown): unknown {
  if (inherited !== null && inherited !== undefined) return structuredClone(inherited)
  return 'options' in field ? field.options[0]?.value : field.initial
}

export function withState(
  overrides: Overrides,
  field: OverrideField,
  state: OverrideState,
  inherited: unknown,
): Overrides {
  const next = { ...overrides }
  delete next[field.name]
  if (state === 'none') next[field.name] = null
  if (state === 'custom') next[field.name] = startingValue(field, inherited)
  return next
}

/** Translation key of what is wrong with the resolved settings, if anything.
 *  The same rules the API applies (ADR-0080). */
export function overridesConflict(inherited: Overrides, overrides: Overrides): string | null {
  const { fretFrom, fretTo, noteCount, endCondition, onTimeUp } = { ...inherited, ...overrides }
  if (typeof fretFrom === 'number' && typeof fretTo === 'number' && fretTo <= fretFrom) {
    return 'overrides.fret_conflict'
  }
  if ((endCondition === 'count' || endCondition === 'first') && noteCount === null) {
    return 'overrides.count_needs_limit'
  }
  const usesTime = endCondition === 'time' || endCondition === 'first'
  const statedWithoutTime = 'onTimeUp' in overrides && 'endCondition' in overrides && !usesTime
  if (statedWithoutTime || (onTimeUp !== undefined && endCondition === undefined)) {
    return 'overrides.on_time_up_needs_time'
  }
  return null
}
