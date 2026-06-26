import type { FastifyInstance } from 'fastify'
import type { GetScaleTypes } from '../../../application/usecases/GetScaleTypes.js'
import type { GetScaleType } from '../../../application/usecases/GetScaleType.js'
import type { CreateScaleType } from '../../../application/usecases/CreateScaleType.js'
import type { UpdateScaleType } from '../../../application/usecases/UpdateScaleType.js'
import type { DeleteScaleType } from '../../../application/usecases/DeleteScaleType.js'
import type {
  CreateScaleTypeData,
  UpdateScaleTypeData,
} from '../../../domain/ports/scale-type.repository.js'

export interface ScaleTypeUseCases {
  getAll: GetScaleTypes
  getOne: GetScaleType
  create: CreateScaleType
  update: UpdateScaleType
  delete: DeleteScaleType
}

export function registerScaleTypeRoutes(app: FastifyInstance, useCases: ScaleTypeUseCases): void {
  app.get<{ Querystring: { q?: string } }>('/library/scale-types', async (request, reply) => {
    const { q } = request.query
    const types = await useCases.getAll.execute({ q })
    return reply.send(types)
  })

  app.get<{ Params: { id: string } }>('/library/scale-types/:id', async (request, reply) => {
    try {
      const type = await useCases.getOne.execute(request.params.id)
      return reply.send(type)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateScaleTypeData }>('/library/scale-types', async (request, reply) => {
    try {
      const type = await useCases.create.execute(request.body)
      return reply.status(201).send(type)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.patch<{ Params: { id: string }; Body: UpdateScaleTypeData }>(
    '/library/scale-types/:id',
    async (request, reply) => {
      try {
        const type = await useCases.update.execute(request.params.id, request.body)
        return reply.send(type)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/library/scale-types/:id', async (request, reply) => {
    try {
      const result = await useCases.delete.execute(request.params.id)
      return reply.send(result)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      const scaleCount = (err as { scaleCount?: number }).scaleCount
      return reply
        .status(status)
        .send({ error: msg, ...(scaleCount !== undefined && { scaleCount }) })
    }
  })
}
