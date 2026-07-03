import type {
  DegreesDrillRepository,
  CreateDegreesDrillData,
} from '../../domain/ports/degrees-drill.repository.js'
import type { DegreesDrill } from '../../domain/model/degrees-drill.entity.js'

export class CreateDegreesDrill {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(data: CreateDegreesDrillData): Promise<DegreesDrill> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateDegreesDrillData): void {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (!data.scaleId?.trim()) {
      throw Object.assign(new Error('scaleId is required'), { status: 422 })
    }
    if (
      !data.selectedDegrees?.length ||
      data.selectedDegrees.some((d) => !Number.isInteger(d) || d < 0)
    ) {
      throw Object.assign(
        new Error('selectedDegrees must be a non-empty array of non-negative integers'),
        { status: 422 },
      )
    }
    if (!Number.isInteger(data.sequenceLength) || data.sequenceLength < 2) {
      throw Object.assign(new Error('sequenceLength must be an integer of at least 2'), {
        status: 422,
      })
    }
    if (!['bpm', 'manual'].includes(data.advanceMode)) {
      throw Object.assign(new Error('advanceMode must be "bpm" or "manual"'), { status: 422 })
    }
    if (!Number.isInteger(data.beatsPerChord) || data.beatsPerChord < 1) {
      throw Object.assign(new Error('beatsPerChord must be an integer of at least 1'), {
        status: 422,
      })
    }
  }
}
