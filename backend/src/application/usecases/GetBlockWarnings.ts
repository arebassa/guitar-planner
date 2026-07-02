import type { BlockWarning } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class GetBlockWarnings {
  constructor(private readonly repo: TemplateRepository) {}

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
        if (status.archived || tempBlocked) {
          warnings.push({
            kind: 'pinned',
            blockId: block.id,
            exerciseId: block.exerciseId,
            exerciseName: status.name,
            reason: status.archived ? 'archived' : 'temporarily_blocked',
          })
        }
        continue
      }

      if (!block.categoryId) continue
      const eligibleCount = await this.repo.countEligibleExercises(
        block.categoryId,
        block.inheritSubcategories,
      )
      if (eligibleCount < block.minExercises) {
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
