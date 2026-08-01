import type { FastifyInstance } from 'fastify'
import type { GeneratePractice } from '../../../application/usecases/GeneratePractice.js'
import type { StartQuickPractice } from '../../../application/usecases/StartQuickPractice.js'
import type { GetPractices } from '../../../application/usecases/GetPractices.js'
import type { GetPracticesByDate } from '../../../application/usecases/GetPracticesByDate.js'
import type { GetUnscheduledPractices } from '../../../application/usecases/GetUnscheduledPractices.js'
import type { GetPracticeLabels } from '../../../application/usecases/GetPracticeLabels.js'
import type { GetPracticeHistory } from '../../../application/usecases/GetPracticeHistory.js'
import type { GetPracticeById } from '../../../application/usecases/GetPracticeById.js'
import type { DiscardPractice } from '../../../application/usecases/DiscardPractice.js'
import type { RegeneratePractice } from '../../../application/usecases/RegeneratePractice.js'
import type { StartPractice } from '../../../application/usecases/StartPractice.js'
import type { PausePractice } from '../../../application/usecases/PausePractice.js'
import type { ResumePractice } from '../../../application/usecases/ResumePractice.js'
import type { RecordExecution } from '../../../application/usecases/RecordExecution.js'
import type { SkipExercise } from '../../../application/usecases/SkipExercise.js'
import type { CompletePractice } from '../../../application/usecases/CompletePractice.js'
import type { EndRest } from '../../../application/usecases/EndRest.js'
import type { UpdatePracticeSchedule } from '../../../application/usecases/UpdatePracticeSchedule.js'
import type {
  BulkGeneratePractices,
  BulkSlot,
} from '../../../application/usecases/BulkGeneratePractices.js'
import type { CountPendingPractices } from '../../../application/usecases/CountPendingPractices.js'
import type { BulkDiscardPractices } from '../../../application/usecases/BulkDiscardPractices.js'
import type { ExecuteData, CompleteData } from '../../../domain/ports/execution.repository.js'

export interface PracticeUseCases {
  generate: GeneratePractice
  startQuick: StartQuickPractice
  getPending: GetPractices
  getPracticesByDate: GetPracticesByDate
  getUnscheduled: GetUnscheduledPractices
  getLabels: GetPracticeLabels
  getHistory: GetPracticeHistory
  getById: GetPracticeById
  discard: DiscardPractice
  regenerate: RegeneratePractice
  start: StartPractice
  pause: PausePractice
  resume: ResumePractice
  recordExecution: RecordExecution
  skip: SkipExercise
  complete: CompletePractice
  endRest: EndRest
  updateSchedule: UpdatePracticeSchedule
  bulkGenerate: BulkGeneratePractices
  countPending: CountPendingPractices
  bulkDiscard: BulkDiscardPractices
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

