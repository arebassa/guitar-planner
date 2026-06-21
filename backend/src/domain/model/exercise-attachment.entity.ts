export interface ExerciseAttachment {
  readonly id: string
  readonly exerciseId: string
  readonly filename: string
  readonly filePath: string
  readonly mimeType: string
  readonly size: number
  readonly createdAt: Date
}
