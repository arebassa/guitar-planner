import type { ScaleRepository } from '../../domain/ports/scale.repository.js'

export interface DeleteScaleResult {
  affectedExercises: number
}

export class DeleteScale {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(id: string): Promise<DeleteScaleResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
