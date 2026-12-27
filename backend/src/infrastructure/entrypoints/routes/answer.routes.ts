import type { FastifyInstance, FastifyReply } from 'fastify'
import type {
  AnswerFilters,
  GetFretboardStats,
  StatsFilters,
  ListAnswers,
  RecordAnswers,
} from '../../../application/usecases/ExerciseAnswers.js'

function failure(reply: FastifyReply, err: unknown) {
  const msg = err instanceof Error ? err.message : 'Unknown error'
  return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
}

export function registerAnswerRoutes(
  app: FastifyInstance,
  record: RecordAnswers,
  list: ListAnswers,
  stats: GetFretboardStats,
): void {
  app.get<{ Querystring: StatsFilters }>('/answers/stats', async (request, reply) => {
    try {
      return reply.send(await stats.execute(request.query))
    } catch (err) {
      return failure(reply, err)
    }
  })

  app.post<{ Params: { id: string; pexId: string }; Body: { answers?: unknown } }>(
    '/practices/:id/planned-exercises/:pexId/answers',
    async (request, reply) => {
      try {
        const { id, pexId } = request.params
        await record.execute(id, pexId, request.body?.answers)
        return reply.status(204).send()
      } catch (err) {
        return failure(reply, err)
      }
    },
  )

  app.get<{ Querystring: AnswerFilters }>('/answers', async (request, reply) => {
    try {
      return reply.send(await list.execute(request.query))
    } catch (err) {
      return failure(reply, err)
    }
  })
}
