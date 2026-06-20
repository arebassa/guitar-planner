import type { BlockWarning } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class GetBlockWarnings {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(templateId: string): Promise<BlockWarning[]> {
    const template = await this.repo.findById(templateId)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    const warnings: BlockWarning[] = []
    for (const block of template.blocks) {
      const eligibleCount = await this.repo.countEligibleExercises(
        block.categoryId,
        block.inheritSubcategories,
      )
      if (eligibleCount < block.minExercises) {
        warnings.push({
          blockId: block.id,
          categoryId: block.categoryId,
          categoryName: block.categoryName,
          minExercises: block.minExercises,
          eligibleCount,
        })
      }
    }
    return warnings
  }
}
