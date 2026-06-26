import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'

export interface DeleteFretboardDrillResult {
  affectedExercises: number
}

export class DeleteFretboardDrill {
  constructor(private readonly repo: FretboardDrillRepository) {}

  async execute(id: string): Promise<DeleteFretboardDrillResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Fretboard drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
