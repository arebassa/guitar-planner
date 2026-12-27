import { creationSource } from '../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import type {
  PracticeTemplate,
  BlockDurationMode,
  BlockMode,
} from '../../domain/model/template.entity.js'
import {
  validateTemplate,
  validateBlocks,
  validatePreStartCountdownSeconds,
} from '../../domain/model/template.entity.js'
import type { TemplateRepository, CreateBlockData } from '../../domain/ports/template.repository.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import { validatePinnedVariations } from '../../domain/services/pinned-variation.service.js'

export interface CreateBlockInput {
  mode?: BlockMode
  categoryId?: string | null
  exerciseId?: string | null
  variationId?: string | null
  durationMode?: BlockDurationMode
  durationPercent?: number | null
  durationSeconds?: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories?: boolean
  order: number
}

export interface CreateTemplateInput {
  /** Validated by `creationSource`; defaults to `user`. */
  source?: string
  name: string
  description?: string | null
  totalDurationMinutes?: number | null
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  longRestDurationSeconds?: number | null
  preStartCountdownSeconds?: number
  blocks: CreateBlockInput[]
}

export class CreateTemplate {
  constructor(
    private readonly repo: TemplateRepository,
    private readonly variationRepo: VariationRepository,
  ) {}

  async execute(input: CreateTemplateInput): Promise<PracticeTemplate> {
    validateTemplate(input.name)
    validateBlocks(input.blocks, input.totalDurationMinutes)
    validatePreStartCountdownSeconds(input.preStartCountdownSeconds ?? 0)
    await validatePinnedVariations(input.blocks, this.variationRepo)
    const totalDurationMinutes = this.resolveTotalDuration(input.totalDurationMinutes, input.blocks)

    const blocks: CreateBlockData[] = input.blocks.map((b) => ({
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
    }))

    return this.repo.create({
      id: randomUUID(),
      source: creationSource(input.source),
      name: input.name,
      description: input.description ?? null,
      totalDurationMinutes,
      restBetweenExercises: input.restBetweenExercises ?? true,
      restDurationSeconds: input.restDurationSeconds ?? 30,
      longRestEveryNExercises: input.longRestEveryNExercises ?? null,
      longRestDurationSeconds: input.longRestDurationSeconds ?? null,
      preStartCountdownSeconds: input.preStartCountdownSeconds ?? 0,
      blocks,
    })
  }

  private resolveTotalDuration(
    totalDurationMinutes: number | null | undefined,
    blocks: CreateBlockInput[],
  ): number {
    if (totalDurationMinutes && totalDurationMinutes > 0) return totalDurationMinutes
    const totalSeconds = blocks.reduce((sum, block) => sum + (block.durationSeconds ?? 0), 0)
    return Math.max(1, Math.ceil(totalSeconds / 60))
  }
}
