import type { FastifyInstance } from 'fastify'
import type { GetAllTriadShapes } from '../../../application/usecases/GetAllTriadShapes.js'
import type { GetTriadShape } from '../../../application/usecases/GetTriadShape.js'
import type {
  UpdateTriadShape,
  UpdateTriadShapeDto,
} from '../../../application/usecases/UpdateTriadShape.js'
import type { RestoreTriadShape } from '../../../application/usecases/RestoreTriadShape.js'

export interface TriadShapeUseCases {
  getAll: GetAllTriadShapes
  getOne: GetTriadShape
  update: UpdateTriadShape
  restore: RestoreTriadShape
}

export function registerTriadShapeRoutes(app: FastifyInstance, useCases: TriadShapeUseCases): void {
  app.get('/library/triad-shapes', async (_request, reply) => {
    const shapes = await useCases.getAll.execute()
    return reply.send(shapes)
  })

  app.get<{ Params: { id: string } }>('/library/triad-shapes/:id', async (request, reply) => {
    try {
      const shape = await useCases.getOne.execute(request.params.id)
      return reply.send(shape)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateTriadShapeDto }>(
    '/library/triad-shapes/:id',
    async (request, reply) => {
      try {
        const shape = await useCases.update.execute(request.params.id, request.body)
        return reply.send(shape)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.post<{ Params: { id: string } }>(
    '/library/triad-shapes/:id/restore',
    async (request, reply) => {
      try {
        const shape = await useCases.restore.execute(request.params.id)
        return reply.send(shape)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
