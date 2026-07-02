import type {
  SweepDrillRepository,
  CreateSweepDrillData,
} from '../../domain/ports/sweep-drill.repository.js'
import type { SweepDrill } from '../../domain/model/sweep-drill.entity.js'
import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'

export class CreateSweepDrill {
  constructor(private readonly repo: SweepDrillRepository) {}

  async execute(data: CreateSweepDrillData): Promise<SweepDrill> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateSweepDrillData): void {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (data.fretFrom < 0 || data.fretFrom > 22 || data.fretTo < 0 || data.fretTo > 22) {
      throw Object.assign(new Error('Fret values must be between 0 and 22'), { status: 422 })
    }
    if (data.fretTo <= data.fretFrom) {
      throw Object.assign(new Error('fretTo must be greater than fretFrom'), { status: 422 })
    }
    if (!data.strings?.length || data.strings.some((s) => s < 1 || s > 6)) {
      throw Object.assign(new Error('strings must be a non-empty array of values 1–6'), {
        status: 422,
      })
    }
    if (
      !data.allowedNotes?.length ||
      data.allowedNotes.some((n) => !(CHROMATIC_NOTES as readonly string[]).includes(n))
    ) {
      throw Object.assign(new Error('allowedNotes must be a non-empty array of chromatic notes'), {
        status: 422,
      })
    }
    if (
      data.noteCount !== null &&
      data.noteCount !== undefined &&
      (data.noteCount < 1 || !Number.isInteger(data.noteCount))
    ) {
      throw Object.assign(new Error('noteCount must be a positive integer or null'), {
        status: 422,
      })
    }
    if (!['free', 'countdown'].includes(data.timer?.mode)) {
      throw Object.assign(new Error('Invalid timer mode'), { status: 422 })
    }
    if (
      data.timer.mode === 'countdown' &&
      (data.timer.seconds < 1 || !Number.isInteger(data.timer.seconds))
    ) {
      throw Object.assign(new Error('countdown seconds must be a positive integer'), {
        status: 422,
      })
    }
  }
}
