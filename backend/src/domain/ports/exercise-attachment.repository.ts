import type { ExerciseAttachment } from '../model/exercise-attachment.entity.js'

export interface CreateAttachmentData {
  id: string
  exerciseId: string
  filename: string
  filePath: string
  mimeType: string
  size: number
}

export interface ExerciseAttachmentRepository {
  findByExercise(exerciseId: string): Promise<ExerciseAttachment[]>
  findById(id: string): Promise<ExerciseAttachment | null>
  create(data: CreateAttachmentData): Promise<ExerciseAttachment>
  delete(id: string): Promise<void>
}
