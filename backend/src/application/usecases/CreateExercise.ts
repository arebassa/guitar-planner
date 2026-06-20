import { randomUUID } from 'crypto'
import { validateExercise } from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import type { ManualPriority } from '../../domain/model/manual-priority.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export interface CreateExerciseInput {
  name: string
  description?: string | null
  difficulty: number
  bpm?: number | null
  notes?: string | null
  manualPriority?: ManualPriority | null
  maintenanceFrequency?: string | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  bpmProgressionStep?: number | null
  favorite?: boolean
  temporaryBlockUntil?: Date | null
  categoryIds: string[]
}

export class CreateExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(input: CreateExerciseInput): Promise<Exercise> {
    validateExercise(input.difficulty, input.categoryIds)

    return this.repo.create({
      id: randomUUID(),
      name: input.name,
      description: input.description,
      difficulty: input.difficulty,
      bpm: input.bpm,
      notes: input.notes,
      manualPriority: input.manualPriority,
      maintenanceFrequency: input.maintenanceFrequency,
      fixedDuration: input.fixedDuration,
      minDurationMinutes: input.minDurationMinutes,
      maxDurationMinutes: input.maxDurationMinutes,
      targetDurationMinutes: input.targetDurationMinutes,
      bpmProgressionStep: input.bpmProgressionStep,
      favorite: input.favorite,
      temporaryBlockUntil: input.temporaryBlockUntil,
      type: 'general',
      categoryIds: input.categoryIds,
    })
  }
}
