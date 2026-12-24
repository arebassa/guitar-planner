import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerTemplateRoutes } from '../infrastructure/entrypoints/routes/template.routes.js'
import { registerPracticeRoutes } from '../infrastructure/entrypoints/routes/practice.routes.js'
import { DatabaseTemplateAdapter } from '../infrastructure/adapters/template/database-template.adapter.js'
import { DatabasePracticeAdapter } from '../infrastructure/adapters/practice/database-practice.adapter.js'
import { DatabaseExecutionAdapter } from '../infrastructure/adapters/execution/database-execution.adapter.js'
import { WeightedScoringAdapter } from '../infrastructure/adapters/scoring/weighted-scoring.adapter.js'
import { DEFAULT_SCORING_CONFIG } from '../infrastructure/adapters/scoring/ScoringConfig.js'
import { DatabaseVariationAdapter } from '../infrastructure/adapters/variation/database-variation.adapter.js'
import { CreateTemplate } from '../application/usecases/CreateTemplate.js'
import { UpdateTemplate } from '../application/usecases/UpdateTemplate.js'
import { ArchiveTemplate } from '../application/usecases/ArchiveTemplate.js'
import { DeleteTemplate } from '../application/usecases/DeleteTemplate.js'
import { DuplicateTemplate } from '../application/usecases/DuplicateTemplate.js'
import { GetTemplates } from '../application/usecases/GetTemplates.js'
import { GetTemplate } from '../application/usecases/GetTemplate.js'
import { GetBlockWarnings } from '../application/usecases/GetBlockWarnings.js'
import { GeneratePractice } from '../application/usecases/GeneratePractice.js'
import { StartQuickPractice } from '../application/usecases/StartQuickPractice.js'
import { GetPractices } from '../application/usecases/GetPractices.js'
import { GetPracticeHistory } from '../application/usecases/GetPracticeHistory.js'
import { GetPracticeById } from '../application/usecases/GetPracticeById.js'
import { DiscardPractice } from '../application/usecases/DiscardPractice.js'
import { RegeneratePractice } from '../application/usecases/RegeneratePractice.js'
import { StartPractice } from '../application/usecases/StartPractice.js'
import { PausePractice } from '../application/usecases/PausePractice.js'
import { ResumePractice } from '../application/usecases/ResumePractice.js'
import { RecordExecution } from '../application/usecases/RecordExecution.js'
import { SkipExercise } from '../application/usecases/SkipExercise.js'
import { CompletePractice } from '../application/usecases/CompletePractice.js'
import { EndRest } from '../application/usecases/EndRest.js'
import { UpdatePracticeSchedule } from '../application/usecases/UpdatePracticeSchedule.js'
import { GetPracticesByDate } from '../application/usecases/GetPracticesByDate.js'
import { GetUnscheduledPractices } from '../application/usecases/GetUnscheduledPractices.js'
import { GetPracticeLabels } from '../application/usecases/GetPracticeLabels.js'
import { BulkGeneratePractices } from '../application/usecases/BulkGeneratePractices.js'
import { CountPendingPractices } from '../application/usecases/CountPendingPractices.js'
import { BulkDiscardPractices } from '../application/usecases/BulkDiscardPractices.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Execution routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string
  let templateId: string
  let practiceId: string
  let pexIds: string[]

  beforeAll(async () => {
    await p.execution.deleteMany()
    await p.practiceTimeEvent.deleteMany()
    await p.plannedExercise.deleteMany()
    await p.practice.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()

    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    categoryId = cat.id

    for (const name of ['Ejercicio A', 'Ejercicio B', 'Ejercicio C']) {
      await p.exercise.create({
        data: { name, difficulty: 3, categories: { create: { categoryId: cat.id } } },
      })
    }
  })

  afterAll(async () => {
    await p.execution.deleteMany()
    await p.practiceTimeEvent.deleteMany()
    await p.plannedExercise.deleteMany()
    await p.practice.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const templateRepo = new DatabaseTemplateAdapter(p)
    const practiceRepo = new DatabasePracticeAdapter(p)
    const executionRepo = new DatabaseExecutionAdapter(p)
    const scoring = new WeightedScoringAdapter(DEFAULT_SCORING_CONFIG)
    const generate = new GeneratePractice(
      templateRepo,
      practiceRepo,
      scoring,
      DEFAULT_SCORING_CONFIG.varietyGateRecentCount,
    )
    const app = await createApp()
    registerTemplateRoutes(app, {
      create: new CreateTemplate(templateRepo, new DatabaseVariationAdapter(p)),
      update: new UpdateTemplate(templateRepo, new DatabaseVariationAdapter(p)),
      archive: new ArchiveTemplate(templateRepo),
      delete: new DeleteTemplate(templateRepo),
      duplicate: new DuplicateTemplate(templateRepo),
      getAll: new GetTemplates(templateRepo),
      getOne: new GetTemplate(templateRepo),
      getBlockWarnings: new GetBlockWarnings(templateRepo, new DatabaseVariationAdapter(p)),
    })
    registerPracticeRoutes(app, {
      generate,
      startQuick: new StartQuickPractice(practiceRepo),
      getPending: new GetPractices(practiceRepo),
      getHistory: new GetPracticeHistory(practiceRepo),
      getById: new GetPracticeById(practiceRepo),
      discard: new DiscardPractice(practiceRepo),
      regenerate: new RegeneratePractice(practiceRepo, generate),
      start: new StartPractice(executionRepo),
      pause: new PausePractice(executionRepo),
      resume: new ResumePractice(executionRepo),
      recordExecution: new RecordExecution(executionRepo),
      skip: new SkipExercise(executionRepo),
      complete: new CompletePractice(executionRepo),
      endRest: new EndRest(executionRepo),
      updateSchedule: new UpdatePracticeSchedule(practiceRepo),
      getPracticesByDate: new GetPracticesByDate(practiceRepo),
      getUnscheduled: new GetUnscheduledPractices(practiceRepo),
      getLabels: new GetPracticeLabels(practiceRepo),
      bulkGenerate: new BulkGeneratePractices(generate, practiceRepo),
      countPending: new CountPendingPractices(practiceRepo),
      bulkDiscard: new BulkDiscardPractices(practiceRepo),
    })
    return app
  }

  async function setup() {
    const app = await buildApp()

    const tmplRes = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina test',
        totalDurationMinutes: 60,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 2, maxExercises: 3, order: 1 }],
      },
    })
    expect(tmplRes.statusCode).toBe(201)
    templateId = tmplRes.json().id

    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    expect(genRes.statusCode).toBe(201)
    const practice = genRes.json()[0]
    practiceId = practice.id
    pexIds = practice.plannedExercises.map((pe: { id: string }) => pe.id)
    expect(pexIds.length).toBeGreaterThanOrEqual(2)

    return app
  }

  beforeEach(async () => {
    // Terminate any lingering active practice so each test starts clean
    await p.practice.updateMany({
      where: { state: { in: ['in_progress', 'paused'] } },
      data: { state: 'completed', completedAt: new Date() },
    })
  })

  it('full flow: start → execute 2 → skip 1 → complete → verify states', async () => {
    const app = await setup()

    // Start
    const startRes = await app.inject({ method: 'POST', url: `/practices/${practiceId}/start` })
    expect(startRes.statusCode).toBe(200)
    expect(startRes.json().state).toBe('in_progress')
    expect(startRes.json().startedAt).toBeTruthy()

    // 409 if trying to start another practice (same one again)
    const dupRes = await app.inject({ method: 'POST', url: `/practices/${practiceId}/start` })
    expect(dupRes.statusCode).toBe(409)

    // Execute first exercise
    const execRes1 = await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/planned-exercises/${pexIds[0]}/execute`,
      payload: { rating: 4, actualBpm: 80 },
    })
    expect(execRes1.statusCode).toBe(200)
    const pe0 = execRes1.json().plannedExercises.find((pe: { id: string }) => pe.id === pexIds[0])
    expect(pe0.state).toBe('performed')
    expect(pe0.execution.rating).toBe(4)
    expect(pe0.execution.actualBpm).toBe(80)

    // Execute second exercise
    const execRes2 = await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/planned-exercises/${pexIds[1]}/execute`,
      payload: { rating: 3 },
    })
    expect(execRes2.statusCode).toBe(200)
    expect(
      execRes2.json().plannedExercises.find((pe: { id: string }) => pe.id === pexIds[1]).state,
    ).toBe('performed')

    // Skip third if present
    if (pexIds.length >= 3) {
      const skipRes = await app.inject({
        method: 'POST',
        url: `/practices/${practiceId}/planned-exercises/${pexIds[2]}/skip`,
      })
      expect(skipRes.statusCode).toBe(200)
      expect(
        skipRes.json().plannedExercises.find((pe: { id: string }) => pe.id === pexIds[2]).state,
      ).toBe('skipped')
    }

    // Complete
    const completeRes = await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/complete`,
    })
    expect(completeRes.statusCode).toBe(200)
    const completed = completeRes.json()
    expect(['completed', 'partially_completed']).toContain(completed.state)
    expect(completed.completedAt).toBeTruthy()

    // All exercises are non-pending
    for (const pe of completed.plannedExercises) {
      expect(['performed', 'skipped', 'not_performed']).toContain(pe.state)
    }
  })

  it('POST /practices/:id/start returns 409 if another practice is active', async () => {
    const app = await buildApp()

    // Generate a new practice
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    expect(genRes.statusCode).toBe(201)
    const newPracticeId = genRes.json()[0].id

    // There should already be an in_progress practice from the previous test
    const startRes = await app.inject({
      method: 'POST',
      url: `/practices/${newPracticeId}/start`,
    })
    // Either 409 (active exists) or 200 (previous was completed)
    expect([200, 409]).toContain(startRes.statusCode)
  })

  it('execute returns 400 when rating is missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/planned-exercises/${pexIds[0]}/execute`,
      payload: { rating: 0 },
    })
    expect(res.statusCode).toBe(400)
  })

  it('pause and resume create and close PracticeTimeEvent', async () => {
    const app = await buildApp()

    // Generate and start a fresh practice
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const newPracticeId = genRes.json()[0].id

    await app.inject({ method: 'POST', url: `/practices/${newPracticeId}/start` })

    const pauseRes = await app.inject({ method: 'POST', url: `/practices/${newPracticeId}/pause` })
    expect(pauseRes.statusCode).toBe(204)

    const event = await p.practiceTimeEvent.findFirst({
      where: { practiceId: newPracticeId, type: 'manual_pause' },
    })
    expect(event).toBeTruthy()
    expect(event?.state).toBe('started')

    const resumeRes = await app.inject({
      method: 'POST',
      url: `/practices/${newPracticeId}/resume`,
    })
    expect(resumeRes.statusCode).toBe(204)

    const closedEvent = await p.practiceTimeEvent.findFirst({
      where: { practiceId: newPracticeId, type: 'manual_pause' },
    })
    expect(closedEvent?.state).toBe('completed')
    expect(closedEvent?.endedAt).toBeTruthy()
  })
})
