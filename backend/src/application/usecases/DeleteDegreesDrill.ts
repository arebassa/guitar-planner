import type { DegreesDrillRepository } from '../../domain/ports/degrees-drill.repository.js'

export interface DeleteDegreesDrillResult {
  affectedExercises: number
}

export class DeleteDegreesDrill {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(id: string): Promise<DeleteDegreesDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Degrees drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
