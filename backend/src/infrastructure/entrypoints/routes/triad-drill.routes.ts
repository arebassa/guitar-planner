import type { FastifyInstance } from 'fastify'
import type { CreateTriadDrill } from '../../../application/usecases/CreateTriadDrill.js'
import type { UpdateTriadDrill } from '../../../application/usecases/UpdateTriadDrill.js'
import type { DeleteTriadDrill } from '../../../application/usecases/DeleteTriadDrill.js'
import type { ListTriadDrills } from '../../../application/usecases/ListTriadDrills.js'
import type { GetTriadDrill } from '../../../application/usecases/GetTriadDrill.js'
import type {
  CreateTriadDrillData,
  UpdateTriadDrillData,
} from '../../../domain/ports/triad-drill.repository.js'

export interface TriadDrillUseCases {
  create: CreateTriadDrill
  update: UpdateTriadDrill
  delete: DeleteTriadDrill
  getAll: ListTriadDrills
  getOne: GetTriadDrill
}

export function registerTriadDrillRoutes(app: FastifyInstance, useCases: TriadDrillUseCases): void {
  app.get<{ Querystring: { q?: string } }>('/library/triad-drills', async (request, reply) => {
    const drills = await useCases.getAll.execute(request.query.q)
    return reply.send(drills)
  })

  app.get<{ Params: { id: string } }>('/library/triad-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateTriadDrillData }>('/library/triad-drills', async (request, reply) => {
    try {
      const drill = await useCases.create.execute(request.body)
      return reply.status(201).send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateTriadDrillData }>(
    '/library/triad-drills/:id',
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

  app.delete<{ Params: { id: string } }>('/library/triad-drills/:id', async (request, reply) => {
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
