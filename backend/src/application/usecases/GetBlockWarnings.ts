import type { BlockWarning } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import { isPinnableVariation } from '../../domain/services/pinned-variation.service.js'

export class GetBlockWarnings {
  constructor(
    private readonly repo: TemplateRepository,
    private readonly variationRepo: VariationRepository,
  ) {}

  async execute(templateId: string): Promise<BlockWarning[]> {
    const template = await this.repo.findById(templateId)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    const now = new Date()
    const warnings: BlockWarning[] = []
    for (const block of template.blocks) {
      if (block.mode === 'pinned') {
        if (!block.exerciseId) continue
        const status = await this.repo.getPinnedExerciseStatus(block.exerciseId)
        if (!status) continue
        const tempBlocked = status.temporaryBlockUntil !== null && status.temporaryBlockUntil >= now
        const reason = status.archived
          ? 'archived'
          : tempBlocked
            ? 'temporarily_blocked'
            : block.variationId &&
                !isPinnableVariation(
                  await this.variationRepo.findById(block.variationId),
                  block.exerciseId,
                )
              ? 'variation_unavailable'
              : null
        if (reason) {
          warnings.push({
            kind: 'pinned',
            blockId: block.id,
            exerciseId: block.exerciseId,
            exerciseName: status.name,
            reason,
          })
        }
        continue
      }

      if (!block.categoryId) continue
      const eligibleCount = await this.repo.countEligibleExercises(
        block.categoryId,
        block.inheritSubcategories,
      )
      // An empty block is skipped at generation whatever its minimum is.
      if (eligibleCount === 0 || eligibleCount < block.minExercises) {
        warnings.push({
          kind: 'category',
          blockId: block.id,
          categoryId: block.categoryId,
          categoryName: block.categoryName ?? '',
          minExercises: block.minExercises,
          eligibleCount,
        })
      }
    }
    return warnings
  }
}
