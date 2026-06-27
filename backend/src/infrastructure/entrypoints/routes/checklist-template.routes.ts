import type { FastifyInstance } from 'fastify'
import type { CreateChecklistTemplate } from '../../../application/usecases/CreateChecklistTemplate.js'
import type { UpdateChecklistTemplate } from '../../../application/usecases/UpdateChecklistTemplate.js'
import type { DeleteChecklistTemplate } from '../../../application/usecases/DeleteChecklistTemplate.js'
import type { GetChecklistTemplates } from '../../../application/usecases/GetChecklistTemplates.js'
import type { GetChecklistTemplate } from '../../../application/usecases/GetChecklistTemplate.js'
import type { GetChecklistTemplateTags } from '../../../application/usecases/GetChecklistTemplateTags.js'
import type {
  CreateChecklistTemplateData,
  UpdateChecklistTemplateData,
} from '../../../domain/ports/checklist-template.repository.js'

export interface ChecklistTemplateUseCases {
  create: CreateChecklistTemplate
  update: UpdateChecklistTemplate
  delete: DeleteChecklistTemplate
  getAll: GetChecklistTemplates
  getOne: GetChecklistTemplate
  getTags: GetChecklistTemplateTags
}

export function registerChecklistTemplateRoutes(
  app: FastifyInstance,
  useCases: ChecklistTemplateUseCases,
): void {
  app.get<{ Querystring: { q?: string; tag?: string } }>(
    '/library/checklist-templates',
    async (request, reply) => {
      const { q, tag } = request.query
      const templates = await useCases.getAll.execute(q, tag)
      return reply.send(templates)
    },
  )

  app.get('/library/checklist-templates/tags', async (_request, reply) => {
    const tags = await useCases.getTags.execute()
    return reply.send(tags)
  })

  app.get<{ Params: { id: string } }>(
    '/library/checklist-templates/:id',
    async (request, reply) => {
      try {
        const template = await useCases.getOne.execute(request.params.id)
        return reply.send(template)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.post<{ Body: CreateChecklistTemplateData }>(
    '/library/checklist-templates',
    async (request, reply) => {
      try {
        const template = await useCases.create.execute(request.body)
        return reply.status(201).send(template)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.put<{ Params: { id: string }; Body: UpdateChecklistTemplateData }>(
    '/library/checklist-templates/:id',
    async (request, reply) => {
      try {
        const template = await useCases.update.execute(request.params.id, request.body)
        return reply.send(template)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/library/checklist-templates/:id',
    async (request, reply) => {
      try {
        await useCases.delete.execute(request.params.id)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
