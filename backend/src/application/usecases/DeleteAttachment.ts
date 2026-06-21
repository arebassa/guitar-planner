import type { ExerciseAttachmentRepository } from '../../domain/ports/exercise-attachment.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'

export class DeleteAttachment {
  constructor(
    private readonly repo: ExerciseAttachmentRepository,
    private readonly storage: FileStoragePort,
  ) {}

  async execute(attachmentId: string): Promise<void> {
    const attachment = await this.repo.findById(attachmentId)
    if (!attachment) {
      const err = new Error('Attachment not found')
      ;(err as { status?: number }).status = 404
      throw err
    }

    await this.storage.delete(attachment.filePath)
    await this.repo.delete(attachmentId)
  }
}
