export type VariationState = 'proposed' | 'accepted' | 'rejected'

export interface Variation {
  id: string
  exerciseId: string
  name: string
  description: string | null
  difficulty: number | null
  bpm: number | null
  key: string | null
  pattern: string | null
  fingering: string | null
  state: VariationState
  notes: string | null
  payload: Record<string, unknown>
  archived: boolean
  resolvedDifficulty: number
  resolvedBpm: number | null
  createdAt: string
  updatedAt: string
}

export interface CreateVariationInput {
  name: string
  description?: string | null
  difficulty?: number | null
  bpm?: number | null
  key?: string | null
  pattern?: string | null
  fingering?: string | null
  notes?: string | null
  payload?: Record<string, unknown>
}

export interface UpdateVariationInput extends Partial<CreateVariationInput> {}
