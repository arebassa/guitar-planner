import { randomUUID } from 'crypto'
import type { ExerciseAttachmentRepository } from '../../domain/ports/exercise-attachment.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import type { AttachmentDto } from './GetAttachments.js'

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
])

export interface UploadAttachmentInput {
  exerciseId: string
  filename: string
  mimeType: string
  buffer: Buffer
}

export class UploadAttachment {
  private readonly maxSizeBytes: number

  constructor(
    private readonly attachmentRepo: ExerciseAttachmentRepository,
    private readonly exerciseRepo: ExerciseRepository,
    private readonly storage: FileStoragePort,
    maxSizeMb = 10,
  ) {
    this.maxSizeBytes = maxSizeMb * 1024 * 1024
  }

  async execute(input: UploadAttachmentInput): Promise<AttachmentDto> {
    const exercise = await this.exerciseRepo.findById(input.exerciseId)
    if (!exercise) {
      const err = new Error('Exercise not found')
      ;(err as { status?: number }).status = 404
      throw err
    }

    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      const err = new Error(`File type "${input.mimeType}" is not allowed`)
      ;(err as { status?: number }).status = 422
      throw err
    }

    if (input.buffer.length > this.maxSizeBytes) {
      const err = new Error(`File exceeds maximum size of ${this.maxSizeBytes / 1024 / 1024}MB`)
      ;(err as { status?: number }).status = 422
      throw err
    }

    const safeFilename = sanitizeFilename(input.filename)
    const filePath = await this.storage.save(input.exerciseId, safeFilename, input.buffer)

    const attachment = await this.attachmentRepo.create({
      id: randomUUID(),
      exerciseId: input.exerciseId,
      filename: safeFilename,
      filePath,
      mimeType: input.mimeType,
      size: input.buffer.length,
    })

    return { ...attachment, url: this.storage.buildPublicUrl(filePath) }
  }
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 255)
}
