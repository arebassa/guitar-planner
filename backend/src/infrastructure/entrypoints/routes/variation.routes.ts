import { fieldDetail } from '../field-detail.js'
import type { FastifyInstance } from 'fastify'
import type { CreateVariation } from '../../../application/usecases/CreateVariation.js'
import type { UpdateVariation } from '../../../application/usecases/UpdateVariation.js'
import type { ArchiveVariation } from '../../../application/usecases/ArchiveVariation.js'
import type { DeleteVariation } from '../../../application/usecases/DeleteVariation.js'
import type { GetVariations } from '../../../application/usecases/GetVariations.js'
import type { GetVariation } from '../../../application/usecases/GetVariation.js'

export interface VariationUseCases {
  create: CreateVariation
  update: UpdateVariation
  archive: ArchiveVariation
  delete: DeleteVariation
  getAll: GetVariations
  getOne: GetVariation
}

export function registerVariationRoutes(app: FastifyInstance, useCases: VariationUseCases): void {
  app.post<{ Params: { exerciseId: string } }>(
    '/exercises/:exerciseId/variations',
    async (request, reply) => {
      const body = request.body as Record<string, unknown>
      try {
        const variation = await useCases.create.execute({
          exerciseId: request.params.exerciseId,
          source: body['source'] as string | undefined,
          name: body['name'] as string,
          description: body['description'] as string | undefined,
          difficulty: body['difficulty'] as number | undefined,
          bpm: body['bpm'] as number | undefined,
          key: body['key'] as string | undefined,
          pattern: body['pattern'] as string | undefined,
          fingering: body['fingering'] as string | undefined,
          notes: body['notes'] as string | undefined,
          payload: body['payload'] as Record<string, unknown> | undefined,
          metronomePresetId: body['metronomePresetId'] as string | null | undefined,
        })
        return reply.status(201).send(variation)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg, ...fieldDetail(err) })
      }
    },
  )

  app.get<{ Params: { exerciseId: string }; Querystring: { archived?: string } }>(
    '/exercises/:exerciseId/variations',
    async (request, reply) => {
      try {
        const includeArchived = request.query.archived === 'true'
        return await useCases.getAll.execute(request.params.exerciseId, includeArchived)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.get<{ Params: { exerciseId: string; varId: string } }>(
    '/exercises/:exerciseId/variations/:varId',
    async (request, reply) => {
      try {
        return await useCases.getOne.execute(request.params.varId)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        return reply.status(404).send({ error: msg })
      }
    },
  )

  app.patch<{ Params: { exerciseId: string; varId: string } }>(
    '/exercises/:exerciseId/variations/:varId',
    async (request, reply) => {
      const body = request.body as Record<string, unknown>
      try {
        return await useCases.update.execute(request.params.varId, {
          name: body['name'] as string | undefined,
          description: body['description'] as string | undefined,
          difficulty: body['difficulty'] as number | undefined,
          bpm: body['bpm'] as number | undefined,
          key: body['key'] as string | undefined,
          pattern: body['pattern'] as string | undefined,
          fingering: body['fingering'] as string | undefined,
          notes: body['notes'] as string | undefined,
          payload: body['payload'] as Record<string, unknown> | undefined,
          metronomePresetId: body['metronomePresetId'] as string | null | undefined,
        })
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg, ...fieldDetail(err) })
      }
    },
  )

  app.post<{ Params: { exerciseId: string; varId: string } }>(
    '/exercises/:exerciseId/variations/:varId/archive',
    async (request, reply) => {
      try {
        return await useCases.archive.execute(request.params.varId)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { exerciseId: string; varId: string } }>(
    '/exercises/:exerciseId/variations/:varId',
    async (request, reply) => {
      try {
        await useCases.delete.execute(request.params.varId)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
