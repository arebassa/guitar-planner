import type {
  SpiderwalkDrillRepository,
  CreateSpiderwalkDrillData,
} from '../../domain/ports/spiderwalk-drill.repository.js'
import type { SpiderwalkDrill } from '../../domain/model/spiderwalk-drill.entity.js'
import {
  validateName,
  validateDefaultTechnique,
  validateSteps,
} from '../../domain/model/spiderwalk-drill.entity.js'

export class CreateSpiderwalkDrill {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(data: CreateSpiderwalkDrillData): Promise<SpiderwalkDrill> {
    validateName(data.name)
    validateDefaultTechnique(data.defaultTechnique)
    validateSteps(data.steps)
    return this.repo.create(data)
  }
}
