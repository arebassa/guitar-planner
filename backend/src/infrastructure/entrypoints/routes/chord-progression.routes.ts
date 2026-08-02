import type { FastifyInstance } from 'fastify'
import type { CreateChordProgression } from '../../../application/usecases/CreateChordProgression.js'
import type { UpdateChordProgression } from '../../../application/usecases/UpdateChordProgression.js'
import type { DeleteChordProgression } from '../../../application/usecases/DeleteChordProgression.js'
import type { GetChordProgressions } from '../../../application/usecases/GetChordProgressions.js'
import type { GetChordProgression } from '../../../application/usecases/GetChordProgression.js'
import type {
  CreateChordProgressionData,
  UpdateChordProgressionData,
} from '../../../domain/ports/chord-progression.repository.js'

export interface ChordProgressionUseCases {
  create: CreateChordProgression
  update: UpdateChordProgression
  delete: DeleteChordProgression
  getAll: GetChordProgressions
  getOne: GetChordProgression
}

export function registerChordProgressionRoutes(
  app: FastifyInstance,
  useCases: ChordProgressionUseCases,
): void {
  app.get('/library/chord-progressions', async (_request, reply) => {
    const progressions = await useCases.getAll.execute()
    return reply.send(progressions)
  })

  app.get<{ Params: { id: string } }>('/library/chord-progressions/:id', async (request, reply) => {
    try {
      const progression = await useCases.getOne.execute(request.params.id)
      return reply.send(progression)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateChordProgressionData }>(
    '/library/chord-progressions',
    async (request, reply) => {
      try {
        const progression = await useCases.create.execute(request.body)
        return reply.status(201).send(progression)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.put<{ Params: { id: string }; Body: UpdateChordProgressionData }>(
    '/library/chord-progressions/:id',
    async (request, reply) => {
      try {
        const progression = await useCases.update.execute(request.params.id, request.body)
        return reply.send(progression)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/library/chord-progressions/:id',
    async (request, reply) => {
      try {
        const result = await useCases.delete.execute(request.params.id)
        return reply.send(result)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
