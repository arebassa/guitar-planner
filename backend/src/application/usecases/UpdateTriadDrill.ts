import type {
  TriadDrillRepository,
  UpdateTriadDrillData,
} from '../../domain/ports/triad-drill.repository.js'
import type { TriadDrill } from '../../domain/model/triad-drill.entity.js'
import { TRIAD_STRING_SETS, TRIAD_INVERSIONS } from '../../domain/model/triad-shape.entity.js'

export class UpdateTriadDrill {
  constructor(private readonly repo: TriadDrillRepository) {}

  async execute(id: string, data: UpdateTriadDrillData): Promise<TriadDrill> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Triad drill not found'), { status: 404 })
    }
    this.validate(existing, data)
    return this.repo.update(id, data)
  }

  private validate(existing: TriadDrill, data: UpdateTriadDrillData): void {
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
      data.stringSets !== undefined &&
      (!data.stringSets.length ||
        data.stringSets.some((s) => !(TRIAD_STRING_SETS as readonly string[]).includes(s)))
    ) {
      throw Object.assign(new Error('stringSets must be a non-empty array of string sets'), {
        status: 422,
      })
    }
    if (
      data.inversionMode !== undefined &&
      !['fixed', 'all_three', 'closest'].includes(data.inversionMode)
    ) {
      throw Object.assign(new Error('inversionMode must be "fixed", "all_three" or "closest"'), {
        status: 422,
      })
    }
    const effectiveMode = data.inversionMode ?? existing.inversionMode
    const effectiveInversion = data.inversion !== undefined ? data.inversion : existing.inversion
    if (effectiveMode === 'fixed') {
      if (
        !effectiveInversion ||
        !(TRIAD_INVERSIONS as readonly string[]).includes(effectiveInversion)
      ) {
        throw Object.assign(new Error('inversion is required when inversionMode is "fixed"'), {
          status: 422,
        })
      }
    } else if (effectiveInversion !== null) {
      throw Object.assign(new Error('inversion must be null when inversionMode is not "fixed"'), {
        status: 422,
      })
    }
    if (data.fretFrom !== undefined || data.fretTo !== undefined) {
      const from = data.fretFrom ?? existing.fretFrom
      const to = data.fretTo ?? existing.fretTo
      if (from < 0 || from > 22 || to < 0 || to > 22) {
        throw Object.assign(new Error('Fret values must be between 0 and 22'), { status: 422 })
      }
      if (to <= from) {
        throw Object.assign(new Error('fretTo must be greater than fretFrom'), { status: 422 })
      }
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
