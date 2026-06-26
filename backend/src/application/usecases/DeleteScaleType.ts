import type { ScaleTypeRepository } from '../../domain/ports/scale-type.repository.js'

export interface DeleteScaleTypeResult {
  deleted: boolean
}

export class DeleteScaleType {
  constructor(private readonly repo: ScaleTypeRepository) {}

  async execute(id: string): Promise<DeleteScaleTypeResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('ScaleType not found'), { status: 404 })
    }
    const scaleCount = await this.repo.countScales(id)
    if (scaleCount > 0) {
      throw Object.assign(
        Object.assign(new Error(`Cannot delete: referenced by ${scaleCount} scale(s)`), {
          status: 422,
          scaleCount,
        }),
      )
    }
    await this.repo.delete(id)
    return { deleted: true }
  }
}
