import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type {
  StrummingPatternRepository,
  UpdateStrummingPatternData,
} from '../../domain/ports/strumming-pattern.repository.js'
import type { StrummingPattern } from '../../domain/model/strumming-pattern.entity.js'

export class UpdateStrummingPattern {
  constructor(
    private readonly repo: StrummingPatternRepository,
    private readonly exerciseRepo?: ExerciseRepository,
    private readonly variationRepo?: VariationRepository,
  ) {}

  async execute(id: string, data: UpdateStrummingPatternData): Promise<StrummingPattern> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Strumming pattern not found'), { status: 404 })
    }
    // Chord progressions need their base and alternate patterns in one time signature.
    if (data.timeSignature && data.timeSignature !== existing.timeSignature) {
      const inUse =
        (await this.exerciseRepo?.hasActiveChordProgressionReferencingPattern(id)) ||
        (await this.variationRepo?.usesStrummingPattern(id, 'chord_progression'))
      if (inUse) {
        throw Object.assign(
          new Error('Cannot change the time signature: used by chord progression exercises'),
          { status: 409 },
        )
      }
    }
    return this.repo.update(id, data)
  }
}
