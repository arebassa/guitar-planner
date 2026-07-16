import type {
  SpiderwalkDrillRepository,
  UpdateSpiderwalkDrillData,
} from '../../domain/ports/spiderwalk-drill.repository.js'
import type { SpiderwalkDrill } from '../../domain/model/spiderwalk-drill.entity.js'
import {
  validateName,
  validateDefaultTechnique,
  validateSteps,
} from '../../domain/model/spiderwalk-drill.entity.js'

export class UpdateSpiderwalkDrill {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(id: string, data: UpdateSpiderwalkDrillData): Promise<SpiderwalkDrill> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Spiderwalk drill not found'), { status: 404 })
    }
    if (data.name !== undefined) validateName(data.name)
    if (data.defaultTechnique !== undefined) validateDefaultTechnique(data.defaultTechnique)
    if (data.steps !== undefined) validateSteps(data.steps)
    return this.repo.update(id, data)
  }
}
