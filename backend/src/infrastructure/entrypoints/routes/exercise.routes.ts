import type { FastifyInstance } from 'fastify'
import type { CreateExercise } from '../../../application/usecases/CreateExercise.js'
import type { UpdateExercise } from '../../../application/usecases/UpdateExercise.js'
import type { ArchiveExercise } from '../../../application/usecases/ArchiveExercise.js'
import type { GetExercises } from '../../../application/usecases/GetExercises.js'
import type { GetExercise } from '../../../application/usecases/GetExercise.js'
import type { DuplicateExercise } from '../../../application/usecases/DuplicateExercise.js'

export interface ExerciseUseCases {
  create: CreateExercise
  update: UpdateExercise
  archive: ArchiveExercise
  getAll: GetExercises
  getOne: GetExercise
  duplicate: DuplicateExercise
}

export function registerExerciseRoutes(app: FastifyInstance, useCases: ExerciseUseCases): void {
  app.post('/exercises', async (request, reply) => {
    const body = request.body as Record<string, unknown>
    try {
      const exercise = await useCases.create.execute({
        name: body['name'] as string,
        successCriteria: body['successCriteria'] as never,
        difficulty: body['difficulty'] as number,
        bpm: body['bpm'] as number | undefined,
        instructions: body['instructions'] as string | undefined,
        manualPriority: body['manualPriority'] as never,
        maintenanceFrequency: body['maintenanceFrequency'] as string | undefined,
        fixedDuration: body['fixedDuration'] as boolean | undefined,
        minDurationMinutes: body['minDurationMinutes'] as number | undefined,
        maxDurationMinutes: body['maxDurationMinutes'] as number | undefined,
        targetDurationMinutes: body['targetDurationMinutes'] as number | undefined,
        bpmProgressionStep: body['bpmProgressionStep'] as number | undefined,
        favorite: body['favorite'] as boolean | undefined,
        temporaryBlockUntil: body['temporaryBlockUntil']
          ? new Date(body['temporaryBlockUntil'] as string)
          : undefined,
        physicalIntensity: body['physicalIntensity'] as number | undefined,
        isWarmup: body['isWarmup'] as boolean | undefined,
        categoryIds: body['categoryIds'] as string[],
        type: body['type'] as never,
        payload: body['payload'] as Record<string, unknown> | undefined,
        url: body['url'] as string | undefined,
        title: body['title'] as string | undefined,
        artistComposer: body['artistComposer'] as string | undefined,
        section: body['section'] as string | undefined,
        repertoireStatusKey: body['repertoireStatusKey'] as string | undefined,
        currentBpm: body['currentBpm'] as number | undefined,
        targetBpm: body['targetBpm'] as number | undefined,
      })
      return reply.status(201).send(exercise)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.get<{ Querystring: { categoryId?: string; archived?: string; favorite?: string } }>(
    '/exercises',
    async (request) => {
      const { categoryId, archived, favorite } = request.query
      return useCases.getAll.execute({
        categoryId,
        archived: archived !== undefined ? archived === 'true' : undefined,
        favorite: favorite !== undefined ? favorite === 'true' : undefined,
      })
    },
  )

  app.get<{ Params: { id: string } }>('/exercises/:id', async (request, reply) => {
    try {
      return await useCases.getOne.execute(request.params.id)
    } catch {
      return reply.status(404).send({ error: 'Exercise not found' })
    }
  })

  app.patch<{ Params: { id: string } }>('/exercises/:id', async (request, reply) => {
    const body = request.body as Record<string, unknown>
    try {
      return await useCases.update.execute(request.params.id, {
        name: body['name'] as string | undefined,
        successCriteria: body['successCriteria'] as never,
        difficulty: body['difficulty'] as number | undefined,
        bpm: body['bpm'] as number | undefined,
        instructions: body['instructions'] as string | undefined,
        manualPriority: body['manualPriority'] as never,
        maintenanceFrequency: body['maintenanceFrequency'] as string | undefined,
        fixedDuration: body['fixedDuration'] as boolean | undefined,
        minDurationMinutes: body['minDurationMinutes'] as number | undefined,
        maxDurationMinutes: body['maxDurationMinutes'] as number | undefined,
        targetDurationMinutes: body['targetDurationMinutes'] as number | undefined,
        bpmProgressionStep: body['bpmProgressionStep'] as number | undefined,
        favorite: body['favorite'] as boolean | undefined,
        temporaryBlockUntil: body['temporaryBlockUntil']
          ? new Date(body['temporaryBlockUntil'] as string)
          : body['temporaryBlockUntil'] === null
            ? null
            : undefined,
        physicalIntensity: body['physicalIntensity'] as number | undefined,
        isWarmup: body['isWarmup'] as boolean | undefined,
        payload: body['payload'] as Record<string, unknown> | undefined,
        url: body['url'] as string | undefined,
        categoryIds: body['categoryIds'] as string[] | undefined,
        title: body['title'] as string | undefined,
        artistComposer: body['artistComposer'] as string | undefined,
        section: body['section'] as string | undefined,
        repertoireStatusKey: body['repertoireStatusKey'] as string | undefined,
        currentBpm: body['currentBpm'] as number | undefined,
        targetBpm: body['targetBpm'] as number | undefined,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/exercises/:id/archive', async (request, reply) => {
    try {
      return await useCases.archive.execute(request.params.id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/exercises/:id/duplicate', async (request, reply) => {
    try {
      const copy = await useCases.duplicate.execute(request.params.id)
      return reply.status(201).send(copy)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(404).send({ error: msg })
    }
  })
}
