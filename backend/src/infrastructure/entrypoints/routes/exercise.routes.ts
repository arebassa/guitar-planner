import { fieldDetail } from '../field-detail.js'
import type { GetEffectiveConfig } from '../../../application/usecases/GetEffectiveConfig.js'
import type { FastifyInstance } from 'fastify'
import type { CreateExercise } from '../../../application/usecases/CreateExercise.js'
import type { UpdateExercise } from '../../../application/usecases/UpdateExercise.js'
import type { ArchiveExercise } from '../../../application/usecases/ArchiveExercise.js'
import type { DeleteExercise } from '../../../application/usecases/DeleteExercise.js'
import type { GetExercises } from '../../../application/usecases/GetExercises.js'
import type { GetExercise } from '../../../application/usecases/GetExercise.js'
import type { DuplicateExercise } from '../../../application/usecases/DuplicateExercise.js'
import type { UploadGuitarProFile } from '../../../application/usecases/UploadGuitarProFile.js'
import type { UploadLooperMedia } from '../../../application/usecases/UploadLooperMedia.js'
import type { FileStoragePort } from '../../../domain/ports/file-storage.port.js'
import type { Exercise } from '../../../domain/model/exercise.entity.js'
import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'

export interface ExerciseUseCases {
  create: CreateExercise
  update: UpdateExercise
  archive: ArchiveExercise
  delete: DeleteExercise
  getAll: GetExercises
  getOne: GetExercise
  getEffectiveConfig?: GetEffectiveConfig
  duplicate: DuplicateExercise
  uploadGuitarProFile: UploadGuitarProFile
  uploadLooperMedia: UploadLooperMedia
  storage: FileStoragePort
}

/**
 * guitar_pro's payload.filePath is a raw filesystem path (backend-internal,
 * needed to delete/replace the file on disk) — never fetchable by the browser
 * directly. Mirrors how Book/Attachment responses compute a public `url` from
 * their own stored path rather than persisting a redundant one.
 */
function withGuitarProUrl(exercise: Exercise, storage: FileStoragePort): Exercise {
  if (exercise.type !== EXERCISE_TYPE.GUITAR_PRO) return exercise
  const filePath = exercise.payload['filePath']
  if (typeof filePath !== 'string' || !filePath) return exercise
  return { ...exercise, payload: { ...exercise.payload, url: storage.buildPublicUrl(filePath) } }
}

/** Same reasoning as withGuitarProUrl, scoped to the 'uploaded' Media Source
 *  origin — 'external_url'/'youtube' already store a directly-usable `url`,
 *  nothing to derive. See ADR-0051 and specs/ui/looper-exercise-form.spec.md. */
function withLooperUrl(exercise: Exercise, storage: FileStoragePort): Exercise {
  if (exercise.type !== EXERCISE_TYPE.LOOPER) return exercise
  const mediaSource = exercise.payload['mediaSource'] as Record<string, unknown> | undefined
  if (!mediaSource || mediaSource['origin'] !== 'uploaded') return exercise
  const filePath = mediaSource['filePath']
  if (typeof filePath !== 'string' || !filePath) return exercise
  return {
    ...exercise,
    payload: {
      ...exercise.payload,
      mediaSource: { ...mediaSource, url: storage.buildPublicUrl(filePath) },
    },
  }
}

