import type {
  TriadShapeDrillRepository,
  UpdateTriadShapeDrillData,
} from '../../domain/ports/triad-shape-drill.repository.js'
import type { TriadShapeDrill } from '../../domain/model/triad-shape-drill.entity.js'
import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'
import {
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  TRIAD_INVERSIONS,
} from '../../domain/model/triad-shape.entity.js'

export class UpdateTriadShapeDrill {
  constructor(private readonly repo: TriadShapeDrillRepository) {}

  async execute(id: string, data: UpdateTriadShapeDrillData): Promise<TriadShapeDrill> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Triad shape drill not found'), { status: 404 })
    }
    this.validate(data)
    return this.repo.update(id, data)
  }

  private validate(data: UpdateTriadShapeDrillData): void {
    if (data.name !== undefined && !data.name.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (data.fretFrom !== undefined || data.fretTo !== undefined) {
      const from = data.fretFrom ?? 0
      const to = data.fretTo ?? 12
      if (from < 0 || from > 22 || to < 0 || to > 22) {
        throw Object.assign(new Error('Fret values must be between 0 and 22'), { status: 422 })
      }
      if (to <= from) {
        throw Object.assign(new Error('fretTo must be greater than fretFrom'), { status: 422 })
      }
    }
    if (
      data.roots !== undefined &&
      (!data.roots.length ||
        data.roots.some((r) => !(CHROMATIC_NOTES as readonly string[]).includes(r)))
    ) {
      throw Object.assign(new Error('roots must be a non-empty array of chromatic notes'), {
        status: 422,
      })
    }
    if (
      data.qualities !== undefined &&
      (!data.qualities.length ||
        data.qualities.some((q) => !(TRIAD_QUALITIES as readonly string[]).includes(q)))
    ) {
      throw Object.assign(new Error('qualities must be a non-empty array of triad qualities'), {
        status: 422,
      })
    }
    if (
      data.stringSets !== undefined &&
      (!data.stringSets.length ||
        data.stringSets.some((s) => !(TRIAD_STRING_SETS as readonly string[]).includes(s)))
    ) {
      throw Object.assign(new Error('stringSets must be a non-empty array of string sets'), {
        status: 422,
      })
    }
    if (
      data.inversions !== undefined &&
      (!data.inversions.length ||
        data.inversions.some((i) => !(TRIAD_INVERSIONS as readonly string[]).includes(i)))
    ) {
      throw Object.assign(new Error('inversions must be a non-empty array of inversions'), {
        status: 422,
      })
    }
    if (data.timer !== undefined && !['free', 'countdown', 'metronome'].includes(data.timer.mode)) {
      throw Object.assign(new Error('Invalid timer mode'), { status: 422 })
    }
    if (
      data.sequenceLength !== undefined &&
      (!Number.isInteger(data.sequenceLength) || data.sequenceLength < 2)
    ) {
      throw Object.assign(new Error('sequenceLength must be an integer of at least 2'), {
        status: 422,
      })
    }
    if (
      data.beatsPerShape !== undefined &&
      (!Number.isInteger(data.beatsPerShape) || data.beatsPerShape < 1)
    ) {
      throw Object.assign(new Error('beatsPerShape must be an integer of at least 1'), {
        status: 422,
      })
    }
  }
}
