import type { ExecutionRepository, ExecuteData } from '../../domain/ports/execution.repository.js'
import type { Practice } from '../../domain/model/practice.entity.js'

export class RecordExecution {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string, pexId: string, data: ExecuteData): Promise<Practice> {
    if (!data.rating || data.rating < 1 || data.rating > 5) {
      throw Object.assign(new Error('Rating is required and must be between 1 and 5'), {
        status: 400,
      })
    }
    const { durationSeconds } = data
    if (durationSeconds != null && (!Number.isInteger(durationSeconds) || durationSeconds < 0)) {
      throw Object.assign(new Error('durationSeconds must be a non-negative integer'), {
        status: 400,
      })
    }
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    if (practice.state !== 'in_progress') {
      throw Object.assign(new Error(`Practice is not in progress`), { status: 409 })
    }
    const pe = practice.plannedExercises.find((p) => p.id === pexId)
    if (!pe) {
      throw Object.assign(new Error(`PlannedExercise not found: ${pexId}`), { status: 404 })
    }
    if (pe.state !== 'pending') {
      throw Object.assign(new Error(`Exercise is not pending`), { status: 409 })
    }
    return this.repo.execute(practiceId, pexId, data)
  }
}