function withMediaUrls(exercise: Exercise, storage: FileStoragePort): Exercise {
  return withLooperUrl(withGuitarProUrl(exercise, storage), storage)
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
        instructionsGateRecommended: body['instructionsGateRecommended'] as boolean | undefined,
        metronomePresetId: body['metronomePresetId'] as string | null | undefined,
        categoryIds: body['categoryIds'] as string[],
        source: body['source'] as string | undefined,
        type: body['type'] as never,
        payload: body['payload'] as Record<string, unknown> | undefined,
        url: body['url'] as string | undefined,
        title: body['title'] as string | undefined,
        artistComposer: body['artistComposer'] as string | undefined,
        section: body['section'] as string | undefined,
        pieceStatusKey: body['pieceStatusKey'] as string | undefined,
        currentBpm: body['currentBpm'] as number | undefined,
        targetBpm: body['targetBpm'] as number | undefined,
      })
      return reply.status(201).send(withMediaUrls(exercise, useCases.storage))
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg, ...fieldDetail(err) })
    }
  })

  app.get<{ Querystring: { categoryId?: string; archived?: string; favorite?: string } }>(
    '/exercises',
    async (request) => {
      const { categoryId, archived, favorite } = request.query
      const exercises = await useCases.getAll.execute({
        categoryId,
        archived: archived !== undefined ? archived === 'true' : undefined,
        favorite: favorite !== undefined ? favorite === 'true' : undefined,
      })
      return exercises.map((e) => withMediaUrls(e, useCases.storage))
    },
  )

  app.get<{ Params: { id: string } }>('/exercises/:id', async (request, reply) => {
    try {
      const exercise = await useCases.getOne.execute(request.params.id)
      return withMediaUrls(exercise, useCases.storage)
    } catch {
      return reply.status(404).send({ error: 'Exercise not found' })
    }
  })

  const { getEffectiveConfig } = useCases
  if (getEffectiveConfig) {
    app.get<{ Params: { id: string }; Querystring: { variationId?: string } }>(
      '/exercises/:id/effective-config',
      async (request, reply) => {
        try {
          return await getEffectiveConfig.execute(request.params.id, request.query.variationId)
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown error'
          const status = (err as { status?: number }).status ?? 400
          return reply.status(status).send({ error: msg })
        }
      },
    )
  }

  app.patch<{ Params: { id: string } }>('/exercises/:id', async (request, reply) => {
    const body = request.body as Record<string, unknown>
    try {
      const exercise = await useCases.update.execute(request.params.id, {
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
        instructionsGateRecommended: body['instructionsGateRecommended'] as boolean | undefined,
        metronomePresetId: body['metronomePresetId'] as string | null | undefined,
        payload: body['payload'] as Record<string, unknown> | undefined,
        url: body['url'] as string | undefined,
        categoryIds: body['categoryIds'] as string[] | undefined,
        title: body['title'] as string | undefined,
        artistComposer: body['artistComposer'] as string | undefined,
        section: body['section'] as string | undefined,
        pieceStatusKey: body['pieceStatusKey'] as string | undefined,
        currentBpm: body['currentBpm'] as number | undefined,
        targetBpm: body['targetBpm'] as number | undefined,
      })
      return withMediaUrls(exercise, useCases.storage)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg, ...fieldDetail(err) })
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

  app.delete<{ Params: { id: string } }>('/exercises/:id', async (request, reply) => {
    try {
      await useCases.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      const codes = (err as { codes?: string[] }).codes
      return reply.status(status).send(codes ? { error: msg, codes } : { error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/exercises/:id/duplicate', async (request, reply) => {
    try {
      const copy = await useCases.duplicate.execute(request.params.id)
      return reply.status(201).send(withMediaUrls(copy, useCases.storage))
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(404).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/exercises/:id/guitar-pro-file', async (request, reply) => {
    try {
      const data = await request.file()
      if (!data) return reply.status(400).send({ error: 'No file provided' })
      const buffer = await data.toBuffer()
      const result = await useCases.uploadGuitarProFile.execute({
        exerciseId: request.params.id,
        filename: data.filename,
        mimeType: data.mimetype,
        buffer,
      })
      return reply.send({
        ...result,
        url: useCases.storage.buildPublicUrl(result.filePath),
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg, ...fieldDetail(err) })
    }
  })

  app.post<{ Params: { id: string }; Querystring: { mediaKind: 'audio' | 'video' } }>(
    '/exercises/:id/looper-media',
    async (request, reply) => {
      try {
        const data = await request.file()
        if (!data) return reply.status(400).send({ error: 'No file provided' })
        const buffer = await data.toBuffer()
        const result = await useCases.uploadLooperMedia.execute({
          exerciseId: request.params.id,
          mediaKind: request.query.mediaKind,
          filename: data.filename,
          mimeType: data.mimetype,
          buffer,
        })
        return reply.send({
          ...result,
          url: useCases.storage.buildPublicUrl(result.filePath),
        })
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg, ...fieldDetail(err) })
      }
    },
  )
}
