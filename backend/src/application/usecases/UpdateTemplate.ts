import type { PracticeTemplate } from '../../domain/model/template.entity.js'
import { validateTemplate, validateBlocks } from '../../domain/model/template.entity.js'
import type {
  TemplateRepository,
  CreateBlockData,
  UpdateTemplateData,
} from '../../domain/ports/template.repository.js'
import type { CreateBlockInput } from './CreateTemplate.js'

export interface UpdateTemplateInput {
  name?: string
  description?: string | null
  totalDurationMinutes?: number
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  blocks?: CreateBlockInput[]
}

export class UpdateTemplate {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(id: string, input: UpdateTemplateInput): Promise<PracticeTemplate> {
    const template = await this.repo.findById(id)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    if (input.name !== undefined) validateTemplate(input.name)
    if (input.blocks !== undefined) validateBlocks(input.blocks)

    const data: UpdateTemplateData = {}
    if (input.name !== undefined) data.name = input.name
    if ('description' in input) data.description = input.description ?? null
    if (input.totalDurationMinutes !== undefined)
      data.totalDurationMinutes = input.totalDurationMinutes
    if (input.restBetweenExercises !== undefined)
      data.restBetweenExercises = input.restBetweenExercises
    if (input.restDurationSeconds !== undefined)
      data.restDurationSeconds = input.restDurationSeconds
    if ('longRestEveryNExercises' in input)
      data.longRestEveryNExercises = input.longRestEveryNExercises ?? null

    if (input.blocks !== undefined) {
      data.blocks = input.blocks.map(
        (b): CreateBlockData => ({
          mode: b.mode ?? 'category',
          categoryId: b.categoryId ?? null,
          exerciseId: b.exerciseId ?? null,
          durationPercent: b.durationPercent,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories ?? true,
          order: b.order,
        }),
      )
    }

    return this.repo.update(id, data)
  }
}
