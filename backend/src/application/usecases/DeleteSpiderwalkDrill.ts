import type { SpiderwalkDrillRepository } from '../../domain/ports/spiderwalk-drill.repository.js'

export interface DeleteSpiderwalkDrillResult {
  affectedExercises: number
}

export class DeleteSpiderwalkDrill {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(id: string): Promise<DeleteSpiderwalkDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Spiderwalk drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
