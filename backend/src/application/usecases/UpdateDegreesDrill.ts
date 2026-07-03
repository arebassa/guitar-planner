import type {
  DegreesDrillRepository,
  UpdateDegreesDrillData,
} from '../../domain/ports/degrees-drill.repository.js'
import type { DegreesDrill } from '../../domain/model/degrees-drill.entity.js'

export class UpdateDegreesDrill {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(id: string, data: UpdateDegreesDrillData): Promise<DegreesDrill> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Degrees drill not found'), { status: 404 })
    }
    this.validate(data)
    return this.repo.update(id, data)
  }

  private validate(data: UpdateDegreesDrillData): void {
    if (data.name !== undefined && !data.name.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (data.scaleId !== undefined && !data.scaleId.trim()) {
      throw Object.assign(new Error('scaleId is required'), { status: 422 })
    }
    if (
      data.selectedDegrees !== undefined &&
      (!data.selectedDegrees.length ||
        data.selectedDegrees.some((d) => !Number.isInteger(d) || d < 0))
    ) {
      throw Object.assign(
        new Error('selectedDegrees must be a non-empty array of non-negative integers'),
        { status: 422 },
      )
    }
    if (
      data.sequenceLength !== undefined &&
      (!Number.isInteger(data.sequenceLength) || data.sequenceLength < 2)
    ) {
      throw Object.assign(new Error('sequenceLength must be an integer of at least 2'), {
        status: 422,
      })
    }
    if (data.advanceMode !== undefined && !['bpm', 'manual'].includes(data.advanceMode)) {
      throw Object.assign(new Error('advanceMode must be "bpm" or "manual"'), { status: 422 })
    }
    if (
      data.beatsPerChord !== undefined &&
      (!Number.isInteger(data.beatsPerChord) || data.beatsPerChord < 1)
    ) {
      throw Object.assign(new Error('beatsPerChord must be an integer of at least 1'), {
        status: 422,
      })
    }
  }
}