  app.post<{
    Body: {
      exerciseId: string
      plannedDurationMode: string
      plannedDurationSeconds: number
      preStartCountdownSeconds?: number
    }
  }>('/practices/quick', async (request, reply) => {
    try {
      const { exerciseId, plannedDurationMode, plannedDurationSeconds, preStartCountdownSeconds } =
        request.body
      if (!exerciseId) {
        return reply.status(400).send({ error: 'exerciseId is required' })
      }
      if (plannedDurationMode !== 'timed' && plannedDurationMode !== 'indefinite') {
        return reply
          .status(400)
          .send({ error: "plannedDurationMode must be 'timed' or 'indefinite'" })
      }
      const practice = await useCases.startQuick.execute(
        exerciseId,
        plannedDurationMode,
        plannedDurationSeconds,
        preStartCountdownSeconds ?? 0,
      )
      return reply.status(201).send(practice)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Body: { slots: BulkSlot[] } }>('/practices/bulk-generate', async (request, reply) => {
    try {
      const { slots } = request.body
      if (!Array.isArray(slots) || slots.length === 0) {
        return reply.status(400).send({ error: 'slots must be a non-empty array' })
      }
      const practices = await useCases.bulkGenerate.execute(slots)
      return reply.status(201).send(practices)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.get('/practices/labels', async (_request, reply) => {
    const labels = await useCases.getLabels.execute()
    return reply.send(labels)
  })

  app.get<{
    Querystring: {
      status?: string
      date?: string
      scheduledDate?: string
      page?: string
      pageSize?: string
    }
  }>('/practices', async (request, reply) => {
    const { status, date, scheduledDate, page: pageStr, pageSize: pageSizeStr } = request.query
    if (status === 'completed,partially_completed' || status === 'history') {
      const page = Math.max(1, parseInt(pageStr ?? '1', 10))
      const pageSize = Math.min(100, Math.max(1, parseInt(pageSizeStr ?? '20', 10)))
      const result = await useCases.getHistory.execute(page, pageSize)
      return reply.send(result)
    }
    if (date) {
      const parsed = new Date(date)
      if (isNaN(parsed.getTime())) return reply.status(400).send({ error: 'Invalid date' })
      const practices = await useCases.getPracticesByDate.execute(parsed)
      return reply.send(practices)
    }
    if (scheduledDate === 'none') {
      const practices = await useCases.getUnscheduled.execute()
      return reply.send(practices)
    }
    const practices = await useCases.getPending.execute()
    return reply.send(practices)
  })

  app.get<{ Params: { id: string } }>('/practices/:id', async (request, reply) => {
    try {
      const practice = await useCases.getById.execute(request.params.id)
      return reply.send(practice)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      return reply.status(status).send({ error: msg })
    }
  })

  app.patch<{
    Params: { id: string }
    Body: { scheduledDate?: string | null; label?: string | null }
  }>('/practices/:id', async (request, reply) => {
    try {
      const { scheduledDate, label } = request.body
      const practice = await useCases.updateSchedule.execute(request.params.id, {
        scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
        label: label ?? null,
      })
      return reply.send(practice)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.get<{ Querystring: { from?: string; to?: string; weekdays?: string } }>(
    '/practices/pending/count',
    async (request, reply) => {
      const { from, to, weekdays } = request.query
      if (!from || !to) return reply.status(400).send({ error: 'from and to are required' })
      const fromDate = new Date(from)
      const toDate = new Date(to)
      if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime()))
        return reply.status(400).send({ error: 'Invalid date format' })
      fromDate.setHours(0, 0, 0, 0)
      toDate.setHours(23, 59, 59, 999)
      const parsedWeekdays = weekdays
        ? weekdays
            .split(',')
            .map(Number)
            .filter((n) => n >= 1 && n <= 7)
        : []
      const count = await useCases.countPending.execute(fromDate, toDate, parsedWeekdays)
      return reply.send({ count })
    },
  )

  app.delete<{ Querystring: { from?: string; to?: string; weekdays?: string } }>(
    '/practices/pending',
    async (request, reply) => {
      const { from, to, weekdays } = request.query
      if (!from || !to) return reply.status(400).send({ error: 'from and to are required' })
      const fromDate = new Date(from)
      const toDate = new Date(to)
      if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime()))
        return reply.status(400).send({ error: 'Invalid date format' })
      fromDate.setHours(0, 0, 0, 0)
      toDate.setHours(23, 59, 59, 999)
      const parsedWeekdays = weekdays
        ? weekdays
            .split(',')
            .map(Number)
            .filter((n) => n >= 1 && n <= 7)
        : []
      await useCases.bulkDiscard.execute(fromDate, toDate, parsedWeekdays)
      return reply.status(204).send()
    },
  )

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

  app.post<{ Params: { id: string } }>('/practices/:id/start', async (request, reply) => {
    try {
      const practice = await useCases.start.execute(request.params.id)
      return reply.status(200).send(practice)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/practices/:id/pause', async (request, reply) => {
    try {
      await useCases.pause.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/practices/:id/resume', async (request, reply) => {
    try {
      await useCases.resume.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string }; Body: CompleteData }>(
    '/practices/:id/complete',
    async (request, reply) => {
      try {
        const practice = await useCases.complete.execute(request.params.id, request.body)
        return reply.status(200).send(practice)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.post<{ Params: { id: string; pexId: string }; Body: ExecuteData }>(
    '/practices/:id/planned-exercises/:pexId/execute',
    async (request, reply) => {
      try {
        const practice = await useCases.recordExecution.execute(
          request.params.id,
          request.params.pexId,
          request.body,
        )
        return reply.status(200).send(practice)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.post<{ Params: { id: string; pexId: string } }>(
    '/practices/:id/planned-exercises/:pexId/skip',
    async (request, reply) => {
      try {
        const practice = await useCases.skip.execute(request.params.id, request.params.pexId)
        return reply.status(200).send(practice)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )

  app.post<{ Params: { id: string }; Querystring: { skipped?: string } }>(
    '/practices/:id/rest/end',
    async (request, reply) => {
      try {
        const skipped = request.query.skipped === 'true'
        await useCases.endRest.execute(request.params.id, skipped)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        const status = (err as { status?: number }).status ?? 400
        return reply.status(status).send({ error: msg })
      }
    },
  )
}
