import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerExerciseRoutes } from '../infrastructure/entrypoints/routes/exercise.routes.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { DatabaseCatalogAdapter } from '../infrastructure/adapters/catalog/database-catalog.adapter.js'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import { GetExercises } from '../application/usecases/GetExercises.js'
import { GetExercise } from '../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../application/usecases/DuplicateExercise.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Exercise routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string

  beforeAll(async () => {
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    const cat = await p.category.create({
      data: { name: 'Técnica', type: 'exercise' },
    })
    categoryId = cat.id
    await p.catalogValue.createMany({
      data: [
        {
          catalog: 'repertoire_status',
          key: 'reading',
          i18nKey: 'catalog.repertoire_status.reading',
          sortOrder: 1,
        },
        {
          catalog: 'repertoire_status',
          key: 'memorization',
          i18nKey: 'catalog.repertoire_status.memorization',
          sortOrder: 2,
        },
        {
          catalog: 'repertoire_status',
          key: 'cleaning',
          i18nKey: 'catalog.repertoire_status.cleaning',
          sortOrder: 3,
        },
        {
          catalog: 'repertoire_status',
          key: 'tempo',
          i18nKey: 'catalog.repertoire_status.tempo',
          sortOrder: 4,
        },
        {
          catalog: 'repertoire_status',
          key: 'interpretation',
          i18nKey: 'catalog.repertoire_status.interpretation',
          sortOrder: 5,
        },
        {
          catalog: 'repertoire_status',
          key: 'maintenance',
          i18nKey: 'catalog.repertoire_status.maintenance',
          sortOrder: 6,
        },
      ],
      skipDuplicates: true,
    })
  })

  afterAll(async () => {
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseExerciseAdapter(p)
    const catalog = new DatabaseCatalogAdapter(p)
    const registry = new ExerciseTypeRegistryAdapter()
    registry.register(new FreeExerciseTypePlugin())
    registry.register(new RepertoireExerciseTypePlugin())
    const app = await createApp()
    registerExerciseRoutes(app, {
      create: new CreateExercise(repo, catalog, registry),
      update: new UpdateExercise(repo, catalog),
      archive: new ArchiveExercise(repo),
      getAll: new GetExercises(repo),
      getOne: new GetExercise(repo),
      duplicate: new DuplicateExercise(repo),
    })
    return app
  }

  it('POST /exercises creates an exercise', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Escala mayor', difficulty: 3, categoryIds: [categoryId] },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Escala mayor')
    expect(body.difficulty).toBe(3)
    expect(body.archived).toBe(false)
    expect(body.categories).toHaveLength(1)
    expect(body.categories[0].id).toBe(categoryId)
  })

  it('GET /exercises returns list', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.statusCode).toBe(200)
    expect(Array.isArray(res.json())).toBe(true)
    expect(res.json().length).toBeGreaterThan(0)
  })

  it('GET /exercises?categoryId= filters by category', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `/exercises?categoryId=${categoryId}` })
    expect(res.statusCode).toBe(200)
    expect(
      res
        .json()
        .every((e: { categories: { id: string }[] }) =>
          e.categories.some((c) => c.id === categoryId),
        ),
    ).toBe(true)
  })

  it('GET /exercises/:id returns full detail', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Arpegio', difficulty: 4, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'GET', url: `/exercises/${id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(id)
  })

  it('PATCH /exercises/:id updates fields', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Old', difficulty: 2, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/exercises/${id}`,
      payload: { name: 'New', difficulty: 5 },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('New')
    expect(res.json().difficulty).toBe(5)
  })

  it('POST /exercises/:id/archive archives the exercise', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'To Archive', difficulty: 1, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/archive` })
    expect(res.statusCode).toBe(200)
    expect(res.json().archived).toBe(true)
  })

  it('GET /exercises excludes archived by default', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.json().every((e: { archived: boolean }) => !e.archived)).toBe(true)
  })

  it('GET /exercises?archived=true includes archived', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises?archived=true' })
    expect(res.json().some((e: { archived: boolean }) => e.archived)).toBe(true)
  })

  it('POST /exercises/:id/duplicate creates an independent copy', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Original', difficulty: 3, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/duplicate` })
    expect(res.statusCode).toBe(201)
    expect(res.json().id).not.toBe(id)
    expect(res.json().name).toContain('Original')
  })

  it('POST /exercises creates a repertoire exercise with all fields', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Romance Anónimo',
        difficulty: 3,
        categoryIds: [categoryId],
        type: 'repertoire',
        title: 'Romance Anónimo',
        artistComposer: 'Anónimo',
        section: 'Intro',
        repertoireStatusKey: 'reading',
        currentBpm: 60,
        targetBpm: 100,
      },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.type).toBe('repertoire')
    expect(body.title).toBe('Romance Anónimo')
    expect(body.artistComposer).toBe('Anónimo')
    expect(body.repertoireStatusKey).toBe('reading')
    expect(body.currentBpm).toBe(60)
    expect(body.targetBpm).toBe(100)
  })

  it('POST /exercises with invalid repertoireStatusKey returns 422', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Test',
        difficulty: 3,
        categoryIds: [categoryId],
        repertoireStatusKey: 'not_a_real_status',
      },
    })
    expect(res.statusCode).toBe(422)
  })

  it('POST /exercises/:id/duplicate copies repertoire fields', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Pieza',
        difficulty: 3,
        categoryIds: [categoryId],
        type: 'repertoire',
        title: 'La Pieza',
        repertoireStatusKey: 'tempo',
        currentBpm: 80,
        targetBpm: 120,
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/duplicate` })
    expect(res.statusCode).toBe(201)
    const copy = res.json()
    expect(copy.type).toBe('repertoire')
    expect(copy.title).toBe('La Pieza')
    expect(copy.repertoireStatusKey).toBe('tempo')
    expect(copy.currentBpm).toBe(80)
    expect(copy.targetBpm).toBe(120)
  })
})
