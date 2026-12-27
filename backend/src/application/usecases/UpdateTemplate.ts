import type { PracticeTemplate } from '../../domain/model/template.entity.js'
import {
  validateTemplate,
  validateBlocks,
  validatePreStartCountdownSeconds,
} from '../../domain/model/template.entity.js'
import type {
  TemplateRepository,
  CreateBlockData,
  UpdateTemplateData,
} from '../../domain/ports/template.repository.js'
import type { CreateBlockInput } from './CreateTemplate.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import { validatePinnedVariations } from '../../domain/services/pinned-variation.service.js'

export interface UpdateTemplateInput {
  name?: string
  description?: string | null
  totalDurationMinutes?: number | null
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  longRestDurationSeconds?: number | null
  preStartCountdownSeconds?: number
  blocks?: CreateBlockInput[]
}

export class UpdateTemplate {
  constructor(
    private readonly repo: TemplateRepository,
    private readonly variationRepo: VariationRepository,
  ) {}

  async execute(id: string, input: UpdateTemplateInput): Promise<PracticeTemplate> {
    const template = await this.repo.findById(id)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    if (input.name !== undefined) validateTemplate(input.name)
    if (input.preStartCountdownSeconds !== undefined)
      validatePreStartCountdownSeconds(input.preStartCountdownSeconds)
    const totalDurationMinutes =
      input.totalDurationMinutes === null
        ? null
        : (input.totalDurationMinutes ??
          (input.blocks !== undefined ? template.totalDurationMinutes : undefined))
    if (input.blocks !== undefined) {
      validateBlocks(input.blocks, totalDurationMinutes)
      await validatePinnedVariations(input.blocks, this.variationRepo)
    }

    const data: UpdateTemplateData = {}
    if (input.name !== undefined) data.name = input.name
    if ('description' in input) data.description = input.description ?? null
    if (input.totalDurationMinutes !== undefined) {
      data.totalDurationMinutes =
        input.totalDurationMinutes ??
        (input.blocks ? this.resolveTotalDuration(input.blocks) : template.totalDurationMinutes)
    }
    if (input.restBetweenExercises !== undefined)
      data.restBetweenExercises = input.restBetweenExercises
    if (input.restDurationSeconds !== undefined)
      data.restDurationSeconds = input.restDurationSeconds
    if (input.preStartCountdownSeconds !== undefined)
      data.preStartCountdownSeconds = input.preStartCountdownSeconds
    if ('longRestEveryNExercises' in input)
      data.longRestEveryNExercises = input.longRestEveryNExercises ?? null
    if ('longRestDurationSeconds' in input)
      data.longRestDurationSeconds = input.longRestDurationSeconds ?? null

    if (input.blocks !== undefined) {
      data.blocks = input.blocks.map(
        (b): CreateBlockData => ({
          mode: b.mode ?? 'category',
          categoryId: b.categoryId ?? null,
          exerciseId: b.exerciseId ?? null,
          variationId: b.variationId ?? null,
          durationMode: b.durationMode ?? 'percent',
          durationPercent: b.durationMode === 'fixed' ? null : (b.durationPercent ?? 0),
          durationSeconds: b.durationMode === 'fixed' ? (b.durationSeconds ?? null) : null,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories ?? true,
          order: b.order,
        }),
      )
    }

    return this.repo.update(id, data)
  }

  private resolveTotalDuration(blocks: CreateBlockInput[]): number {
    const totalSeconds = blocks.reduce((sum, block) => sum + (block.durationSeconds ?? 0), 0)
    return Math.max(1, Math.ceil(totalSeconds / 60))
  }
}
