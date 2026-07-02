import type { SweepDrillRepository } from '../../domain/ports/sweep-drill.repository.js'

export interface DeleteSweepDrillResult {
  affectedExercises: number
}

export class DeleteSweepDrill {
  constructor(private readonly repo: SweepDrillRepository) {}

  async execute(id: string): Promise<DeleteSweepDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Sweep drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
