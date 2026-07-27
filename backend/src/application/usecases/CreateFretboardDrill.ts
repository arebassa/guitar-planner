import type {
  FretboardDrillRepository,
  CreateFretboardDrillData,
} from '../../domain/ports/fretboard-drill.repository.js'
import type { FretboardDrill } from '../../domain/model/fretboard-drill.entity.js'
import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'

export class CreateFretboardDrill {
  constructor(private readonly repo: FretboardDrillRepository) {}

  async execute(data: CreateFretboardDrillData): Promise<FretboardDrill> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateFretboardDrillData): void {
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
    if (!['free', 'countdown', 'beat_pulse'].includes(data.timer?.mode)) {
      throw Object.assign(new Error('Invalid timer mode'), { status: 422 })
    }
    if (!['pool_only', 'all_chromatic', 'multiple_choice'].includes(data.answerMode?.mode)) {
      throw Object.assign(new Error('Invalid answerMode'), { status: 422 })
    }
    if (!['auto_advance', 'manual_advance', 'block_until_correct'].includes(data.onWrongAnswer)) {
      throw Object.assign(new Error('Invalid onWrongAnswer value'), { status: 422 })
    }
  }
}
