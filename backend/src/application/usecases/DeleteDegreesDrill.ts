import type { DegreesDrillRepository } from '../../domain/ports/degrees-drill.repository.js'

export class DeleteDegreesDrill {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Degrees drill not found'), { status: 404 })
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
