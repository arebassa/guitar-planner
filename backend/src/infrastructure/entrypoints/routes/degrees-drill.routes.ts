import type { FastifyInstance } from 'fastify'
import type { CreateDegreesDrill } from '../../../application/usecases/CreateDegreesDrill.js'
import type { UpdateDegreesDrill } from '../../../application/usecases/UpdateDegreesDrill.js'
import type { DeleteDegreesDrill } from '../../../application/usecases/DeleteDegreesDrill.js'
import type { ListDegreesDrills } from '../../../application/usecases/ListDegreesDrills.js'
import type { GetDegreesDrill } from '../../../application/usecases/GetDegreesDrill.js'
import type {
  CreateDegreesDrillData,
  UpdateDegreesDrillData,
} from '../../../domain/ports/degrees-drill.repository.js'

export interface DegreesDrillUseCases {
  create: CreateDegreesDrill
  update: UpdateDegreesDrill
  delete: DeleteDegreesDrill
  getAll: ListDegreesDrills
  getOne: GetDegreesDrill
}

export function registerDegreesDrillRoutes(
  app: FastifyInstance,
  useCases: DegreesDrillUseCases,
): void {
  app.get<{ Querystring: { q?: string } }>('/library/degrees-drills', async (request, reply) => {
    const drills = await useCases.getAll.execute(request.query.q)
    return reply.send(drills)
  })

  app.get<{ Params: { id: string } }>('/library/degrees-drills/:id', async (request, reply) => {
    try {
      const drill = await useCases.getOne.execute(request.params.id)
      return reply.send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateDegreesDrillData }>('/library/degrees-drills', async (request, reply) => {
    try {
      const drill = await useCases.create.execute(request.body)
      return reply.status(201).send(drill)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateDegreesDrillData }>(
    '/library/degrees-drills/:id',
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

  app.delete<{ Params: { id: string } }>('/library/degrees-drills/:id', async (request, reply) => {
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
