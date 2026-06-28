import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerTipRoutes } from '../infrastructure/entrypoints/routes/tip.routes.js'
import { DatabaseTipAdapter } from '../infrastructure/adapters/tips/database-tip.adapter.js'
import { WeightedRandomTipSelector } from '../infrastructure/adapters/tips/weighted-random-tip-selector.js'
import { CreateTip } from '../application/usecases/CreateTip.js'
import { UpdateTip } from '../application/usecases/UpdateTip.js'
import { DeleteTip } from '../application/usecases/DeleteTip.js'
import { GetTips } from '../application/usecases/GetTips.js'
import { GetNextTip } from '../application/usecases/GetNextTip.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Tip routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma

  beforeAll(async () => {
    await p.tip.deleteMany()
  })

  afterAll(async () => {
    await p.tip.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseTipAdapter(p)
    const selector = new WeightedRandomTipSelector()
    const app = await createApp()
    registerTipRoutes(app, {
      create: new CreateTip(repo),
      update: new UpdateTip(repo),
      delete: new DeleteTip(repo),
      getAll: new GetTips(repo),
      getNext: new GetNextTip(repo, selector),
    })
    return app
  }

  it('POST /tips creates a tip', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/tips',
      payload: { content: 'Practise slowly first' },
    })
    expect(res.statusCode).toBe(201)
    const tip = res.json()
    expect(tip.content).toBe('Practise slowly first')
    expect(tip.active).toBe(true)
    expect(tip.timesShown).toBe(0)
  })

  it('GET /tips lists all tips with display stats', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/tips' })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
    expect(list[0]).toHaveProperty('timesShown')
    expect(list[0]).toHaveProperty('active')
  })

  it('GET /tips/next returns a tip and updates display stats', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/tips/next?context=dashboard' })
    expect(res.statusCode).toBe(200)
    const tip = res.json()
    expect(tip.timesShown).toBe(1)
    expect(tip.lastShown).not.toBeNull()
  })

  it('GET /tips/next returns 204 when no active tips', async () => {
    const app = await buildApp()
    await p.tip.updateMany({ data: { active: false } })

    const res = await app.inject({ method: 'GET', url: '/tips/next?context=dashboard' })
    expect(res.statusCode).toBe(204)

    await p.tip.updateMany({ data: { active: true } })
  })

  it('PATCH /tips/:id updates content and active', async () => {
    const app = await buildApp()
    const createRes = await app.inject({
      method: 'POST',
      url: '/tips',
      payload: { content: 'Old content' },
    })
    const id = createRes.json().id

    const res = await app.inject({
      method: 'PATCH',
      url: `/tips/${id}`,
      payload: { content: 'New content', active: false },
    })
    expect(res.statusCode).toBe(200)
    const updated = res.json()
    expect(updated.content).toBe('New content')
    expect(updated.active).toBe(false)
  })

  it('DELETE /tips/:id removes the tip', async () => {
    const app = await buildApp()
    const createRes = await app.inject({
      method: 'POST',
      url: '/tips',
      payload: { content: 'To delete' },
    })
    const id = createRes.json().id

    const res = await app.inject({ method: 'DELETE', url: `/tips/${id}` })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({ method: 'GET', url: '/tips' })
    expect(getRes.json().find((t: { id: string }) => t.id === id)).toBeUndefined()
  })

  it('DELETE /tips/:id returns 404 for unknown tip', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'DELETE', url: '/tips/nonexistent' })
    expect(res.statusCode).toBe(404)
  })
})
