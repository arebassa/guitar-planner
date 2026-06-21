import type { FastifyInstance } from 'fastify'
import type { UploadAttachment } from '../../../application/usecases/UploadAttachment.js'
import type { DeleteAttachment } from '../../../application/usecases/DeleteAttachment.js'
import type { GetAttachments } from '../../../application/usecases/GetAttachments.js'

export interface AttachmentUseCases {
  upload: UploadAttachment
  delete: DeleteAttachment
  getAll: GetAttachments
}

export function registerAttachmentRoutes(app: FastifyInstance, useCases: AttachmentUseCases): void {
  app.get<{ Params: { id: string } }>('/exercises/:id/attachments', async (request) => {
    return useCases.getAll.execute(request.params.id)
  })

  app.post<{ Params: { id: string } }>('/exercises/:id/attachments', async (request, reply) => {
    try {
      const data = await request.file()
      if (!data) {
        return reply.status(400).send({ error: 'No file provided' })
      }
      const buffer = await data.toBuffer()
      const attachment = await useCases.upload.execute({
        exerciseId: request.params.id,
        filename: data.filename,
        mimeType: data.mimetype,
        buffer,
      })
      return reply.status(201).send(attachment)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.delete<{ Params: { id: string; attachmentId: string } }>(
    '/exercises/:id/attachments/:attachmentId',
    async (request, reply) => {
      try {
        await useCases.delete.execute(request.params.attachmentId)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Delete failed'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
