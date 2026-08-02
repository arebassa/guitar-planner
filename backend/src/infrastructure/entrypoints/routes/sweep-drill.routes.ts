import type { FastifyInstance } from 'fastify'
import type { CreateSweepDrill } from '../../../application/usecases/CreateSweepDrill.js'
import type { UpdateSweepDrill } from '../../../application/usecases/UpdateSweepDrill.js'
import type { DeleteSweepDrill } from '../../../application/usecases/DeleteSweepDrill.js'
import type { ListSweepDrills } from '../../../application/usecases/ListSweepDrills.js'
import type { GetSweepDrill } from '../../../application/usecases/GetSweepDrill.js'
import type {
  CreateSweepDrillData,
  UpdateSweepDrillData,
} from '../../../domain/ports/sweep-drill.repository.js'

export interface SweepDrillUseCases {
  create: CreateSweepDrill
  update: UpdateSweepDrill
  delete: DeleteSweepDrill
  getAll: ListSweepDrills
  getOne: GetSweepDrill
}

export function registerSweepDrillRoutes(app: FastifyInstance, useCases: SweepDrillUseCases): void {
  app.get<{ Querystring: { q?: string } }>('/library/sweep-drills', async (request, reply) => {
    const drills = await useCases.getAll.execute(request.query.q)
    return reply.send(drills)
  })

  app.get<{ Params: { id: string } }>('/library/sweep-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateSweepDrillData }>('/library/sweep-drills', async (request, reply) => {
    try {
      const drill = await useCases.create.execute(request.body)
      return reply.status(201).send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateSweepDrillData }>(
    '/library/sweep-drills/:id',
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

  app.delete<{ Params: { id: string } }>('/library/sweep-drills/:id', async (request, reply) => {
    try {
      await useCases.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      const affectedExercises = (err as { affectedExercises?: number }).affectedExercises
      return reply
        .status(status)
        .send(affectedExercises !== undefined ? { error: msg, affectedExercises } : { error: msg })
    }
  })
}
