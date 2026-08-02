import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerScaleRoutes } from '../infrastructure/entrypoints/routes/scale.routes.js'
import { DatabaseScaleAdapter } from '../infrastructure/adapters/scale/database-scale.adapter.js'
import { DatabaseScaleTypeAdapter } from '../infrastructure/adapters/scale-type/database-scale-type.adapter.js'
import { CreateScale } from '../application/usecases/CreateScale.js'
import { UpdateScale } from '../application/usecases/UpdateScale.js'
import { DeleteScale } from '../application/usecases/DeleteScale.js'
import { GetScales } from '../application/usecases/GetScales.js'
import { GetScale } from '../application/usecases/GetScale.js'
import {
  AddScaleFingering,
  DeleteScaleFingering,
  ReorderScaleFingerings,
  UpdateScaleFingering,
} from '../application/usecases/ManageScaleFingering.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11]
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10]
const POSITIONS = [
  { string: 6, fret: 8, isRoot: true, finger: 2 },
  { string: 5, fret: 7, isRoot: false, finger: 1 },
] as const

describe('Scale routes (integration)', () => {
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
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.scaleFingering.deleteMany()
    await p.degreesDrill.deleteMany()
    await p.scale.deleteMany()
    await p.scaleType.deleteMany()
  }

  async function buildApp() {
    const scaleRepo = new DatabaseScaleAdapter(p)
    const scaleTypeRepo = new DatabaseScaleTypeAdapter(p)
    const app = await createApp()
    registerScaleRoutes(app, {
      create: new CreateScale(scaleRepo, scaleTypeRepo),
      update: new UpdateScale(scaleRepo, scaleTypeRepo),
      delete: new DeleteScale(scaleRepo),
      getAll: new GetScales(scaleRepo),
      getOne: new GetScale(scaleRepo),
      addFingering: new AddScaleFingering(scaleRepo),
      updateFingering: new UpdateScaleFingering(scaleRepo),
      deleteFingering: new DeleteScaleFingering(scaleRepo),
      reorderFingerings: new ReorderScaleFingerings(scaleRepo),
    })
    return app
  }

  async function createScaleType(name = 'Major', intervals = MAJOR_INTERVALS) {
    return p.scaleType.create({ data: { name, intervals } })
  }

  async function createScale(root = 'C', scaleTypeId?: string) {
    const type = scaleTypeId ? null : await createScaleType()
    return p.scale.create({
      data: { root, scaleTypeId: scaleTypeId ?? type!.id },
      include: { scaleType: true, fingerings: true },
    })
  }

  it('POST /library/scales creates a scale and derives its display name', async () => {
    const app = await buildApp()
    const scaleType = await createScaleType()

    const res = await app.inject({
      method: 'POST',
      url: '/library/scales',
      payload: { root: 'C', scaleTypeId: scaleType.id },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      root: 'C',
      scaleTypeId: scaleType.id,
      name: 'C Major',
      scaleType: { name: 'Major', intervals: MAJOR_INTERVALS },
      fingerings: [],
    })
  })

  it('POST /library/scales returns 422 for invalid root or unknown scale type', async () => {
    const app = await buildApp()

    const invalidRoot = await app.inject({
      method: 'POST',
      url: '/library/scales',
      payload: { root: 'H', scaleTypeId: 'missing' },
    })
    expect(invalidRoot.statusCode).toBe(422)

    const unknownType = await app.inject({
      method: 'POST',
      url: '/library/scales',
      payload: { root: 'C', scaleTypeId: 'missing' },
    })
    expect(unknownType.statusCode).toBe(422)
  })

  it('GET /library/scales lists and filters by query, root, and scale type', async () => {
    const app = await buildApp()
    const major = await createScaleType('Major', MAJOR_INTERVALS)
    const minor = await createScaleType('Minor', MINOR_INTERVALS)
    await createScale('C', major.id)
    await createScale('D', minor.id)

    const all = await app.inject({ method: 'GET', url: '/library/scales' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(2)

    const byName = await app.inject({ method: 'GET', url: '/library/scales?q=c%20major' })
    expect(byName.json().map((s: { name: string }) => s.name)).toEqual(['C Major'])

    const byRoot = await app.inject({ method: 'GET', url: '/library/scales?root=D' })
    expect(byRoot.json().map((s: { root: string }) => s.root)).toEqual(['D'])

    const byType = await app.inject({
      method: 'GET',
      url: `/library/scales?scaleTypeId=${minor.id}`,
    })
    expect(byType.json().map((s: { scaleTypeId: string }) => s.scaleTypeId)).toEqual([minor.id])
  })

  it('GET /library/scales/:id returns one scale or 404', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const res = await app.inject({ method: 'GET', url: `/library/scales/${scale.id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(scale.id)

    const missing = await app.inject({ method: 'GET', url: '/library/scales/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('PATCH /library/scales/:id updates root and validates inputs', async () => {
    const app = await buildApp()
    const major = await createScaleType('Major', MAJOR_INTERVALS)
    const minor = await createScaleType('Minor', MINOR_INTERVALS)
    const scale = await createScale('C', major.id)

    const res = await app.inject({
      method: 'PATCH',
      url: `/library/scales/${scale.id}`,
      payload: { root: 'D', scaleTypeId: minor.id },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ root: 'D', scaleTypeId: minor.id, name: 'D Minor' })

    const invalid = await app.inject({
      method: 'PATCH',
      url: `/library/scales/${scale.id}`,
      payload: { root: 'H' },
    })
    expect(invalid.statusCode).toBe(422)

    const missing = await app.inject({
      method: 'PATCH',
      url: '/library/scales/missing',
      payload: { root: 'E' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/scales/:id deletes an unreferenced scale', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const res = await app.inject({ method: 'DELETE', url: `/library/scales/${scale.id}` })
    expect(res.statusCode).toBe(204)

    const getDeleted = await app.inject({ method: 'GET', url: `/library/scales/${scale.id}` })
    expect(getDeleted.statusCode).toBe(404)

    const missing = await app.inject({ method: 'DELETE', url: '/library/scales/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/scales/:id blocks deletion when referenced by an exercise', async () => {
    const app = await buildApp()
    const scale = await createScale()
    const category = await p.category.create({ data: { name: 'Cat', type: 'exercise' } })
    await p.exercise.create({
      data: {
        name: 'Scales exercise',
        difficulty: 1,
        type: 'scales',
        payload: { version: 1, scaleId: scale.id, displayMode: 'notes', direction: 'ascending' },
        categories: { create: [{ categoryId: category.id }] },
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/library/scales/${scale.id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({ method: 'GET', url: `/library/scales/${scale.id}` })
    expect(stillThere.statusCode).toBe(200)
  })

  it('manages scale fingerings through nested routes', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const create = await app.inject({
      method: 'POST',
      url: `/library/scales/${scale.id}/fingerings`,
      payload: {
        label: 'Box 1',
        startFret: 7,
        positions: POSITIONS,
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({
      scaleId: scale.id,
      label: 'Box 1',
      order: 1,
      startFret: 7,
      fretSpan: 5,
      positions: POSITIONS,
    })

    const second = await app.inject({
      method: 'POST',
      url: `/library/scales/${scale.id}/fingerings`,
      payload: {
        label: 'Box 2',
        startFret: 10,
        fretSpan: 4,
        positions: POSITIONS,
      },
    })
    expect(second.statusCode).toBe(201)
    expect(second.json().order).toBe(2)

    const update = await app.inject({
      method: 'PATCH',
      url: `/library/scales/${scale.id}/fingerings/${create.json().id}`,
      payload: { label: 'Updated Box', startFret: 8, fretSpan: 6 },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ label: 'Updated Box', startFret: 8, fretSpan: 6 })

    const reorder = await app.inject({
      method: 'PATCH',
      url: `/library/scales/${scale.id}/fingerings/reorder`,
      payload: { orderedIds: [second.json().id, create.json().id] },
    })
    expect(reorder.statusCode).toBe(204)

    const get = await app.inject({ method: 'GET', url: `/library/scales/${scale.id}` })
    expect(get.json().fingerings.map((f: { id: string }) => f.id)).toEqual([
      second.json().id,
      create.json().id,
    ])

    const remove = await app.inject({
      method: 'DELETE',
      url: `/library/scales/${scale.id}/fingerings/${create.json().id}`,
    })
    expect(remove.statusCode).toBe(204)
  })

  it('returns validation errors for invalid fingering payloads', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const noRoot = await app.inject({
      method: 'POST',
      url: `/library/scales/${scale.id}/fingerings`,
      payload: {
        label: 'No root',
        startFret: 1,
        positions: [{ string: 1, fret: 1, isRoot: false }],
      },
    })
    expect(noRoot.statusCode).toBe(422)

    const badString = await app.inject({
      method: 'POST',
      url: `/library/scales/${scale.id}/fingerings`,
      payload: {
        label: 'Bad string',
        startFret: 1,
        positions: [{ string: 7, fret: 1, isRoot: true }],
      },
    })
    expect(badString.statusCode).toBe(422)

    const missingScale = await app.inject({
      method: 'POST',
      url: '/library/scales/missing/fingerings',
      payload: {
        label: 'Missing scale',
        startFret: 1,
        positions: POSITIONS,
      },
    })
    expect(missingScale.statusCode).toBe(404)
  })
})
