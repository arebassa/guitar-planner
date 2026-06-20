import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerExerciseRoutes } from '../infrastructure/entrypoints/routes/exercise.routes.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import { GetExercises } from '../application/usecases/GetExercises.js'
import { GetExercise } from '../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../application/usecases/DuplicateExercise.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient()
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
  })

  afterAll(async () => {
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  function buildApp() {
    const repo = new DatabaseExerciseAdapter(p)
    const app = createApp()
    registerExerciseRoutes(app, {
      create: new CreateExercise(repo),
      update: new UpdateExercise(repo),
      archive: new ArchiveExercise(repo),
      getAll: new GetExercises(repo),
      getOne: new GetExercise(repo),
      duplicate: new DuplicateExercise(repo),
    })
    return app
  }

  it('POST /exercises creates an exercise', async () => {
    const app = buildApp()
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
    const app = buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.statusCode).toBe(200)
    expect(Array.isArray(res.json())).toBe(true)
    expect(res.json().length).toBeGreaterThan(0)
  })

  it('GET /exercises?categoryId= filters by category', async () => {
    const app = buildApp()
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
    const app = buildApp()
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
    const app = buildApp()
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
    const app = buildApp()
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
    const app = buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.json().every((e: { archived: boolean }) => !e.archived)).toBe(true)
  })

  it('GET /exercises?archived=true includes archived', async () => {
    const app = buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises?archived=true' })
    expect(res.json().some((e: { archived: boolean }) => e.archived)).toBe(true)
  })

  it('POST /exercises/:id/duplicate creates an independent copy', async () => {
    const app = buildApp()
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
})
