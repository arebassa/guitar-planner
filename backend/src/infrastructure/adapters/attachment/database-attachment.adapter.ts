import type { PrismaClient } from '@prisma/client'
import type {
  ExerciseAttachmentRepository,
  CreateAttachmentData,
} from '../../../domain/ports/exercise-attachment.repository.js'
import type { ExerciseAttachment } from '../../../domain/model/exercise-attachment.entity.js'

export class DatabaseAttachmentAdapter implements ExerciseAttachmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByExercise(exerciseId: string): Promise<ExerciseAttachment[]> {
    const rows = await this.prisma.exerciseAttachment.findMany({
      where: { exerciseId },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map(this.toEntity)
  }

  async findById(id: string): Promise<ExerciseAttachment | null> {
    const row = await this.prisma.exerciseAttachment.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async create(data: CreateAttachmentData): Promise<ExerciseAttachment> {
    const row = await this.prisma.exerciseAttachment.create({
      data: {
        id: data.id,
        exerciseId: data.exerciseId,
        filename: data.filename,
        filePath: data.filePath,
        mimeType: data.mimeType,
        size: data.size,
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.exerciseAttachment.delete({ where: { id } })
  }

  private toEntity(row: {
    id: string
    exerciseId: string
    filename: string
    filePath: string
    mimeType: string
    size: number
    createdAt: Date
  }): ExerciseAttachment {
    return {
      id: row.id,
      exerciseId: row.exerciseId,
      filename: row.filename,
      filePath: row.filePath,
      mimeType: row.mimeType,
      size: row.size,
      createdAt: row.createdAt,
    }
  }
}
