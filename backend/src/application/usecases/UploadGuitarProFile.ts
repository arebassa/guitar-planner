import { extname } from 'path'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'

const ALLOWED_EXTENSIONS = new Set(['.gp', '.gp3', '.gp4', '.gp5', '.gpx'])
const MAX_SIZE_BYTES = 10 * 1024 * 1024

export interface UploadGuitarProFileInput {
  exerciseId: string
  filename: string
  mimeType: string
  buffer: Buffer
}

export interface UploadGuitarProFileResult {
  filePath: string
  originalFilename: string
}

export class UploadGuitarProFile {
  constructor(
    private readonly exerciseRepo: ExerciseRepository,
    private readonly storage: FileStoragePort,
  ) {}

  async execute(input: UploadGuitarProFileInput): Promise<UploadGuitarProFileResult> {
    const exercise = await this.exerciseRepo.findById(input.exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })
    if (exercise.type !== EXERCISE_TYPE.GUITAR_PRO) {
      throw Object.assign(new Error('Exercise is not a guitar_pro exercise'), { status: 422 })
    }

    const ext = extname(input.filename).toLowerCase()
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw Object.assign(
        new Error(
          `File type "${ext}" is not allowed. Expected one of: .gp, .gp3, .gp4, .gp5, .gpx`,
        ),
        { status: 422 },
      )
    }
    if (input.buffer.length > MAX_SIZE_BYTES) {
      throw Object.assign(new Error('File exceeds maximum size of 10MB'), { status: 422 })
    }

    const existingFilePath = exercise.payload['filePath']
    if (typeof existingFilePath === 'string' && existingFilePath) {
      await this.storage.delete(existingFilePath).catch(() => undefined)
    }

    const safe = input.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 255)
    const filePath = await this.storage.save(input.exerciseId, safe, input.buffer)
    return { filePath, originalFilename: input.filename }
  }
}
