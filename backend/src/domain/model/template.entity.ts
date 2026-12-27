import type { ContentSource } from './content-source.js'
export type BlockMode = 'category' | 'pinned'
export type BlockDurationMode = 'percent' | 'fixed'

export interface Block {
  readonly id: string
  readonly templateId: string
  readonly mode: BlockMode
  readonly categoryId: string | null
  readonly categoryName: string | null
  readonly exerciseId: string | null
  readonly exerciseName: string | null
  readonly variationId: string | null
  readonly variationName: string | null
  readonly durationMode: BlockDurationMode
  readonly durationPercent: number | null
  readonly durationSeconds: number | null
  readonly minExercises: number
  readonly maxExercises: number
  readonly inheritSubcategories: boolean
  readonly order: number
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface PracticeTemplate {
  readonly id: string
  readonly source: ContentSource
  readonly name: string
  readonly description: string | null
  readonly totalDurationMinutes: number
  readonly restBetweenExercises: boolean
  readonly restDurationSeconds: number
  readonly longRestEveryNExercises: number | null
  readonly longRestDurationSeconds: number | null
  readonly preStartCountdownSeconds: number
  readonly archived: boolean
  readonly blocks: Block[]
  readonly createdAt: Date
  readonly updatedAt: Date
}

/**
 * Warning surfaced by `GET /templates/:id/block-warnings`:
 * - `category`: a category block has fewer eligible exercises than `minExercises`,
 *   or none, in which case it will be skipped at generation time.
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
      readonly reason: 'archived' | 'temporarily_blocked' | 'variation_unavailable'
    }

export function validateTemplate(name: string): void {
  if (!name.trim()) throw new Error('Template name cannot be empty')
}

export function validatePreStartCountdownSeconds(seconds: number): void {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 10) {
    throw Object.assign(new Error('preStartCountdownSeconds must be an integer between 0 and 10'), {
      status: 422,
    })
  }
}

export function validateBlocks(
  blocks: {
    durationMode?: BlockDurationMode
    durationPercent?: number | null
    durationSeconds?: number | null
    mode?: BlockMode
    categoryId?: string | null
    exerciseId?: string | null
    variationId?: string | null
  }[],
  totalDurationMinutes?: number | null,
): void {
  if (blocks.length === 0) {
    throw Object.assign(new Error('Template must have at least one block'), { status: 422 })
  }
  const totalSeconds = (totalDurationMinutes ?? 0) * 60
  const sum = blocks.reduce((acc, b) => {
    const durationMode = b.durationMode ?? 'percent'
    if (durationMode === 'fixed') {
      return acc + (totalSeconds > 0 ? ((b.durationSeconds ?? 0) / totalSeconds) * 100 : 0)
    }
    return acc + (b.durationPercent ?? 0)
  }, 0)
  const allFixed = blocks.every((b) => (b.durationMode ?? 'percent') === 'fixed')
  const fixedSeconds = blocks.reduce((acc, b) => acc + (b.durationSeconds ?? 0), 0)
  if (totalSeconds > 0 && Math.round(sum * 100) !== 10000) {
    throw Object.assign(
      new Error(`Block percentages must sum to 100, got ${Number(sum.toFixed(2))}`),
      { status: 422 },
    )
  }
  if (totalSeconds <= 0 && (!allFixed || fixedSeconds <= 0)) {
    throw Object.assign(new Error('Blocks without a total duration must all have fixed duration'), {
      status: 422,
    })
  }
  for (const b of blocks) {
    const mode = b.mode ?? 'category'
    const durationMode = b.durationMode ?? 'percent'
    if (mode === 'category' && !b.categoryId) {
      throw Object.assign(new Error('A category block requires a categoryId'), { status: 422 })
    }
    if (mode === 'pinned' && !b.exerciseId) {
      throw Object.assign(new Error('A pinned block requires an exerciseId'), { status: 422 })
    }
    if (mode !== 'pinned' && b.variationId) {
      throw Object.assign(new Error('Only a pinned block can have a variationId'), { status: 422 })
    }
    if (durationMode === 'percent' && (b.durationPercent ?? 0) <= 0) {
      throw Object.assign(new Error('A percent block requires durationPercent'), { status: 422 })
    }
    if (durationMode === 'fixed' && (b.durationSeconds ?? 0) <= 0) {
      throw Object.assign(new Error('A fixed block requires durationSeconds'), { status: 422 })
    }
  }
}
