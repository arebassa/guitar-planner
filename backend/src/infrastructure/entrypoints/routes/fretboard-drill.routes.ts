import type { FastifyInstance } from 'fastify'
import type { CreateFretboardDrill } from '../../../application/usecases/CreateFretboardDrill.js'
import type { UpdateFretboardDrill } from '../../../application/usecases/UpdateFretboardDrill.js'
import type { DeleteFretboardDrill } from '../../../application/usecases/DeleteFretboardDrill.js'
import type { GetFretboardDrills } from '../../../application/usecases/GetFretboardDrills.js'
import type { GetFretboardDrill } from '../../../application/usecases/GetFretboardDrill.js'
import type {
  CreateFretboardDrillData,
  UpdateFretboardDrillData,
} from '../../../domain/ports/fretboard-drill.repository.js'

export interface FretboardDrillUseCases {
  create: CreateFretboardDrill
  update: UpdateFretboardDrill
  delete: DeleteFretboardDrill
  getAll: GetFretboardDrills
  getOne: GetFretboardDrill
}

export function registerFretboardDrillRoutes(
  app: FastifyInstance,
  useCases: FretboardDrillUseCases,
): void {
  app.get<{ Querystring: { q?: string } }>('/library/fretboard-drills', async (request, reply) => {
    const drills = await useCases.getAll.execute(request.query.q)
    return reply.send(drills)
  })

  app.get<{ Params: { id: string } }>('/library/fretboard-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateFretboardDrillData }>(
    '/library/fretboard-drills',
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

  app.patch<{ Params: { id: string }; Body: UpdateFretboardDrillData }>(
    '/library/fretboard-drills/:id',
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
    '/library/fretboard-drills/:id',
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
