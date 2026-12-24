import type { FastifyInstance } from 'fastify'
import type { GetExerciseTypes } from '../../../application/usecases/GetExerciseTypes.js'
import type { GetExerciseType } from '../../../application/usecases/GetExerciseType.js'

export interface ExerciseTypeUseCases {
  getAll: GetExerciseTypes
  getOne: GetExerciseType
}

export function registerExerciseTypeRoutes(
  app: FastifyInstance,
  useCases: ExerciseTypeUseCases,
): void {
  app.get('/exercise-types', async () => useCases.getAll.execute())

  app.get<{ Params: { type: string } }>('/exercise-types/:type', async (request, reply) => {
    try {
      return useCases.getOne.execute(request.params.type)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 500
      return reply.status(status).send({ error: msg })
    }
  })
}
