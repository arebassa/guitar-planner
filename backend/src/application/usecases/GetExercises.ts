import type { Exercise } from '../../domain/model/exercise.entity.js'
import type { ExerciseRepository, ExerciseFilters } from '../../domain/ports/exercise.repository.js'

export class GetExercises {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(filters: ExerciseFilters = {}): Promise<ReadonlyArray<Exercise>> {
    return this.repo.findAll(filters)
  }
}
