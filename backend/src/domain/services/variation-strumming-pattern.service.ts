import type { ExerciseRepository } from '../ports/exercise.repository.js'
import type { StrummingPatternRepository } from '../ports/strumming-pattern.repository.js'

export function strummingPatternIdOf(payload: Record<string, unknown> | undefined): string | null {
  const id = payload?.['strummingPatternId']
  return typeof id === 'string' && id ? id : null
}

/** A Variation may only override the pattern of a `strumming` Exercise, with an
 *  existing library pattern (ADR-0076). Absent or `null` means "inherit". */
export async function validateVariationStrummingPattern(
  payload: Record<string, unknown> | undefined,
  exerciseId: string,
  exerciseRepo: ExerciseRepository,
  patternRepo: StrummingPatternRepository,
): Promise<void> {
  const raw = payload?.['strummingPatternId']
  if (raw === undefined || raw === null) return

  const exercise = await exerciseRepo.findById(exerciseId)
  if (exercise?.type !== 'strumming') {
    throw Object.assign(new Error('Only a strumming Exercise Variation can set a pattern'), {
      status: 422,
    })
  }
  const id = strummingPatternIdOf(payload)
  if (!id || !(await patternRepo.findById(id))) {
    throw Object.assign(new Error('strummingPatternId does not match a Strumming Pattern'), {
      status: 422,
    })
  }
}
