import type { FastifyInstance } from 'fastify'
import type { GeneratePractice } from '../../../application/usecases/GeneratePractice.js'
import type { GetPractices } from '../../../application/usecases/GetPractices.js'
import type { DiscardPractice } from '../../../application/usecases/DiscardPractice.js'
import type { RegeneratePractice } from '../../../application/usecases/RegeneratePractice.js'

export interface PracticeUseCases {
  generate: GeneratePractice
  getPending: GetPractices
  discard: DiscardPractice
  regenerate: RegeneratePractice
}

export function registerPracticeRoutes(app: FastifyInstance, useCases: PracticeUseCases): void {
  app.post<{ Params: { templateId: string }; Querystring: { count?: string } }>(
    '/templates/:templateId/practices',
    async (request, reply) => {
      try {
        const count = request.query.count ? parseInt(request.query.count, 10) : 1
        const practices = await useCases.generate.execute(request.params.templateId, count)
        return reply.status(201).send(practices)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.get('/practices', async (_request, reply) => {
    const practices = await useCases.getPending.execute()
    return reply.send(practices)
  })

  app.delete<{ Params: { id: string } }>('/practices/:id', async (request, reply) => {
    try {
      await useCases.discard.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/practices/:id/regenerate', async (request, reply) => {
    try {
      const practice = await useCases.regenerate.execute(request.params.id)
      return reply.status(201).send(practice)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })
}
