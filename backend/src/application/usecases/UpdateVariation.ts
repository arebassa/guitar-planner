import { validateVariation } from '../../domain/model/variation.entity.js'
import type { Variation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'

export interface UpdateVariationInput {
  name?: string
  description?: string | null
  difficulty?: number | null
  bpm?: number | null
  key?: string | null
  pattern?: string | null
  fingering?: string | null
  notes?: string | null
  payload?: Record<string, unknown>
  metronomePresetId?: string | null
}

export class UpdateVariation {
  constructor(private readonly repo: VariationRepository) {}

  async execute(id: string, input: UpdateVariationInput): Promise<Variation> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Variation not found'), { status: 404 })

    if (input.name !== undefined) validateVariation(input.name)

    return this.repo.update(id, input)
  }
}
