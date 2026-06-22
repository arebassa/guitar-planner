import type { FastifyInstance } from 'fastify'
import type { GetChordFingerings } from '../../../application/usecases/GetChordFingerings.js'
import type {
  CreateChordFingering,
  CreateChordFingeringDto,
} from '../../../application/usecases/CreateChordFingering.js'
import type {
  UpdateChordFingering,
  UpdateChordFingeringDto,
} from '../../../application/usecases/UpdateChordFingering.js'
import type { DeleteChordFingering } from '../../../application/usecases/DeleteChordFingering.js'

export interface ChordFingeringUseCases {
  getAll: GetChordFingerings
  create: CreateChordFingering
  update: UpdateChordFingering
  delete: DeleteChordFingering
}

export function registerChordFingeringRoutes(
  app: FastifyInstance,
  useCases: ChordFingeringUseCases,
): void {
  app.get<{ Params: { chordId: string } }>(
    '/library/chords/:chordId/fingerings',
    async (request, reply) => {
      const fingerings = await useCases.getAll.execute(request.params.chordId)
      return reply.send(fingerings)
    },
  )

  app.post<{ Params: { chordId: string }; Body: CreateChordFingeringDto }>(
    '/library/chords/:chordId/fingerings',
    async (request, reply) => {
      try {
        const fingering = await useCases.create.execute(request.params.chordId, request.body)
        return reply.status(201).send(fingering)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.patch<{ Params: { chordId: string; id: string }; Body: UpdateChordFingeringDto }>(
    '/library/chords/:chordId/fingerings/:id',
    async (request, reply) => {
      try {
        const fingering = await useCases.update.execute(request.params.id, request.body)
        return reply.send(fingering)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { chordId: string; id: string } }>(
    '/library/chords/:chordId/fingerings/:id',
    async (request, reply) => {
      try {
        await useCases.delete.execute(request.params.id)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
