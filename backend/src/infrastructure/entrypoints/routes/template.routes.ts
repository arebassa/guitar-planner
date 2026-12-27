import type { FastifyInstance } from 'fastify'
import type { CreateTemplate } from '../../../application/usecases/CreateTemplate.js'
import type { UpdateTemplate } from '../../../application/usecases/UpdateTemplate.js'
import type { ArchiveTemplate } from '../../../application/usecases/ArchiveTemplate.js'
import type { DeleteTemplate } from '../../../application/usecases/DeleteTemplate.js'
import type { DuplicateTemplate } from '../../../application/usecases/DuplicateTemplate.js'
import type { GetTemplates } from '../../../application/usecases/GetTemplates.js'
import type { GetTemplate } from '../../../application/usecases/GetTemplate.js'
import type { GetBlockWarnings } from '../../../application/usecases/GetBlockWarnings.js'
import type { CreateBlockInput } from '../../../application/usecases/CreateTemplate.js'

export interface TemplateUseCases {
  create: CreateTemplate
  update: UpdateTemplate
  archive: ArchiveTemplate
  delete: DeleteTemplate
  duplicate: DuplicateTemplate
  getAll: GetTemplates
  getOne: GetTemplate
  getBlockWarnings: GetBlockWarnings
}

export function registerTemplateRoutes(app: FastifyInstance, useCases: TemplateUseCases): void {
  app.post('/templates', async (request, reply) => {
    const body = request.body as Record<string, unknown>
    try {
      const template = await useCases.create.execute({
        source: body['source'] as string | undefined,
        name: body['name'] as string,
        description: body['description'] as string | undefined,
        totalDurationMinutes: body['totalDurationMinutes'] as number,
        restBetweenExercises: body['restBetweenExercises'] as boolean | undefined,
        restDurationSeconds: body['restDurationSeconds'] as number | undefined,
        longRestEveryNExercises: body['longRestEveryNExercises'] as number | undefined,
        longRestDurationSeconds: body['longRestDurationSeconds'] as number | undefined,
        preStartCountdownSeconds: body['preStartCountdownSeconds'] as number | undefined,
        blocks: (body['blocks'] as CreateBlockInput[]) ?? [],
      })
      return reply.status(201).send(template)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.get<{ Querystring: { archived?: string } }>('/templates', async (request) => {
    const { archived } = request.query
    return useCases.getAll.execute(archived === 'true')
  })

  app.get<{ Params: { id: string } }>('/templates/:id', async (request, reply) => {
    try {
      return await useCases.getOne.execute(request.params.id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.patch<{ Params: { id: string } }>('/templates/:id', async (request, reply) => {
    const body = request.body as Record<string, unknown>
    try {
      return await useCases.update.execute(request.params.id, {
        name: body['name'] as string | undefined,
        description: body['description'] as string | undefined,
        totalDurationMinutes: body['totalDurationMinutes'] as number | undefined,
        restBetweenExercises: body['restBetweenExercises'] as boolean | undefined,
        restDurationSeconds: body['restDurationSeconds'] as number | undefined,
        longRestEveryNExercises: body['longRestEveryNExercises'] as number | undefined,
        longRestDurationSeconds: body['longRestDurationSeconds'] as number | undefined,
        preStartCountdownSeconds: body['preStartCountdownSeconds'] as number | undefined,
        blocks: body['blocks'] as CreateBlockInput[] | undefined,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/templates/:id/archive', async (request, reply) => {
    try {
      return await useCases.archive.execute(request.params.id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.delete<{ Params: { id: string } }>('/templates/:id', async (request, reply) => {
    try {
      await useCases.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/templates/:id/duplicate', async (request, reply) => {
    try {
      const copy = await useCases.duplicate.execute(request.params.id)
      return reply.status(201).send(copy)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.get<{ Params: { id: string } }>('/templates/:id/block-warnings', async (request, reply) => {
    try {
      return await useCases.getBlockWarnings.execute(request.params.id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })
}
