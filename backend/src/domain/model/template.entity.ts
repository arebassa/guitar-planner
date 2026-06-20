export interface Block {
  readonly id: string
  readonly templateId: string
  readonly categoryId: string
  readonly categoryName: string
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

export interface BlockWarning {
  readonly blockId: string
  readonly categoryId: string
  readonly categoryName: string
  readonly minExercises: number
  readonly eligibleCount: number
}

export function validateTemplate(name: string): void {
  if (!name.trim()) throw new Error('Template name cannot be empty')
}

export function validateBlocks(blocks: { durationPercent: number }[]): void {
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
}
