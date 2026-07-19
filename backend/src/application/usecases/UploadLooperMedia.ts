import { extname } from 'path'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'

const ALLOWED_EXTENSIONS: Record<'audio' | 'video', ReadonlySet<string>> = {
  audio: new Set(['.mp3', '.wav', '.m4a']),
  video: new Set(['.mp4', '.mov', '.webm']),
}
// Deliberately the same global limit as every other upload in the app
// (attachments, book covers, Guitar Pro files) — not raised for Looper.
// A player wanting larger local video should use the `external_url` origin
// instead, pointing at their own server (no size limit from this app). See
// ADR-0051 decision 3.
const MAX_SIZE_BYTES = 10 * 1024 * 1024

export interface UploadLooperMediaInput {
  exerciseId: string
  mediaKind: 'audio' | 'video'
  filename: string
  mimeType: string
  buffer: Buffer
}

export interface UploadLooperMediaResult {
  filePath: string
  originalFilename: string
}

export class UploadLooperMedia {
  constructor(
    private readonly exerciseRepo: ExerciseRepository,
    private readonly storage: FileStoragePort,
  ) {}

  async execute(input: UploadLooperMediaInput): Promise<UploadLooperMediaResult> {
    const exercise = await this.exerciseRepo.findById(input.exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })
    if (exercise.type !== EXERCISE_TYPE.LOOPER) {
      throw Object.assign(new Error('Exercise is not a looper exercise'), { status: 422 })
    }

    const allowed = ALLOWED_EXTENSIONS[input.mediaKind]
    const ext = extname(input.filename).toLowerCase()
    if (!allowed.has(ext)) {
      throw Object.assign(
        new Error(`File type "${ext}" is not allowed. Expected one of: ${[...allowed].join(', ')}`),
        { status: 422 },
      )
    }
    if (input.buffer.length > MAX_SIZE_BYTES) {
      throw Object.assign(new Error('File exceeds maximum size of 10MB'), { status: 422 })
    }

    const mediaSource = exercise.payload['mediaSource'] as Record<string, unknown> | undefined
    const existingFilePath = mediaSource?.['filePath']
    if (typeof existingFilePath === 'string' && existingFilePath) {
      await this.storage.delete(existingFilePath).catch(() => undefined)
    }

    const safe = input.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 255)
    const filePath = await this.storage.save(input.exerciseId, safe, input.buffer)
    return { filePath, originalFilename: input.filename }
  }
}
