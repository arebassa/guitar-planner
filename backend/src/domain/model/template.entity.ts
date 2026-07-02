export type BlockMode = 'category' | 'pinned'

export interface Block {
  readonly id: string
  readonly templateId: string
  readonly mode: BlockMode
  readonly categoryId: string | null
  readonly categoryName: string | null
  readonly exerciseId: string | null
  readonly exerciseName: string | null
  readonly durationPercent: number
  readonly minExercises: number
  readonly maxExercises: number
  readonly inheritSubcategories: boolean
  readonly order: number
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface PracticeTemplate {
  readonly id: string
  readonly name: string
  readonly description: string | null
  readonly totalDurationMinutes: number
  readonly restBetweenExercises: boolean
  readonly restDurationSeconds: number
  readonly longRestEveryNExercises: number | null
  readonly archived: boolean
  readonly blocks: Block[]
  readonly createdAt: Date
  readonly updatedAt: Date
}

/**
 * Warning surfaced by `GET /templates/:id/block-warnings`:
 * - `category`: a category block has fewer eligible exercises than `minExercises`.
 * - `pinned`: a pinned block's Exercise is archived or temporarily blocked, so it
 *   will be skipped at generation time (ADR-0035).
 */
export type BlockWarning =
  | {
      readonly kind: 'category'
      readonly blockId: string
      readonly categoryId: string
      readonly categoryName: string
      readonly minExercises: number
      readonly eligibleCount: number
    }
  | {
      readonly kind: 'pinned'
      readonly blockId: string
      readonly exerciseId: string
      readonly exerciseName: string
      readonly reason: 'archived' | 'temporarily_blocked'
    }

export function validateTemplate(name: string): void {
  if (!name.trim()) throw new Error('Template name cannot be empty')
}

export function validateBlocks(
  blocks: {
    durationPercent: number
    mode?: BlockMode
    categoryId?: string | null
    exerciseId?: string | null
  }[],
): void {
  if (blocks.length === 0) {
    throw Object.assign(new Error('Template must have at least one block'), { status: 422 })
  }
  const sum = blocks.reduce((acc, b) => acc + b.durationPercent, 0)
  if (Math.round(sum * 100) !== 10000) {
    throw Object.assign(
      new Error(`Block percentages must sum to 100, got ${Number(sum.toFixed(2))}`),
      { status: 422 },
    )
  }
  for (const b of blocks) {
    const mode = b.mode ?? 'category'
    if (mode === 'category' && !b.categoryId) {
      throw Object.assign(new Error('A category block requires a categoryId'), { status: 422 })
    }
    if (mode === 'pinned' && !b.exerciseId) {
      throw Object.assign(new Error('A pinned block requires an exerciseId'), { status: 422 })
    }
  }
}
