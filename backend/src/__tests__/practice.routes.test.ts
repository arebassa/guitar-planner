import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerTemplateRoutes } from '../infrastructure/entrypoints/routes/template.routes.js'
import { registerPracticeRoutes } from '../infrastructure/entrypoints/routes/practice.routes.js'
import { DatabaseTemplateAdapter } from '../infrastructure/adapters/template/database-template.adapter.js'
import { DatabasePracticeAdapter } from '../infrastructure/adapters/practice/database-practice.adapter.js'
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
import { DatabaseExecutionAdapter } from '../infrastructure/adapters/execution/database-execution.adapter.js'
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
import { BulkGeneratePractices } from '../application/usecases/BulkGeneratePractices.js'
import { CountPendingPractices } from '../application/usecases/CountPendingPractices.js'
import { BulkDiscardPractices } from '../application/usecases/BulkDiscardPractices.js'
import { UpdatePracticeSchedule } from '../application/usecases/UpdatePracticeSchedule.js'
import { GetPracticesByDate } from '../application/usecases/GetPracticesByDate.js'
import { GetUnscheduledPractices } from '../application/usecases/GetUnscheduledPractices.js'
import { GetPracticeLabels } from '../application/usecases/GetPracticeLabels.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Practice routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string
  let templateId: string
  let exerciseId: string

  beforeAll(async () => {
    await p.plannedExercise.deleteMany()
    await p.practice.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()

    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    categoryId = cat.id

    const ex = await p.exercise.create({
      data: {
        name: 'Escala mayor',
        difficulty: 3,
        categories: { create: { categoryId: cat.id } },
      },
    })
    expect(ex.id).toBeTruthy()
    exerciseId = ex.id
  })

  afterAll(async () => {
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

  async function createTemplate(app: Awaited<ReturnType<typeof buildApp>>) {
    const res = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina test',
        totalDurationMinutes: 60,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    expect(res.statusCode).toBe(201)
    templateId = res.json().id
    return templateId
  }

  it('POST /templates/:id/practices generates a practice with snapshot fields', async () => {
    const app = await buildApp()
    await createTemplate(app)

    const res = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    expect(res.statusCode).toBe(201)
    const practices = res.json()
    expect(Array.isArray(practices)).toBe(true)
    expect(practices).toHaveLength(1)

    const practice = practices[0]
    expect(practice.state).toBe('pending')
    expect(practice.type).toBe('normal')
    expect(practice.totalDurationMinutes).toBe(60)
    // ADR-0057: captured from the template at generation time, not a live join.
    expect(practice.snapshotTemplateName).toBe('Rutina test')
    expect(practice.plannedExercises).toHaveLength(1)

    const pe = practice.plannedExercises[0]
    expect(pe.snapshotExerciseName).toBe('Escala mayor')
    expect(pe.snapshotDifficulty).toBe(3)
    expect(pe.snapshotCategoryName).toBe('Técnica')
    expect(pe.inclusionReasonKey).toBeTruthy()
    expect(pe.plannedDurationSeconds).toBe(3600)
  })

  describe('exerciseInstructionsGateRecommended (issue #500, ADR-0068)', () => {
    it('is true on a generated Practice when the pinned Exercise recommends the gate', async () => {
      const app = await buildApp()
      const cat = await p.category.create({ data: { name: 'Gate cat', type: 'exercise' } })
      const ex = await p.exercise.create({
        data: {
          name: 'Gate exercise',
          difficulty: 2,
          instructions: '<p>Configura el capo.</p>',
          instructionsGateRecommended: true,
          categories: { create: { categoryId: cat.id } },
        },
      })

      try {
        const templateRes = await app.inject({
          method: 'POST',
          url: '/templates',
          payload: {
            name: 'Gate template',
            totalDurationMinutes: 30,
            blocks: [
              {
                exerciseId: ex.id,
                mode: 'pinned',
                durationPercent: 100,
                minExercises: 1,
                maxExercises: 1,
                order: 1,
              },
            ],
          },
        })
        expect(templateRes.statusCode).toBe(201)
        const gateTemplateId = templateRes.json().id

        const genRes = await app.inject({
          method: 'POST',
          url: `/templates/${gateTemplateId}/practices`,
        })
        expect(genRes.statusCode).toBe(201)
        const pe = genRes.json()[0].plannedExercises[0]
        expect(pe.exerciseInstructionsGateRecommended).toBe(true)
        expect(pe.exerciseInstructions).toBe('<p>Configura el capo.</p>')
      } finally {
        await p.plannedExercise.deleteMany({ where: { exerciseId: ex.id } })
        await p.exerciseCategory.deleteMany({ where: { exerciseId: ex.id } })
        await p.practiceTemplate.deleteMany({ where: { blocks: { some: { exerciseId: ex.id } } } })
        await p.exercise.delete({ where: { id: ex.id } })
        await p.category.delete({ where: { id: cat.id } })
      }
    })

    it('is false on a generated Practice when the Exercise does not recommend the gate', async () => {
      const app = await buildApp()
      const genRes = await app.inject({
        method: 'POST',
        url: `/templates/${templateId}/practices`,
      })
      const pe = genRes.json()[0].plannedExercises[0]
      expect(pe.exerciseInstructionsGateRecommended).toBe(false)
    })

    it('is true on a Quick Practice when the Exercise recommends the gate', async () => {
      const app = await buildApp()
      const cat = await p.category.create({ data: { name: 'Gate quick cat', type: 'exercise' } })
      const ex = await p.exercise.create({
        data: {
          name: 'Gate quick exercise',
          difficulty: 2,
          instructions: '<p>Lee esto primero.</p>',
          instructionsGateRecommended: true,
          categories: { create: { categoryId: cat.id } },
        },
      })

      let practiceId: string | undefined
      try {
        const res = await app.inject({
          method: 'POST',
          url: '/practices/quick',
          payload: { exerciseId: ex.id, plannedDurationMode: 'timed', plannedDurationSeconds: 300 },
        })
        expect(res.statusCode).toBe(201)
        practiceId = res.json().id
        const pe = res.json().plannedExercises[0]
        expect(pe.exerciseInstructionsGateRecommended).toBe(true)
        expect(pe.exerciseInstructions).toBe('<p>Lee esto primero.</p>')
      } finally {
        if (practiceId) {
          await p.plannedExercise.deleteMany({ where: { practiceId } })
          await p.practice.delete({ where: { id: practiceId } })
        }
        await p.exerciseCategory.deleteMany({ where: { exerciseId: ex.id } })
        await p.exercise.delete({ where: { id: ex.id } })
        await p.category.delete({ where: { id: cat.id } })
      }
    })
  })

  it('snapshotTemplateName does not change when the template is renamed afterwards (ADR-0057)', async () => {
    const app = await buildApp()
    await createTemplate(app)

    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id

    await app.inject({
      method: 'PATCH',
      url: `/templates/${templateId}`,
      payload: { name: 'Nombre renombrado' },
    })

    const res = await app.inject({ method: 'GET', url: `/practices/${practiceId}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().snapshotTemplateName).toBe('Rutina test')
  })

  it('POST /templates/:id/practices with ?count=2 generates 2 practices', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices?count=2`,
    })
    expect(res.statusCode).toBe(201)
    expect(res.json()).toHaveLength(2)
  })

  it('GET /practices returns pending practices with isOutdated flag', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/practices' })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((p: { isOutdated: boolean }) => typeof p.isOutdated === 'boolean')).toBe(true)
    expect(list.every((p: { state: string }) => p.state === 'pending')).toBe(true)
  })

  it('DELETE /practices/:id discards a pending practice', async () => {
    const app = await buildApp()
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id

    const res = await app.inject({ method: 'DELETE', url: `/practices/${practiceId}` })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({ method: 'GET', url: '/practices' })
    expect(getRes.json().find((p: { id: string }) => p.id === practiceId)).toBeUndefined()
  })

  it('POST /practices/:id/regenerate creates a new parallel practice', async () => {
    const app = await buildApp()
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const originalId = genRes.json()[0].id

    const res = await app.inject({
      method: 'POST',
      url: `/practices/${originalId}/regenerate`,
    })
    expect(res.statusCode).toBe(201)
    const newPractice = res.json()
    expect(newPractice.id).not.toBe(originalId)
    expect(newPractice.regeneratedFromId).toBe(originalId)
    expect(newPractice.state).toBe('pending')
  })

  it('DELETE /practices/:id returns 404 for unknown practice', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'DELETE', url: '/practices/nonexistent' })
    expect(res.statusCode).toBe(404)
  })

  it('GET /practices?status=completed,partially_completed returns history with duration fields', async () => {
    const app = await buildApp()

    // Generate and complete a practice
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id

    await app.inject({ method: 'POST', url: `/practices/${practiceId}/start` })
    const pe = genRes.json()[0].plannedExercises[0]
    await app.inject({
      method: 'POST',
      url: `/practices/${practiceId}/planned-exercises/${pe.id}/execute`,
      payload: { rating: 4, actualBpm: null, criteriaMet: null },
    })
    await app.inject({ method: 'POST', url: `/practices/${practiceId}/complete` })

    const res = await app.inject({
      method: 'GET',
      url: '/practices?status=completed,partially_completed',
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body).toHaveProperty('items')
    expect(body).toHaveProperty('total')
    expect(body).toHaveProperty('page')
    expect(body).toHaveProperty('pageSize')
    expect(body.items.length).toBeGreaterThan(0)

    const practice = body.items.find((p: { id: string }) => p.id === practiceId)
    expect(practice).toBeDefined()
    expect(['completed', 'partially_completed']).toContain(practice.state)
    expect(typeof practice.totalSessionDuration).toBe('number')
    expect(typeof practice.effectivePracticeDuration).toBe('number')
    expect(typeof practice.plannedRestTime).toBe('number')
    expect(typeof practice.manualPauseTime).toBe('number')
  })

  it('GET /practices?status=... excludes pending, in_progress, paused practices', async () => {
    const app = await buildApp()

    // generate a fresh pending practice
    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const pendingId = genRes.json()[0].id

    const res = await app.inject({
      method: 'GET',
      url: '/practices?status=completed,partially_completed',
    })
    const ids = res.json().items.map((p: { id: string }) => p.id)
    expect(ids).not.toContain(pendingId)

    // Cleanup
    await app.inject({ method: 'DELETE', url: `/practices/${pendingId}` })
  })

  it('GET /practices/:id returns practice with planned exercises', async () => {
    const app = await buildApp()

    const genRes = await app.inject({
      method: 'POST',
      url: `/templates/${templateId}/practices`,
    })
    const practiceId = genRes.json()[0].id

    const res = await app.inject({ method: 'GET', url: `/practices/${practiceId}` })
    expect(res.statusCode).toBe(200)
    const practice = res.json()
    expect(practice.id).toBe(practiceId)
    expect(Array.isArray(practice.plannedExercises)).toBe(true)
    expect(practice.plannedExercises.length).toBeGreaterThan(0)
  })

  it('GET /practices/:id returns 404 for unknown id', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/practices/nonexistent' })
    expect(res.statusCode).toBe(404)
  })

  it('POST /practices/quick creates a template-less, already in_progress Practice (ADR-0067)', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'timed', plannedDurationSeconds: 300 },
    })
    expect(res.statusCode).toBe(201)
    const practice = res.json()
    expect(practice.templateId).toBeNull()
    expect(practice.scheduledDate).toBeNull()
    expect(practice.state).toBe('in_progress')
    expect(practice.startedAt).toBeTruthy()
    expect(practice.plannedExercises).toHaveLength(1)
    expect(practice.plannedExercises[0].plannedDurationMode).toBe('timed')
    expect(practice.plannedExercises[0].plannedDurationSeconds).toBe(300)
    expect(practice.preStartCountdownSeconds).toBe(0)
  })

  it('POST /practices/quick accepts and stores a preStartCountdownSeconds', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: {
        exerciseId,
        plannedDurationMode: 'timed',
        plannedDurationSeconds: 300,
        preStartCountdownSeconds: 5,
      },
    })
    expect(res.statusCode).toBe(201)
    expect(res.json().preStartCountdownSeconds).toBe(5)
  })

  it('POST /practices/quick returns 400/422 for a preStartCountdownSeconds outside 0-10', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: {
        exerciseId,
        plannedDurationMode: 'timed',
        plannedDurationSeconds: 300,
        preStartCountdownSeconds: 11,
      },
    })
    expect([400, 422]).toContain(res.statusCode)
  })

  it('POST /practices/quick accepts an indefinite duration (plannedDurationSeconds: 0)', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'indefinite', plannedDurationSeconds: 0 },
    })
    expect(res.statusCode).toBe(201)
    const pe = res.json().plannedExercises[0]
    expect(pe.plannedDurationMode).toBe('indefinite')
    expect(pe.plannedDurationSeconds).toBe(0)
  })

  it('POST /practices/quick can be created while another Practice is already active (no exclusivity check)', async () => {
    const app = await buildApp()
    const first = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'timed', plannedDurationSeconds: 300 },
    })
    expect(first.statusCode).toBe(201)

    const second = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'timed', plannedDurationSeconds: 300 },
    })
    expect(second.statusCode).toBe(201)
    expect(second.json().id).not.toBe(first.json().id)
  })

  it('POST /practices/quick returns 404 for an unknown exerciseId', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: {
        exerciseId: 'nonexistent',
        plannedDurationMode: 'timed',
        plannedDurationSeconds: 300,
      },
    })
    expect(res.statusCode).toBe(404)
  })

  it('POST /practices/quick returns 400 for an invalid plannedDurationMode', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'bogus', plannedDurationSeconds: 300 },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /practices/quick returns 400 for a timed duration of 0 seconds', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: { exerciseId, plannedDurationMode: 'timed', plannedDurationSeconds: 0 },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /practices/quick returns 409 for an archived Exercise', async () => {
    const archived = await p.exercise.create({
      data: { name: 'Ejercicio archivado', difficulty: 2, archived: true },
    })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/practices/quick',
      payload: {
        exerciseId: archived.id,
        plannedDurationMode: 'timed',
        plannedDurationSeconds: 300,
      },
    })
    expect(res.statusCode).toBe(409)
  })

  it('plays a pinned template warm-ups first, then by physical intensity', async () => {
    const app = await buildApp()
    const prescribed = [
      { name: 'Libre', physicalIntensity: 0, isWarmup: false },
      { name: 'Suave', physicalIntensity: 2, isWarmup: false },
      { name: 'Estiramiento', physicalIntensity: 1, isWarmup: true },
      { name: 'Cejillas', physicalIntensity: 5, isWarmup: false },
      { name: 'Cromático', physicalIntensity: 3, isWarmup: true },
    ]
    const blocks = []
    for (const [order, data] of prescribed.entries()) {
      const exercise = await p.exercise.create({ data: { ...data, difficulty: 2 } })
      blocks.push({
        mode: 'pinned',
        exerciseId: exercise.id,
        durationMode: 'fixed',
        durationSeconds: 60,
        minExercises: 1,
        maxExercises: 1,
        order,
      })
    }
    const template = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: { name: 'Orden de ejecución', blocks },
    })

    const res = await app.inject({
      method: 'POST',
      url: '/practices/bulk-generate',
      payload: { slots: [{ templateId: template.json().id, date: '2031-05-05' }] },
    })

    expect(res.statusCode).toBeLessThan(300)
    const [practice] = res.json()
    expect(
      practice.plannedExercises.map(
        (e: { snapshotExerciseName: string }) => e.snapshotExerciseName,
      ),
    ).toEqual(['Cromático', 'Estiramiento', 'Cejillas', 'Suave', 'Libre'])
  })
})
