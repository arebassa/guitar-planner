import type { FastifyInstance } from 'fastify'
import type { CreateSpiderwalkDrill } from '../../../application/usecases/CreateSpiderwalkDrill.js'
import type { UpdateSpiderwalkDrill } from '../../../application/usecases/UpdateSpiderwalkDrill.js'
import type { DeleteSpiderwalkDrill } from '../../../application/usecases/DeleteSpiderwalkDrill.js'
import type { ListSpiderwalkDrills } from '../../../application/usecases/ListSpiderwalkDrills.js'
import type { GetSpiderwalkDrill } from '../../../application/usecases/GetSpiderwalkDrill.js'
import type {
  CreateSpiderwalkDrillData,
  UpdateSpiderwalkDrillData,
} from '../../../domain/ports/spiderwalk-drill.repository.js'

export interface SpiderwalkDrillUseCases {
  create: CreateSpiderwalkDrill
  update: UpdateSpiderwalkDrill
  delete: DeleteSpiderwalkDrill
  getAll: ListSpiderwalkDrills
  getOne: GetSpiderwalkDrill
}

export function registerSpiderwalkDrillRoutes(
  app: FastifyInstance,
  useCases: SpiderwalkDrillUseCases,
): void {
  app.get<{ Querystring: { q?: string } }>('/library/spiderwalk-drills', async (request, reply) => {
    const drills = await useCases.getAll.execute(request.query.q)
    return reply.send(drills)
  })

  app.get<{ Params: { id: string } }>('/library/spiderwalk-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateSpiderwalkDrillData }>(
    '/library/spiderwalk-drills',
    async (request, reply) => {
      try {
        const drill = await useCases.create.execute(request.body)
        return reply.status(201).send(drill)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.put<{ Params: { id: string }; Body: UpdateSpiderwalkDrillData }>(
    '/library/spiderwalk-drills/:id',
    async (request, reply) => {
      try {
        const drill = await useCases.update.execute(request.params.id, request.body)
        return reply.send(drill)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/library/spiderwalk-drills/:id',
    async (request, reply) => {
      try {
        await useCases.delete.execute(request.params.id)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        const affectedExercises = (err as { affectedExercises?: number }).affectedExercises
        return reply
          .status(status)
          .send(
            affectedExercises !== undefined ? { error: msg, affectedExercises } : { error: msg },
          )
      }
    },
  )
}
