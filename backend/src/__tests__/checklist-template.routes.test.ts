import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerChecklistTemplateRoutes } from '../infrastructure/entrypoints/routes/checklist-template.routes.js'
import { DatabaseChecklistTemplateAdapter } from '../infrastructure/adapters/checklist-template/database-checklist-template.adapter.js'
import { CreateChecklistTemplate } from '../application/usecases/CreateChecklistTemplate.js'
import { UpdateChecklistTemplate } from '../application/usecases/UpdateChecklistTemplate.js'
import { DeleteChecklistTemplate } from '../application/usecases/DeleteChecklistTemplate.js'
import { GetChecklistTemplates } from '../application/usecases/GetChecklistTemplates.js'
import { GetChecklistTemplate } from '../application/usecases/GetChecklistTemplate.js'
import { GetChecklistTemplateTags } from '../application/usecases/GetChecklistTemplateTags.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('ChecklistTemplate routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma

  beforeAll(async () => {
    await p.checklistTemplate.deleteMany()
  })

  afterAll(async () => {
    await p.checklistTemplate.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseChecklistTemplateAdapter(p)
    const app = await createApp()
    registerChecklistTemplateRoutes(app, {
      create: new CreateChecklistTemplate(repo),
      update: new UpdateChecklistTemplate(repo),
      delete: new DeleteChecklistTemplate(repo),
      getAll: new GetChecklistTemplates(repo),
      getOne: new GetChecklistTemplate(repo),
      getTags: new GetChecklistTemplateTags(repo),
    })
    return app
  }

  it('POST /library/checklist-templates creates a template', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: {
        name: 'Scale practice',
        description: 'Daily scale routine',
        tags: ['scales', 'daily'],
        items: ['Play C major', 'Play G major'],
      },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Scale practice')
    expect(body.description).toBe('Daily scale routine')
    expect(body.tags).toEqual(['scales', 'daily'])
    expect(body.items).toEqual(['Play C major', 'Play G major'])
    expect(body.id).toBeTruthy()
    expect(body.createdAt).toBeTruthy()
  })

  it('POST /library/checklist-templates returns 422 when name is missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: { items: ['Step 1'] },
    })
    expect(res.statusCode).toBe(422)
  })

  it('POST /library/checklist-templates returns 422 when items is empty', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: { name: 'Empty', items: [] },
    })
    expect(res.statusCode).toBe(422)
  })

  it('GET /library/checklist-templates lists all templates', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/library/checklist-templates' })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
  })

  it('GET /library/checklist-templates filters by name query', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/library/checklist-templates?q=Scale',
    })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(list.every((t: { name: string }) => t.name.toLowerCase().includes('scale'))).toBe(true)
  })

  it('GET /library/checklist-templates/tags returns unique sorted tags', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/library/checklist-templates/tags',
    })
    expect(res.statusCode).toBe(200)
    const tags = res.json()
    expect(Array.isArray(tags)).toBe(true)
    expect(tags).toContain('scales')
    expect(tags).toContain('daily')
  })

  it('GET /library/checklist-templates/:id returns a template', async () => {
    const app = await buildApp()
    const createRes = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: { name: 'Get me', items: ['Do this'] },
    })
    const id = createRes.json().id

    const res = await app.inject({
      method: 'GET',
      url: `/library/checklist-templates/${id}`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('Get me')
  })

  it('GET /library/checklist-templates/:id returns 404 for unknown id', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/library/checklist-templates/nonexistent-id',
    })
    expect(res.statusCode).toBe(404)
  })

  it('PUT /library/checklist-templates/:id updates a template', async () => {
    const app = await buildApp()
    const createRes = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: { name: 'Original', items: ['Step A'] },
    })
    const id = createRes.json().id

    const res = await app.inject({
      method: 'PUT',
      url: `/library/checklist-templates/${id}`,
      payload: { name: 'Updated', items: ['Step A', 'Step B'] },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.name).toBe('Updated')
    expect(body.items).toEqual(['Step A', 'Step B'])
  })

  it('PUT /library/checklist-templates/:id returns 404 for unknown id', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'PUT',
      url: '/library/checklist-templates/nonexistent-id',
      payload: { name: 'Nope' },
    })
    expect(res.statusCode).toBe(404)
  })

  it('DELETE /library/checklist-templates/:id removes the template', async () => {
    const app = await buildApp()
    const createRes = await app.inject({
      method: 'POST',
      url: '/library/checklist-templates',
      payload: { name: 'To delete', items: ['Gone'] },
    })
    const id = createRes.json().id

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/checklist-templates/${id}`,
    })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({
      method: 'GET',
      url: `/library/checklist-templates/${id}`,
    })
    expect(getRes.statusCode).toBe(404)
  })

  it('DELETE /library/checklist-templates/:id returns 404 for unknown id', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'DELETE',
      url: '/library/checklist-templates/nonexistent-id',
    })
    expect(res.statusCode).toBe(404)
  })
})
