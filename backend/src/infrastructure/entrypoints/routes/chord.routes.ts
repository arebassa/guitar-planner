import type { FastifyInstance } from 'fastify'
import type { CreateChord } from '../../../application/usecases/CreateChord.js'
import type { UpdateChord } from '../../../application/usecases/UpdateChord.js'
import type { DeleteChord } from '../../../application/usecases/DeleteChord.js'
import type { GetChords } from '../../../application/usecases/GetChords.js'
import type { GetChord } from '../../../application/usecases/GetChord.js'
import type { GetChordTags } from '../../../application/usecases/GetChordTags.js'
import type { CreateChordData, UpdateChordData } from '../../../domain/ports/chord.repository.js'

export interface ChordUseCases {
  create: CreateChord
  update: UpdateChord
  delete: DeleteChord
  getAll: GetChords
  getOne: GetChord
  getTags: GetChordTags
}

export function registerChordRoutes(app: FastifyInstance, useCases: ChordUseCases): void {
  app.get('/library/chords/tags', async (_request, reply) => {
    const tags = await useCases.getTags.execute()
    return reply.send(tags)
  })

  app.get<{ Querystring: { q?: string } }>('/library/chords', async (request, reply) => {
    const chords = await useCases.getAll.execute(request.query.q)
    return reply.send(chords)
  })

  app.get<{ Params: { id: string } }>('/library/chords/:id', async (request, reply) => {
    try {
      const chord = await useCases.getOne.execute(request.params.id)
      return reply.send(chord)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateChordData }>('/library/chords', async (request, reply) => {
    try {
      const chord = await useCases.create.execute(request.body)
      return reply.status(201).send(chord)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.put<{ Params: { id: string }; Body: UpdateChordData }>(
    '/library/chords/:id',
    async (request, reply) => {
      try {
        const chord = await useCases.update.execute(request.params.id, request.body)
        return reply.send(chord)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/library/chords/:id', async (request, reply) => {
    try {
      await useCases.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })
}
