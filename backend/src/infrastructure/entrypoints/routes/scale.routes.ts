import type { FastifyInstance } from 'fastify'
import type { CreateScale } from '../../../application/usecases/CreateScale.js'
import type { UpdateScale } from '../../../application/usecases/UpdateScale.js'
import type { DeleteScale } from '../../../application/usecases/DeleteScale.js'
import type { GetScales } from '../../../application/usecases/GetScales.js'
import type { GetScale } from '../../../application/usecases/GetScale.js'
import type {
  AddScaleFingering,
  UpdateScaleFingering,
  DeleteScaleFingering,
  ReorderScaleFingerings,
} from '../../../application/usecases/ManageScaleFingering.js'
import type { CreateScaleData, UpdateScaleData } from '../../../domain/ports/scale.repository.js'

export interface ScaleUseCases {
  create: CreateScale
  update: UpdateScale
  delete: DeleteScale
  getAll: GetScales
  getOne: GetScale
  addFingering: AddScaleFingering
  updateFingering: UpdateScaleFingering
  deleteFingering: DeleteScaleFingering
  reorderFingerings: ReorderScaleFingerings
}

export function registerScaleRoutes(app: FastifyInstance, useCases: ScaleUseCases): void {
  app.get<{
    Querystring: { q?: string; root?: string | string[]; scaleTypeId?: string | string[] }
  }>('/library/scales', async (request, reply) => {
    const { q, root, scaleTypeId } = request.query
    const scales = await useCases.getAll.execute({
      q,
      root: root ? (Array.isArray(root) ? root : [root]) : undefined,
      scaleTypeId: scaleTypeId
        ? Array.isArray(scaleTypeId)
          ? scaleTypeId
          : [scaleTypeId]
        : undefined,
    })
    return reply.send(scales)
  })

  app.get<{ Params: { id: string } }>('/library/scales/:id', async (request, reply) => {
    try {
      const scale = await useCases.getOne.execute(request.params.id)
      return reply.send(scale)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: CreateScaleData }>('/library/scales', async (request, reply) => {
    try {
      const scale = await useCases.create.execute(request.body)
      return reply.status(201).send(scale)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.patch<{ Params: { id: string }; Body: UpdateScaleData }>(
    '/library/scales/:id',
    async (request, reply) => {
      try {
        const scale = await useCases.update.execute(request.params.id, request.body)
        return reply.send(scale)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/library/scales/:id', async (request, reply) => {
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

  // ─── Fingering sub-routes ───────────────────────────────────────────────────

  app.post<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/library/scales/:id/fingerings',
    async (request, reply) => {
      try {
        const fingering = await useCases.addFingering.execute(
          request.params.id,
          request.body as never,
        )
        return reply.status(201).send(fingering)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.patch<{ Params: { id: string; fid: string }; Body: Record<string, unknown> }>(
    '/library/scales/:id/fingerings/:fid',
    async (request, reply) => {
      try {
        const fingering = await useCases.updateFingering.execute(
          request.params.id,
          request.params.fid,
          request.body as never,
        )
        return reply.send(fingering)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string; fid: string } }>(
    '/library/scales/:id/fingerings/:fid',
    async (request, reply) => {
      try {
        await useCases.deleteFingering.execute(request.params.id, request.params.fid)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 404
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.patch<{ Params: { id: string }; Body: { orderedIds: string[] } }>(
    '/library/scales/:id/fingerings/reorder',
    async (request, reply) => {
      try {
        await useCases.reorderFingerings.execute(request.params.id, request.body.orderedIds)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
