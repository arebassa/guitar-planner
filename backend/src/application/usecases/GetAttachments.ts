import type { ExerciseAttachmentRepository } from '../../domain/ports/exercise-attachment.repository.js'
import type { ExerciseAttachment } from '../../domain/model/exercise-attachment.entity.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'

export interface AttachmentDto extends ExerciseAttachment {
  readonly url: string
}

export class GetAttachments {
  constructor(
    private readonly repo: ExerciseAttachmentRepository,
    private readonly storage: FileStoragePort,
  ) {}

  async execute(exerciseId: string): Promise<AttachmentDto[]> {
    const attachments = await this.repo.findByExercise(exerciseId)
    return attachments.map((a) => ({ ...a, url: this.storage.buildPublicUrl(a.filePath) }))
  }
}
