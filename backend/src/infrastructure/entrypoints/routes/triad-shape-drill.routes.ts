import type { FastifyInstance } from 'fastify'
import type { CreateTriadShapeDrill } from '../../../application/usecases/CreateTriadShapeDrill.js'
import type { UpdateTriadShapeDrill } from '../../../application/usecases/UpdateTriadShapeDrill.js'
import type { DeleteTriadShapeDrill } from '../../../application/usecases/DeleteTriadShapeDrill.js'
import type { GetTriadShapeDrills } from '../../../application/usecases/GetTriadShapeDrills.js'
import type { GetTriadShapeDrill } from '../../../application/usecases/GetTriadShapeDrill.js'
import type {
  CreateTriadShapeDrillData,
  UpdateTriadShapeDrillData,
} from '../../../domain/ports/triad-shape-drill.repository.js'

export interface TriadShapeDrillUseCases {
  create: CreateTriadShapeDrill
  update: UpdateTriadShapeDrill
  delete: DeleteTriadShapeDrill
  getAll: GetTriadShapeDrills
  getOne: GetTriadShapeDrill
}

export function registerTriadShapeDrillRoutes(
  app: FastifyInstance,
  useCases: TriadShapeDrillUseCases,
): void {
  app.get<{ Querystring: { q?: string } }>(
    '/library/triad-shape-drills',
    async (request, reply) => {
      const drills = await useCases.getAll.execute(request.query.q)
      return reply.send(drills)
    },
  )

  app.get<{ Params: { id: string } }>('/library/triad-shape-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateTriadShapeDrillData }>(
    '/library/triad-shape-drills',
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

  app.patch<{ Params: { id: string }; Body: UpdateTriadShapeDrillData }>(
    '/library/triad-shape-drills/:id',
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
    '/library/triad-shape-drills/:id',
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
