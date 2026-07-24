import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerCategoryRoutes } from '../infrastructure/entrypoints/routes/category.routes.js'
import { DatabaseCategoryAdapter } from '../infrastructure/adapters/category/database-category.adapter.js'
import { CreateCategory } from '../application/usecases/CreateCategory.js'
import { UpdateCategory } from '../application/usecases/UpdateCategory.js'
import { ArchiveCategory } from '../application/usecases/ArchiveCategory.js'
import { DeleteCategory } from '../application/usecases/DeleteCategory.js'
import { GetCategories } from '../application/usecases/GetCategories.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Category routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma

  beforeAll(async () => {
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
  })

  afterAll(async () => {
    await p.block.deleteMany()
    await p.practiceTemplate.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseCategoryAdapter(p)
    const app = await createApp()
    registerCategoryRoutes(app, {
      create: new CreateCategory(repo),
      update: new UpdateCategory(repo),
      archive: new ArchiveCategory(repo),
      delete: new DeleteCategory(repo),
      getAll: new GetCategories(repo),
    })
    return app
  }

  it('POST /categories creates a root category', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Técnica', type: 'exercise', parentId: null },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Técnica')
    expect(body.archived).toBe(false)
    expect(body.id).toBeTypeOf('string')
  })

  it('GET /categories returns nested tree', async () => {
    const app = await buildApp()
    // Create parent first
    const createParent = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Parent', type: 'exercise', parentId: null },
    })
    const parent = createParent.json()

    // Create child
    await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Child', type: 'exercise', parentId: parent.id },
    })

    const res = await app.inject({ method: 'GET', url: '/categories' })
    expect(res.statusCode).toBe(200)
    const tree = res.json()
    expect(Array.isArray(tree)).toBe(true)

    const parentNode = tree.find((c: { id: string }) => c.id === parent.id)
    expect(parentNode).toBeDefined()
    expect(parentNode.children).toHaveLength(1)
    expect(parentNode.children[0].name).toBe('Child')
  })

  it('PATCH /categories/:id updates name', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Old Name', type: 'exercise', parentId: null },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/categories/${id}`,
      payload: { name: 'New Name' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('New Name')
  })

  it('POST /categories/:id/archive archives a category', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'To Archive', type: 'exercise', parentId: null },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/categories/${id}/archive` })
    expect(res.statusCode).toBe(200)
    expect(res.json().archived).toBe(true)
  })

  it('GET /categories excludes archived by default', async () => {
    const app = await buildApp()
    // Archive all then create one active
    await p.category.updateMany({ data: { archived: true } })
    await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Active', type: 'exercise', parentId: null },
    })

    const res = await app.inject({ method: 'GET', url: '/categories' })
    const tree = res.json()
    expect(tree.every((c: { archived: boolean }) => !c.archived)).toBe(true)
  })

  it('GET /categories?includeArchived=true includes archived', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/categories?includeArchived=true' })
    const tree = res.json()
    expect(tree.some((c: { archived: boolean }) => c.archived)).toBe(true)
  })

  it('DELETE /categories/:id deletes a category with none of the 3 conditions', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'To Delete', type: 'exercise', parentId: null },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'DELETE', url: `/categories/${id}` })
    expect(res.statusCode).toBe(204)

    const stillThere = await p.category.findUnique({ where: { id } })
    expect(stillThere).toBeNull()
  })

  it('DELETE /categories/:id returns 409 with has_tagged_exercises when an exercise is tagged', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Tagged', type: 'exercise', parentId: null },
    })
    const { id } = created.json()
    await p.exercise.create({
      data: { name: 'Ex', difficulty: 1, categories: { create: { categoryId: id } } },
    })

    const res = await app.inject({ method: 'DELETE', url: `/categories/${id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json().codes).toEqual(['has_tagged_exercises'])
  })

  it('DELETE /categories/:id returns 409 with has_child_categories when it has a subcategory', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Parent', type: 'exercise', parentId: null },
    })
    const { id } = created.json()
    await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Child', type: 'exercise', parentId: id },
    })

    const res = await app.inject({ method: 'DELETE', url: `/categories/${id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json().codes).toEqual(['has_child_categories'])
  })

  it('DELETE /categories/:id returns 409 with all applicable codes when multiple conditions apply', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Multi-blocked', type: 'exercise', parentId: null },
    })
    const { id } = created.json()
    await p.exercise.create({
      data: { name: 'Ex2', difficulty: 1, categories: { create: { categoryId: id } } },
    })
    const template = await p.practiceTemplate.create({
      data: { name: 'Tpl', totalDurationMinutes: 30 },
    })
    await p.block.create({
      data: {
        templateId: template.id,
        categoryId: id,
        minExercises: 1,
        maxExercises: 3,
        order: 0,
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/categories/${id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json().codes).toEqual(['has_tagged_exercises', 'has_blocks'])
  })

  it('PATCH /categories/:id returns 422 when parentId creates a cycle', async () => {
    const app = await buildApp()
    // Create: root → child
    const createRoot = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Root', type: 'exercise', parentId: null },
    })
    const root = createRoot.json()
    const createChild = await app.inject({
      method: 'POST',
      url: '/categories',
      payload: { name: 'Child', type: 'exercise', parentId: root.id },
    })
    const child = createChild.json()

    // Try to set root's parent to child → cycle
    const res = await app.inject({
      method: 'PATCH',
      url: `/categories/${root.id}`,
      payload: { parentId: child.id },
    })
    expect(res.statusCode).toBe(422)
  })
})
