import { randomUUID } from 'crypto'
import type { PracticeTemplate, BlockMode } from '../../domain/model/template.entity.js'
import { validateTemplate, validateBlocks } from '../../domain/model/template.entity.js'
import type { TemplateRepository, CreateBlockData } from '../../domain/ports/template.repository.js'

export interface CreateBlockInput {
  mode?: BlockMode
  categoryId?: string | null
  exerciseId?: string | null
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories?: boolean
  order: number
}

export interface CreateTemplateInput {
  name: string
  description?: string | null
  totalDurationMinutes: number
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  blocks: CreateBlockInput[]
}

export class CreateTemplate {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(input: CreateTemplateInput): Promise<PracticeTemplate> {
    validateTemplate(input.name)
    validateBlocks(input.blocks)

    const blocks: CreateBlockData[] = input.blocks.map((b) => ({
      mode: b.mode ?? 'category',
      categoryId: b.categoryId ?? null,
      exerciseId: b.exerciseId ?? null,
      durationPercent: b.durationPercent,
      minExercises: b.minExercises,
      maxExercises: b.maxExercises,
      inheritSubcategories: b.inheritSubcategories ?? true,
      order: b.order,
    }))

    return this.repo.create({
      id: randomUUID(),
      name: input.name,
      description: input.description ?? null,
      totalDurationMinutes: input.totalDurationMinutes,
      restBetweenExercises: input.restBetweenExercises ?? true,
      restDurationSeconds: input.restDurationSeconds ?? 30,
      longRestEveryNExercises: input.longRestEveryNExercises ?? null,
      blocks,
    })
  }
}
