import type {
  TriadDrillRepository,
  CreateTriadDrillData,
} from '../../domain/ports/triad-drill.repository.js'
import type { TriadDrill } from '../../domain/model/triad-drill.entity.js'
import { TRIAD_STRING_SETS, TRIAD_INVERSIONS } from '../../domain/model/triad-shape.entity.js'

export class CreateTriadDrill {
  constructor(private readonly repo: TriadDrillRepository) {}

  async execute(data: CreateTriadDrillData): Promise<TriadDrill> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateTriadDrillData): void {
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
    if (
      !data.stringSets?.length ||
      data.stringSets.some((s) => !(TRIAD_STRING_SETS as readonly string[]).includes(s))
    ) {
      throw Object.assign(new Error('stringSets must be a non-empty array of string sets'), {
        status: 422,
      })
    }
    if (!['fixed', 'all_three', 'closest'].includes(data.inversionMode)) {
      throw Object.assign(new Error('inversionMode must be "fixed", "all_three" or "closest"'), {
        status: 422,
      })
    }
    if (data.inversionMode === 'fixed') {
      if (!data.inversion || !(TRIAD_INVERSIONS as readonly string[]).includes(data.inversion)) {
        throw Object.assign(new Error('inversion is required when inversionMode is "fixed"'), {
          status: 422,
        })
      }
    } else if (data.inversion !== null && data.inversion !== undefined) {
      throw Object.assign(new Error('inversion must be null when inversionMode is not "fixed"'), {
        status: 422,
      })
    }
    if (data.fretFrom < 0 || data.fretFrom > 22 || data.fretTo < 0 || data.fretTo > 22) {
      throw Object.assign(new Error('Fret values must be between 0 and 22'), { status: 422 })
    }
    if (data.fretTo <= data.fretFrom) {
      throw Object.assign(new Error('fretTo must be greater than fretFrom'), { status: 422 })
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
