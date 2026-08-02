import type {
  TriadShapeDrillRepository,
  CreateTriadShapeDrillData,
} from '../../domain/ports/triad-shape-drill.repository.js'
import type { TriadShapeDrill } from '../../domain/model/triad-shape-drill.entity.js'
import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'
import {
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  TRIAD_INVERSIONS,
} from '../../domain/model/triad-shape.entity.js'

export class CreateTriadShapeDrill {
  constructor(private readonly repo: TriadShapeDrillRepository) {}

  async execute(data: CreateTriadShapeDrillData): Promise<TriadShapeDrill> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateTriadShapeDrillData): void {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (data.fretFrom < 0 || data.fretFrom > 22 || data.fretTo < 0 || data.fretTo > 22) {
      throw Object.assign(new Error('Fret values must be between 0 and 22'), { status: 422 })
    }
    if (data.fretTo <= data.fretFrom) {
      throw Object.assign(new Error('fretTo must be greater than fretFrom'), { status: 422 })
    }
    if (
      !data.roots?.length ||
      data.roots.some((r) => !(CHROMATIC_NOTES as readonly string[]).includes(r))
    ) {
      throw Object.assign(new Error('roots must be a non-empty array of chromatic notes'), {
        status: 422,
      })
    }
    if (
      !data.qualities?.length ||
      data.qualities.some((q) => !(TRIAD_QUALITIES as readonly string[]).includes(q))
    ) {
      throw Object.assign(new Error('qualities must be a non-empty array of triad qualities'), {
        status: 422,
      })
    }
    if (
      !data.stringSets?.length ||
      data.stringSets.some((s) => !(TRIAD_STRING_SETS as readonly string[]).includes(s))
    ) {
      throw Object.assign(new Error('stringSets must be a non-empty array of string sets'), {
        status: 422,
      })
    }
    if (
      !data.inversions?.length ||
      data.inversions.some((i) => !(TRIAD_INVERSIONS as readonly string[]).includes(i))
    ) {
      throw Object.assign(new Error('inversions must be a non-empty array of inversions'), {
        status: 422,
      })
    }
    if (!['free', 'countdown', 'metronome'].includes(data.timer?.mode)) {
      throw Object.assign(new Error('Invalid timer mode'), { status: 422 })
    }
    if (!Number.isInteger(data.sequenceLength) || data.sequenceLength < 2) {
      throw Object.assign(new Error('sequenceLength must be an integer of at least 2'), {
        status: 422,
      })
    }
    if (!Number.isInteger(data.beatsPerShape) || data.beatsPerShape < 1) {
      throw Object.assign(new Error('beatsPerShape must be an integer of at least 1'), {
        status: 422,
      })
    }
  }
}
