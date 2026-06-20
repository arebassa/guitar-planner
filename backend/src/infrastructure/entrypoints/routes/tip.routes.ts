import type { FastifyInstance } from 'fastify'
import type { CreateTip } from '../../../application/usecases/CreateTip.js'
import type { UpdateTip } from '../../../application/usecases/UpdateTip.js'
import type { DeleteTip } from '../../../application/usecases/DeleteTip.js'
import type { GetTips } from '../../../application/usecases/GetTips.js'
import type { GetNextTip } from '../../../application/usecases/GetNextTip.js'
import type { CreateTipData, UpdateTipData } from '../../../domain/ports/tip.repository.js'

export interface TipUseCases {
  create: CreateTip
  update: UpdateTip
  delete: DeleteTip
  getAll: GetTips
  getNext: GetNextTip
}

export function registerTipRoutes(app: FastifyInstance, useCases: TipUseCases): void {
  app.get<{ Querystring: { context?: string; categoryId?: string } }>(
    '/tips/next',
    async (request, reply) => {
      const context = (request.query.context ?? 'dashboard') as 'dashboard' | 'practice_start'
      const categoryId = request.query.categoryId ?? null
      const tip = await useCases.getNext.execute(context, categoryId)
      if (!tip) return reply.status(204).send()
      return reply.send(tip)
    },
  )

  app.get('/tips', async (_request, reply) => {
    const tips = await useCases.getAll.execute()
    return reply.send(tips)
  })

  app.post<{ Body: CreateTipData }>('/tips', async (request, reply) => {
    try {
      const tip = await useCases.create.execute(request.body)
      return reply.status(201).send(tip)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.patch<{ Params: { id: string }; Body: UpdateTipData }>(
    '/tips/:id',
    async (request, reply) => {
      try {
        const tip = await useCases.update.execute(request.params.id, request.body)
        return reply.send(tip)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/tips/:id', async (request, reply) => {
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
