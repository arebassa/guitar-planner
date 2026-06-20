import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'
import type { Practice } from '../../domain/model/practice.entity.js'

export class SkipExercise {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string, pexId: string): Promise<Practice> {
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
    return this.repo.skip(practiceId, pexId)
  }
}
