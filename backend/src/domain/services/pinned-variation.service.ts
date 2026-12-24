import type { VariationRepository } from '../ports/variation.repository.js'
import type { Variation } from '../model/variation.entity.js'

/** Whether a pinned block of `exerciseId` may use this Variation (ADR-0075). */
export function isPinnableVariation(
  variation: Pick<Variation, 'exerciseId' | 'state' | 'archived'> | null,
  exerciseId: string,
): boolean {
  return (
    variation !== null &&
    variation.exerciseId === exerciseId &&
    variation.state === 'accepted' &&
    !variation.archived
  )
}

export async function validatePinnedVariations(
  blocks: { exerciseId?: string | null; variationId?: string | null }[],
  variationRepo: VariationRepository,
): Promise<void> {
  for (const block of blocks) {
    if (!block.variationId) continue
    const variation = await variationRepo.findById(block.variationId)
    if (!isPinnableVariation(variation, block.exerciseId ?? '')) {
      throw Object.assign(
        new Error(
          "variationId must be an accepted, non-archived Variation of the block's Exercise",
        ),
        { status: 422 },
      )
    }
  }
}
