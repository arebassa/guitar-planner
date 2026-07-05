import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerScaleTypeRoutes } from '../infrastructure/entrypoints/routes/scale-type.routes.js'
import { DatabaseScaleTypeAdapter } from '../infrastructure/adapters/scale-type/database-scale-type.adapter.js'
import { CreateScaleType } from '../application/usecases/CreateScaleType.js'
import { UpdateScaleType } from '../application/usecases/UpdateScaleType.js'
import { DeleteScaleType } from '../application/usecases/DeleteScaleType.js'
import { GetScaleTypes } from '../application/usecases/GetScaleTypes.js'
import { GetScaleType } from '../application/usecases/GetScaleType.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('ScaleType routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma

  beforeAll(async () => {
    await clean()
  })

  beforeEach(async () => {
    await clean()
  })

  afterAll(async () => {
    await clean()
    await p.$disconnect()
  })

  async function clean() {
    await p.scaleFingering.deleteMany()
    await p.degreesDrill.deleteMany()
    await p.scale.deleteMany()
    await p.scaleType.deleteMany()
  }

  async function buildApp() {
    const repo = new DatabaseScaleTypeAdapter(p)
    const app = await createApp()
    registerScaleTypeRoutes(app, {
      getAll: new GetScaleTypes(repo),
      getOne: new GetScaleType(repo),
      create: new CreateScaleType(repo),
      update: new UpdateScaleType(repo),
      delete: new DeleteScaleType(repo),
    })
    return app
  }

  async function createScaleType(name = 'Major') {
    return p.scaleType.create({ data: { name, intervals: [0, 2, 4, 5, 7, 9, 11] } })
  }

  it('POST /library/scale-types creates a scale type', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/scale-types',
      payload: { name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] })
  })

  it('POST /library/scale-types validates name and intervals', async () => {
    const app = await buildApp()

    const blankName = await app.inject({
      method: 'POST',
      url: '/library/scale-types',
      payload: { name: '', intervals: [0, 2] },
    })
    expect(blankName.statusCode).toBe(422)

    const unsortedIntervals = await app.inject({
      method: 'POST',
      url: '/library/scale-types',
      payload: { name: 'Bad', intervals: [2, 0] },
    })
    expect(unsortedIntervals.statusCode).toBe(422)

    const tooShort = await app.inject({
      method: 'POST',
      url: '/library/scale-types',
      payload: { name: 'One note', intervals: [0] },
    })
    expect(tooShort.statusCode).toBe(422)
  })

  it('GET /library/scale-types lists, filters, and reads one type with scale count', async () => {
    const app = await buildApp()
    const major = await createScaleType('Major')
    await createScaleType('Minor')
    await p.scale.create({ data: { root: 'C', scaleTypeId: major.id } })

    const all = await app.inject({ method: 'GET', url: '/library/scale-types' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(2)

    const filtered = await app.inject({ method: 'GET', url: '/library/scale-types?q=maj' })
    expect(filtered.json().map((t: { name: string }) => t.name)).toEqual(['Major'])

    const one = await app.inject({ method: 'GET', url: `/library/scale-types/${major.id}` })
    expect(one.statusCode).toBe(200)
    expect(one.json()).toMatchObject({ id: major.id, name: 'Major', scaleCount: 1 })

    const missing = await app.inject({ method: 'GET', url: '/library/scale-types/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('PATCH /library/scale-types/:id updates a scale type and validates input', async () => {
    const app = await buildApp()
    const scaleType = await createScaleType()

    const res = await app.inject({
      method: 'PATCH',
      url: `/library/scale-types/${scaleType.id}`,
      payload: { name: 'Ionian', intervals: [0, 2, 4, 5, 7, 9, 11] },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('Ionian')

    const invalid = await app.inject({
      method: 'PATCH',
      url: `/library/scale-types/${scaleType.id}`,
      payload: { intervals: [0] },
    })
    expect(invalid.statusCode).toBe(422)

    const missing = await app.inject({
      method: 'PATCH',
      url: '/library/scale-types/missing',
      payload: { name: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/scale-types/:id deletes unused types and blocks referenced ones', async () => {
    const app = await buildApp()
    const used = await createScaleType('Used')
    await p.scale.create({ data: { root: 'C', scaleTypeId: used.id } })

    const blocked = await app.inject({
      method: 'DELETE',
      url: `/library/scale-types/${used.id}`,
    })
    expect(blocked.statusCode).toBe(422)
    expect(blocked.json().scaleCount).toBe(1)

    const unused = await createScaleType('Unused')
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/scale-types/${unused.id}`,
    })
    expect(deleted.statusCode).toBe(200)
    expect(deleted.json()).toEqual({ deleted: true })

    const missing = await app.inject({ method: 'DELETE', url: '/library/scale-types/missing' })
    expect(missing.statusCode).toBe(404)
  })
})
