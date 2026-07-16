export type ExecutionTechnique = 'hammer_on' | 'pull_off' | 'alternate_picking' | 'free_picking'

export const EXECUTION_TECHNIQUES: readonly ExecutionTechnique[] = [
  'hammer_on',
  'pull_off',
  'alternate_picking',
  'free_picking',
]

export interface SpiderwalkStep {
  finger: number // 1-4
  fret: number // 0-22 (0 = open string), absolute value — no automatic transposition (ADR-0050)
  string: number // 1-6 (app convention: 1 = high e, 6 = low E)
  technique: ExecutionTechnique | null // null = inherits SpiderwalkDrill.defaultTechnique
}

export interface SpiderwalkDrill {
  id: string
  name: string
  defaultTechnique: ExecutionTechnique
  steps: SpiderwalkStep[]
  createdAt: string
}

/** Fret range actually used by a drill's steps — min/max across all Steps.
 *  Shared by the list page's fret-range filter and the exercise-form summary. */
export function fretRangeOf(drill: SpiderwalkDrill): [number, number] {
  if (drill.steps.length === 0) return [1, 1]
  const frets = drill.steps.map((s) => s.fret)
  return [Math.min(...frets), Math.max(...frets)]
}

/** Number of distinct strings used by a drill's steps. Shared by the list
 *  page's string-count filter and the exercise-form summary. */
export function distinctStringCountOf(drill: SpiderwalkDrill): number {
  return new Set(drill.steps.map((s) => s.string)).size
}
