import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerDashboardRoutes } from '../infrastructure/entrypoints/routes/dashboard.routes.js'
import { registerTemplateRoutes } from '../infrastructure/entrypoints/routes/template.routes.js'
import { registerPracticeRoutes } from '../infrastructure/entrypoints/routes/practice.routes.js'
import { DatabaseDashboardAdapter } from '../infrastructure/adapters/dashboard/database-dashboard.adapter.js'
import { DatabasePracticeAdapter } from '../infrastructure/adapters/practice/database-practice.adapter.js'
import { DatabaseExecutionAdapter } from '../infrastructure/adapters/execution/database-execution.adapter.js'
import { DatabaseTemplateAdapter } from '../infrastructure/adapters/template/database-template.adapter.js'
import { DatabaseTipAdapter } from '../infrastructure/adapters/tips/database-tip.adapter.js'
import { WeightedRandomTipSelector } from '../infrastructure/adapters/tips/weighted-random-tip-selector.js'
import { WeightedScoringAdapter } from '../infrastructure/adapters/scoring/weighted-scoring.adapter.js'
import { DEFAULT_SCORING_CONFIG } from '../infrastructure/adapters/scoring/ScoringConfig.js'
import { GetDashboard } from '../application/usecases/GetDashboard.js'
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
import { DatabaseVariationAdapter } from '../infrastructure/adapters/variation/database-variation.adapter.js'
import { CreateTemplate } from '../application/usecases/CreateTemplate.js'
import { UpdateTemplate } from '../application/usecases/UpdateTemplate.js'
import { ArchiveTemplate } from '../application/usecases/ArchiveTemplate.js'
import { DeleteTemplate } from '../application/usecases/DeleteTemplate.js'
import { DuplicateTemplate } from '../application/usecases/DuplicateTemplate.js'
import { GetTemplates } from '../application/usecases/GetTemplates.js'
import { GetTemplate } from '../application/usecases/GetTemplate.js'
import { GetBlockWarnings } from '../application/usecases/GetBlockWarnings.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Dashboard routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string
  let templateId: string

  beforeAll(async () => {
    await p.plannedExercise.deleteMany()
    await p.practice.deleteMany()
    await p.tip.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()

    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    categoryId = cat.id
    await p.exercise.create({
      data: {
        name: 'Escala mayor',
        difficulty: 3,
        categories: { create: { categoryId: cat.id } },
      },
    })
  })

  afterAll(async () => {
    await p.plannedExercise.deleteMany()
    await p.practice.deleteMany()
    await p.tip.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const practiceRepo = new DatabasePracticeAdapter(p)
    const executionRepo = new DatabaseExecutionAdapter(p)
    const templateRepo = new DatabaseTemplateAdapter(p)
    const dashRepo = new DatabaseDashboardAdapter(p)
    const tipRepo = new DatabaseTipAdapter(p)
    const selector = new WeightedRandomTipSelector()
    const scoring = new WeightedScoringAdapter(DEFAULT_SCORING_CONFIG)
    const generate = new GeneratePractice(
      templateRepo,
      practiceRepo,
      scoring,
      DEFAULT_SCORING_CONFIG.varietyGateRecentCount,
    )
    const app = await createApp()
    registerDashboardRoutes(app, new GetDashboard(dashRepo, tipRepo, selector))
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

  async function createTemplate(app: Awaited<ReturnType<typeof buildApp>>) {
    const res = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina test',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 2, order: 1 }],
      },
    })
    templateId = res.json().id
    return templateId
  }

  it('GET /dashboard returns weekly goal, pending count, and null tip when none exist', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/dashboard' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body).toHaveProperty('weeklyGoal')
    expect(body).toHaveProperty('activePractice')
    expect(body).toHaveProperty('pendingCount')
    expect(body).toHaveProperty('tip')
    expect(body.weeklyGoal).toHaveProperty('completed')
    expect(body.weeklyGoal).toHaveProperty('partial')
    expect(body.weeklyGoal).toHaveProperty('partialWeight')
    expect(body.weeklyGoal).toHaveProperty('goal')
    expect(body.tip).toBeNull()
  })

  it('GET /dashboard reflects correct weekly counts after completing a practice', async () => {
    const app = await buildApp()
    await createTemplate(app)

    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id
    const pe = genRes.json()[0].plannedExercises[0]

    await app.inject({ method: 'POST', url: `/practices/${practiceId}/start` })
    await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/planned-exercises/${pe.id}/execute`,
      payload: { rating: 4, actualBpm: null, criteriaMet: null },
    })
    await app.inject({ method: 'POST', url: `/practices/${practiceId}/complete` })

    const res = await app.inject({ method: 'GET', url: '/dashboard' })
    const body = res.json()
    expect(body.weeklyGoal.completed).toBeGreaterThanOrEqual(1)
  })

  it('GET /dashboard shows active practice when one is in_progress', async () => {
    const app = await buildApp()

    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id
    await app.inject({ method: 'POST', url: `/practices/${practiceId}/start` })

    const res = await app.inject({ method: 'GET', url: '/dashboard' })
    const body = res.json()
    expect(body.activePractice).not.toBeNull()
    expect(body.activePractice.id).toBe(practiceId)
    expect(body.activePractice.state).toBe('in_progress')
  })

  it('GET /dashboard tip is null when no active tips exist', async () => {
    const app = await buildApp()
    await p.tip.updateMany({ data: { active: false } })

    const res = await app.inject({ method: 'GET', url: '/dashboard' })
    expect(res.json().tip).toBeNull()
  })
})
