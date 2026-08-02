import type { SpiderwalkDrillRepository } from '../../domain/ports/spiderwalk-drill.repository.js'

export class DeleteSpiderwalkDrill {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Spiderwalk drill not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    if (affectedExercises > 0) {
      throw Object.assign(
        new Error(`Cannot delete: referenced by ${affectedExercises} exercise(s)`),
        { status: 409, affectedExercises },
      )
    }
    await this.repo.delete(id)
  }
}
