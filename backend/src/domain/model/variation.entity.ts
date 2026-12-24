import type { ContentSource } from './content-source.js'
import type { VariationState } from './variation-state.js'

export interface Variation {
  readonly id: string
  readonly source: ContentSource
  readonly exerciseId: string
  readonly name: string
  readonly description: string | null
  readonly difficulty: number | null
  readonly bpm: number | null
  readonly key: string | null
  readonly pattern: string | null
  readonly fingering: string | null
  readonly state: VariationState
  readonly notes: string | null
  readonly payload: Record<string, unknown>
  readonly archived: boolean
  readonly metronomePresetId: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface ResolvedVariation extends Variation {
  readonly resolvedDifficulty: number
  readonly resolvedBpm: number | null
  readonly resolvedMetronomePresetId: string | null
}

export function validateVariation(name: string): void {
  if (!name.trim()) throw new Error('Variation name cannot be empty')
}
