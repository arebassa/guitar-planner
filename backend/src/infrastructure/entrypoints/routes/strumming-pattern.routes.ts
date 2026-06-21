import type { FastifyInstance } from 'fastify'
import type { CreateStrummingPattern } from '../../../application/usecases/CreateStrummingPattern.js'
import type { UpdateStrummingPattern } from '../../../application/usecases/UpdateStrummingPattern.js'
import type { DeleteStrummingPattern } from '../../../application/usecases/DeleteStrummingPattern.js'
import type { GetStrummingPatterns } from '../../../application/usecases/GetStrummingPatterns.js'
import type { GetStrummingPattern } from '../../../application/usecases/GetStrummingPattern.js'
import type {
  CreateStrummingPatternData,
  UpdateStrummingPatternData,
} from '../../../domain/ports/strumming-pattern.repository.js'

export interface StrummingPatternUseCases {
  create: CreateStrummingPattern
  update: UpdateStrummingPattern
  delete: DeleteStrummingPattern
  getAll: GetStrummingPatterns
  getOne: GetStrummingPattern
}

export function registerStrummingPatternRoutes(
  app: FastifyInstance,
  useCases: StrummingPatternUseCases,
): void {
  app.get('/library/strumming-patterns', async (_request, reply) => {
    const patterns = await useCases.getAll.execute()
    return reply.send(patterns)
  })

  app.get<{ Params: { id: string } }>('/library/strumming-patterns/:id', async (request, reply) => {
    try {
      const pattern = await useCases.getOne.execute(request.params.id)
      return reply.send(pattern)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateStrummingPatternData }>(
    '/library/strumming-patterns',
    async (request, reply) => {
      try {
        const pattern = await useCases.create.execute(request.body)
        return reply.status(201).send(pattern)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.put<{ Params: { id: string }; Body: UpdateStrummingPatternData }>(
    '/library/strumming-patterns/:id',
    async (request, reply) => {
      try {
        const pattern = await useCases.update.execute(request.params.id, request.body)
        return reply.send(pattern)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/library/strumming-patterns/:id',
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
