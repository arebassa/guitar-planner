import type { Variation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'

export class ArchiveVariation {
  constructor(private readonly repo: VariationRepository) {}

  async execute(id: string): Promise<Variation> {
    const variation = await this.repo.findById(id)
    if (!variation) throw Object.assign(new Error('Variation not found'), { status: 404 })

    const hasPending = await this.repo.hasPendingPractices(id)
    if (hasPending) {
      throw Object.assign(new Error('Cannot archive: variation is part of a pending practice'), {
        status: 409,
      })
    }

    return this.repo.archive(id)
  }
}
