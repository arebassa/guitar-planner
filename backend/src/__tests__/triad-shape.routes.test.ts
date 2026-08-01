import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerTriadShapeRoutes } from '../infrastructure/entrypoints/routes/triad-shape.routes.js'
import { DatabaseTriadShapeAdapter } from '../infrastructure/adapters/triad-shape/database-triad-shape.adapter.js'
import { GetAllTriadShapes } from '../application/usecases/GetAllTriadShapes.js'
import { GetTriadShape } from '../application/usecases/GetTriadShape.js'
import { UpdateTriadShape } from '../application/usecases/UpdateTriadShape.js'
import { RestoreTriadShape } from '../application/usecases/RestoreTriadShape.js'
import { computeCanonicalTriadShapeNotes } from '../domain/services/triad-shape-math.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Triad Shape routes (integration)', () => {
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
    await p.triadShape.deleteMany()
  }

  async function buildApp() {
    const repo = new DatabaseTriadShapeAdapter(p)
    const app = await createApp()
    registerTriadShapeRoutes(app, {
      getAll: new GetAllTriadShapes(repo),
      getOne: new GetTriadShape(repo),
      update: new UpdateTriadShape(repo),
      restore: new RestoreTriadShape(repo),
    })
    return app
  }

  async function createShape(
    overrides: { quality?: string; stringSet?: string; inversion?: string } = {},
  ) {
    const quality = overrides.quality ?? 'major'
    const stringSet = overrides.stringSet ?? '4-3-2'
    const inversion = overrides.inversion ?? 'root'
    return p.triadShape.create({
      data: {
        quality,
        stringSet,
        inversion,
        notes: computeCanonicalTriadShapeNotes(
          quality as never,
          stringSet as never,
          inversion as never,
        ) as object,
        source: 'seed',
      },
    })
  }

  it('GET /library/triad-shapes returns all shapes', async () => {
    await createShape({ quality: 'major', stringSet: '4-3-2', inversion: 'root' })
    await createShape({ quality: 'minor', stringSet: '5-4-3', inversion: 'first' })
    const app = await buildApp()

    const res = await app.inject({ method: 'GET', url: '/library/triad-shapes' })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body).toHaveLength(2)
  })

  it('GET /library/triad-shapes/:id returns the shape', async () => {
    const shape = await createShape()
    const app = await buildApp()

    const res = await app.inject({ method: 'GET', url: `/library/triad-shapes/${shape.id}` })

    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(shape.id)
  })

  it('GET /library/triad-shapes/:id 404s when missing', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/library/triad-shapes/does-not-exist' })
    expect(res.statusCode).toBe(404)
  })

  it('PUT /library/triad-shapes/:id updates the notes and persists them', async () => {
    const shape = await createShape({ quality: 'major', stringSet: '4-3-2', inversion: 'root' })
    const app = await buildApp()
    const newNotes = [
      { string: 4, fretOffset: 0 },
      { string: 3, fretOffset: 1 },
      { string: 2, fretOffset: 2 },
    ]

    const res = await app.inject({
      method: 'PUT',
      url: `/library/triad-shapes/${shape.id}`,
      payload: { notes: newNotes },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().notes).toEqual(newNotes)

    const reloaded = await p.triadShape.findUnique({ where: { id: shape.id } })
    expect(reloaded!.notes).toEqual(newNotes)
  })

  it('PUT /library/triad-shapes/:id rejects invalid notes with 422', async () => {
    const shape = await createShape({ quality: 'major', stringSet: '4-3-2', inversion: 'root' })
    const app = await buildApp()

    const res = await app.inject({
      method: 'PUT',
      url: `/library/triad-shapes/${shape.id}`,
      payload: {
        notes: [
          { string: 4, fretOffset: 3 },
          { string: 3, fretOffset: 2 },
          { string: 2, fretOffset: 1 },
        ], // no string at fretOffset 0
      },
    })

    expect(res.statusCode).toBe(422)
  })

  it('POST /library/triad-shapes/:id/restore recomputes the canonical fingering', async () => {
    const shape = await createShape({ quality: 'minor', stringSet: '3-2-1', inversion: 'second' })
    const app = await buildApp()

    // Corrupt it first, same as a hand-edit gone wrong.
    await app.inject({
      method: 'PUT',
      url: `/library/triad-shapes/${shape.id}`,
      payload: {
        notes: [
          { string: 3, fretOffset: 0 },
          { string: 2, fretOffset: 4 },
          { string: 1, fretOffset: 2 },
        ],
      },
    })

    const res = await app.inject({
      method: 'POST',
      url: `/library/triad-shapes/${shape.id}/restore`,
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().notes).toEqual(computeCanonicalTriadShapeNotes('minor', '3-2-1', 'second'))
  })

  it('POST /library/triad-shapes/:id/restore 404s when missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/library/triad-shapes/does-not-exist/restore',
    })
    expect(res.statusCode).toBe(404)
  })

  it('has no create or delete routes — the 48 combinations are fixed', async () => {
    const app = await buildApp()

    const createRes = await app.inject({
      method: 'POST',
      url: '/library/triad-shapes',
      payload: { quality: 'major', stringSet: '4-3-2', inversion: 'root' },
    })
    expect(createRes.statusCode).toBe(404)

    const shape = await createShape()
    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/library/triad-shapes/${shape.id}`,
    })
    expect(deleteRes.statusCode).toBe(404)
  })
})
