import type { VariationRepository } from '../../domain/ports/variation.repository.js'

export class DeleteVariation {
  constructor(private readonly repo: VariationRepository) {}

  async execute(id: string): Promise<void> {
    const variation = await this.repo.findById(id)
    if (!variation) throw Object.assign(new Error('Variation not found'), { status: 404 })

    const hasHistory = await this.repo.hasAnyPracticeHistory(id)
    if (hasHistory) {
      throw Object.assign(new Error('Cannot delete: variation has practice history'), {
        status: 409,
      })
    }

    if (await this.repo.isPinnedInTemplate(id)) {
      throw Object.assign(new Error('Cannot delete: variation is used by a template block'), {
        status: 409,
      })
    }

    await this.repo.delete(id)
  }
}
