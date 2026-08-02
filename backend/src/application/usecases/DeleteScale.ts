import type { ScaleRepository } from '../../domain/ports/scale.repository.js'

export class DeleteScale {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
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
