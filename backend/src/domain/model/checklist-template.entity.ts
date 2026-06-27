export interface ChecklistTemplate {
  readonly id: string
  readonly name: string
  readonly description: string | null
  readonly tags: string[]
  readonly items: string[]
  readonly createdAt: Date
  readonly updatedAt: Date
}
