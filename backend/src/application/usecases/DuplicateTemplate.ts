import { randomUUID } from 'crypto'
import type { PracticeTemplate } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class DuplicateTemplate {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(id: string): Promise<PracticeTemplate> {
    const template = await this.repo.findById(id)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    return this.repo.create({
      id: randomUUID(),
      name: `${template.name} (copia)`,
      description: template.description,
      totalDurationMinutes: template.totalDurationMinutes,
      restBetweenExercises: template.restBetweenExercises,
      restDurationSeconds: template.restDurationSeconds,
      longRestEveryNExercises: template.longRestEveryNExercises,
      longRestDurationSeconds: template.longRestDurationSeconds,
      preStartCountdownSeconds: template.preStartCountdownSeconds,
      blocks: template.blocks.map((b) => ({
        mode: b.mode,
        categoryId: b.categoryId,
        exerciseId: b.exerciseId,
        variationId: b.variationId,
        durationMode: b.durationMode,
        durationPercent: b.durationPercent,
        durationSeconds: b.durationSeconds,
        minExercises: b.minExercises,
        maxExercises: b.maxExercises,
        inheritSubcategories: b.inheritSubcategories,
        order: b.order,
      })),
    })
  }
}
