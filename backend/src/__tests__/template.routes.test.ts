import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerTemplateRoutes } from '../infrastructure/entrypoints/routes/template.routes.js'
import { DatabaseTemplateAdapter } from '../infrastructure/adapters/template/database-template.adapter.js'
import { DatabaseVariationAdapter } from '../infrastructure/adapters/variation/database-variation.adapter.js'
import { DeleteVariation } from '../application/usecases/DeleteVariation.js'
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

describe('Template routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string

  beforeAll(async () => {
    await p.practice.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    categoryId = cat.id
  })

  afterAll(async () => {
    await p.practice.deleteMany()
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseTemplateAdapter(p)
    const app = await createApp()
    registerTemplateRoutes(app, {
      create: new CreateTemplate(repo, new DatabaseVariationAdapter(p)),
      update: new UpdateTemplate(repo, new DatabaseVariationAdapter(p)),
      archive: new ArchiveTemplate(repo),
      delete: new DeleteTemplate(repo),
      duplicate: new DuplicateTemplate(repo),
      getAll: new GetTemplates(repo),
      getOne: new GetTemplate(repo),
      getBlockWarnings: new GetBlockWarnings(repo, new DatabaseVariationAdapter(p)),
    })
    return app
  }

  it('POST /templates creates a template with 3 blocks summing to 100%', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina completa',
        totalDurationMinutes: 60,
        restBetweenExercises: true,
        restDurationSeconds: 30,
        blocks: [
          { categoryId, durationPercent: 50, minExercises: 2, maxExercises: 5, order: 1 },
          { categoryId, durationPercent: 30, minExercises: 1, maxExercises: 3, order: 2 },
          { categoryId, durationPercent: 20, minExercises: 1, maxExercises: 2, order: 3 },
        ],
      },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Rutina completa')
    expect(body.blocks).toHaveLength(3)
    expect(body.archived).toBe(false)
    expect(body.blocks[0].categoryName).toBe('Técnica')
  })

  it('POST /templates returns 422 when block percentages do not sum to 100', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Mala rutina',
        totalDurationMinutes: 60,
        blocks: [
          { categoryId, durationPercent: 60, minExercises: 2, maxExercises: 5, order: 1 },
          { categoryId, durationPercent: 30, minExercises: 1, maxExercises: 3, order: 2 },
        ],
      },
    })
    expect(res.statusCode).toBe(422)
    expect(res.json().error).toMatch(/sum to 100/)
  })

  it('GET /templates lists active templates', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/templates' })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((t: { archived: boolean }) => !t.archived)).toBe(true)
  })

  it('GET /templates/:id returns template with all blocks', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina detalle',
        totalDurationMinutes: 45,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 3, maxExercises: 6, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'GET', url: `/templates/${id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(id)
    expect(res.json().blocks).toHaveLength(1)
  })

  it('PATCH /templates/:id updates name and replaces blocks', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Original',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 2, maxExercises: 4, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/templates/${id}`,
      payload: {
        name: 'Actualizada',
        blocks: [
          { categoryId, durationPercent: 60, minExercises: 2, maxExercises: 4, order: 1 },
          { categoryId, durationPercent: 40, minExercises: 1, maxExercises: 2, order: 2 },
        ],
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('Actualizada')
    expect(res.json().blocks).toHaveLength(2)
  })

  it('PATCH /templates/:id returns 422 when new blocks do not sum to 100', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Para update inválido',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 2, maxExercises: 4, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/templates/${id}`,
      payload: {
        blocks: [{ categoryId, durationPercent: 70, minExercises: 2, maxExercises: 4, order: 1 }],
      },
    })
    expect(res.statusCode).toBe(422)
  })

  it('POST /templates/:id/archive archives the template', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Para archivar',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/templates/${id}/archive` })
    expect(res.statusCode).toBe(200)
    expect(res.json().archived).toBe(true)
  })

  it('DELETE /templates/:id deletes a template with no generated practices', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Para borrar',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'DELETE', url: `/templates/${id}` })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({ method: 'GET', url: `/templates/${id}` })
    expect(getRes.statusCode).toBe(404)
  })

  it('DELETE /templates/:id returns 409 when the template has a generated practice', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Con historial',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    const { id } = created.json()
    await p.practice.create({
      data: { templateId: id, state: 'completed', type: 'normal', totalDurationMinutes: 30 },
    })

    const res = await app.inject({ method: 'DELETE', url: `/templates/${id}` })
    expect(res.statusCode).toBe(409)

    const getRes = await app.inject({ method: 'GET', url: `/templates/${id}` })
    expect(getRes.statusCode).toBe(200)
  })

  it('GET /templates excludes archived by default, includes with ?archived=true', async () => {
    const app = await buildApp()
    const activeRes = await app.inject({ method: 'GET', url: '/templates' })
    expect(activeRes.json().every((t: { archived: boolean }) => !t.archived)).toBe(true)

    const allRes = await app.inject({ method: 'GET', url: '/templates?archived=true' })
    expect(allRes.json().some((t: { archived: boolean }) => t.archived)).toBe(true)
  })

  it('POST /templates/:id/duplicate creates an independent copy', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Original para duplicar',
        totalDurationMinutes: 45,
        longRestEveryNExercises: 3,
        blocks: [
          { categoryId, durationPercent: 70, minExercises: 2, maxExercises: 5, order: 1 },
          { categoryId, durationPercent: 30, minExercises: 1, maxExercises: 2, order: 2 },
        ],
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/templates/${id}/duplicate` })
    expect(res.statusCode).toBe(201)
    const copy = res.json()
    expect(copy.id).not.toBe(id)
    expect(copy.name).toContain('copia')
    expect(copy.blocks).toHaveLength(2)
    expect(copy.longRestEveryNExercises).toBe(3)
  })

  it('POST /templates persists preStartCountdownSeconds, defaulting to 0 when omitted', async () => {
    const app = await buildApp()

    const withValue = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Con cuenta atrás',
        totalDurationMinutes: 30,
        preStartCountdownSeconds: 5,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    expect(withValue.json().preStartCountdownSeconds).toBe(5)

    const withoutValue = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Sin cuenta atrás',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    expect(withoutValue.json().preStartCountdownSeconds).toBe(0)
  })

  it('POST /templates returns 422 when preStartCountdownSeconds is out of range', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rango inválido',
        totalDurationMinutes: 30,
        preStartCountdownSeconds: 11,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    expect(res.statusCode).toBe(422)
  })

  it('PATCH /templates/:id updates preStartCountdownSeconds', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Para actualizar cuenta atrás',
        totalDurationMinutes: 30,
        blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 3, order: 1 }],
      },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/templates/${id}`,
      payload: { preStartCountdownSeconds: 8 },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().preStartCountdownSeconds).toBe(8)

    const invalid = await app.inject({
      method: 'PATCH',
      url: `/templates/${id}`,
      payload: { preStartCountdownSeconds: -1 },
    })
    expect(invalid.statusCode).toBe(422)
  })

  it('GET /templates/:id/block-warnings returns warnings for under-stocked blocks', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Rutina con advertencias',
        totalDurationMinutes: 30,
        blocks: [
          { categoryId, durationPercent: 100, minExercises: 10, maxExercises: 15, order: 1 },
        ],
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'GET', url: `/templates/${id}/block-warnings` })
    expect(res.statusCode).toBe(200)
    const warnings = res.json()
    expect(Array.isArray(warnings)).toBe(true)
    expect(warnings[0].minExercises).toBe(10)
    expect(warnings[0].eligibleCount).toBe(0)
  })

  it('GET /templates/:id/block-warnings counts only what generation would pick', async () => {
    const app = await buildApp()
    const parent = await p.category.create({ data: { name: 'Padre', type: 'exercise' } })
    const child = await p.category.create({
      data: { name: 'Hija', type: 'exercise', parentId: parent.id },
    })
    await p.exercise.create({
      data: {
        name: 'En las dos',
        difficulty: 2,
        categories: { create: [{ categoryId: parent.id }, { categoryId: child.id }] },
      },
    })
    await p.exercise.create({
      data: {
        name: 'Bloqueado',
        difficulty: 2,
        temporaryBlockUntil: new Date('2999-01-01'),
        categories: { create: { categoryId: parent.id } },
      },
    })
    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Recuento',
        totalDurationMinutes: 30,
        blocks: [
          {
            categoryId: parent.id,
            durationPercent: 100,
            minExercises: 2,
            maxExercises: 5,
            order: 1,
          },
        ],
      },
    })

    const res = await app.inject({
      method: 'GET',
      url: `/templates/${created.json().id}/block-warnings`,
    })

    expect(res.json()).toMatchObject([{ kind: 'category', eligibleCount: 1 }])
  })

  it('pins a Variation through create and duplicate, and blocks its deletion', async () => {
    const app = await buildApp()
    const exercise = await p.exercise.create({
      data: { name: 'Rasgueo', difficulty: 2, categories: { create: { categoryId } } },
    })
    const variation = await p.variation.create({
      data: { exerciseId: exercise.id, name: '80 BPM', state: 'accepted', bpm: 80 },
    })

    const created = await app.inject({
      method: 'POST',
      url: '/templates',
      payload: {
        name: 'Con variación',
        totalDurationMinutes: 10,
        blocks: [
          {
            mode: 'pinned',
            exerciseId: exercise.id,
            variationId: variation.id,
            durationPercent: 100,
            minExercises: 1,
            maxExercises: 1,
            order: 1,
          },
        ],
      },
    })
    expect(created.statusCode).toBe(201)
    expect(created.json().blocks[0]).toMatchObject({
      variationId: variation.id,
      variationName: '80 BPM',
    })

    const copy = await app.inject({
      method: 'POST',
      url: `/templates/${created.json().id}/duplicate`,
    })
    expect(copy.json().blocks[0].variationId).toBe(variation.id)

    const repo = new DatabaseVariationAdapter(p)
    await expect(new DeleteVariation(repo).execute(variation.id)).rejects.toMatchObject({
      status: 409,
    })
  })

  it('keeps the source given on creation through read and edit (ADR-0077)', async () => {
    const app = await buildApp()
    const body = {
      name: 'Fuente',
      totalDurationMinutes: 10,
      blocks: [{ categoryId, durationPercent: 100, minExercises: 1, maxExercises: 1, order: 1 }],
    }
    const create = (extra: object) =>
      app.inject({ method: 'POST', url: '/templates', payload: { ...body, ...extra } })

    expect((await create({})).json().source).toBe('user')
    expect((await create({ source: 'seed' })).statusCode).toBe(422)
    const created = await create({ source: 'assistant' })
    expect(created.json().source).toBe('assistant')

    const url = `/templates/${created.json().id}`
    await app.inject({ method: 'PATCH', url, payload: { name: 'Editada', source: 'user' } })
    expect((await app.inject({ method: 'GET', url })).json().source).toBe('assistant')
  })
})
