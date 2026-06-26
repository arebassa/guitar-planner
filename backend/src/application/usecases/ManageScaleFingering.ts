import type {
  ScaleRepository,
  CreateScaleFingeringData,
  UpdateScaleFingeringData,
} from '../../domain/ports/scale.repository.js'
import type { ScaleFingering } from '../../domain/model/scale.entity.js'

export class AddScaleFingering {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(scaleId: string, data: CreateScaleFingeringData): Promise<ScaleFingering> {
    const scale = await this.repo.findById(scaleId)
    if (!scale) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    this.validatePositions(data.positions)
    if (!data.label?.trim()) {
      throw Object.assign(new Error('Label is required'), { status: 422 })
    }
    if (data.startFret < 0 || data.startFret > 22) {
      throw Object.assign(new Error('startFret must be between 0 and 22'), { status: 422 })
    }
    const order = data.order ?? scale.fingerings.length + 1
    return this.repo.addFingering(scaleId, { ...data, order })
  }

  private validatePositions(positions: unknown): void {
    if (!Array.isArray(positions) || positions.length === 0) {
      throw Object.assign(new Error('positions must be a non-empty array'), { status: 422 })
    }
    const hasRoot = positions.some((p: { isRoot?: boolean }) => p.isRoot)
    if (!hasRoot) {
      throw Object.assign(new Error('At least one position must be marked as root'), {
        status: 422,
      })
    }
    for (const p of positions) {
      if (p.string < 1 || p.string > 6) {
        throw Object.assign(new Error('string must be between 1 and 6'), { status: 422 })
      }
      if (p.finger !== undefined && ![1, 2, 3, 4].includes(p.finger)) {
        throw Object.assign(new Error('finger must be 1, 2, 3, or 4'), { status: 422 })
      }
    }
  }
}

export class UpdateScaleFingering {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(
    scaleId: string,
    fingeringId: string,
    data: UpdateScaleFingeringData,
  ): Promise<ScaleFingering> {
    const scale = await this.repo.findById(scaleId)
    if (!scale) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    const exists = scale.fingerings.find((f) => f.id === fingeringId)
    if (!exists) {
      throw Object.assign(new Error('ScaleFingering not found'), { status: 404 })
    }
    if (data.positions !== undefined) {
      if (!Array.isArray(data.positions) || data.positions.length === 0) {
        throw Object.assign(new Error('positions must be a non-empty array'), { status: 422 })
      }
      const hasRoot = data.positions.some((p) => p.isRoot)
      if (!hasRoot) {
        throw Object.assign(new Error('At least one position must be marked as root'), {
          status: 422,
        })
      }
      for (const p of data.positions) {
        if (p.string < 1 || p.string > 6) {
          throw Object.assign(new Error('string must be between 1 and 6'), { status: 422 })
        }
      }
    }
    return this.repo.updateFingering(scaleId, fingeringId, data)
  }
}

export class DeleteScaleFingering {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(scaleId: string, fingeringId: string): Promise<void> {
    const scale = await this.repo.findById(scaleId)
    if (!scale) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    const exists = scale.fingerings.find((f) => f.id === fingeringId)
    if (!exists) {
      throw Object.assign(new Error('ScaleFingering not found'), { status: 404 })
    }
    await this.repo.deleteFingering(scaleId, fingeringId)
  }
}

export class ReorderScaleFingerings {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(scaleId: string, orderedIds: string[]): Promise<void> {
    const scale = await this.repo.findById(scaleId)
    if (!scale) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    const existingIds = new Set(scale.fingerings.map((f) => f.id))
    if (orderedIds.some((id) => !existingIds.has(id))) {
      throw Object.assign(new Error('orderedIds contains unknown fingering IDs'), { status: 422 })
    }
    await this.repo.reorderFingerings(scaleId, orderedIds)
  }
}
