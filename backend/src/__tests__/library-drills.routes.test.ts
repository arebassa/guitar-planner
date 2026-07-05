import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerFretboardDrillRoutes } from '../infrastructure/entrypoints/routes/fretboard-drill.routes.js'
import { registerSweepDrillRoutes } from '../infrastructure/entrypoints/routes/sweep-drill.routes.js'
import { registerDegreesDrillRoutes } from '../infrastructure/entrypoints/routes/degrees-drill.routes.js'
import { DatabaseFretboardDrillAdapter } from '../infrastructure/adapters/fretboard-drill/database-fretboard-drill.adapter.js'
import { DatabaseSweepDrillAdapter } from '../infrastructure/adapters/sweep-drill/database-sweep-drill.adapter.js'
import { DatabaseDegreesDrillAdapter } from '../infrastructure/adapters/degrees-drill/database-degrees-drill.adapter.js'
import { CreateFretboardDrill } from '../application/usecases/CreateFretboardDrill.js'
import { UpdateFretboardDrill } from '../application/usecases/UpdateFretboardDrill.js'
import { DeleteFretboardDrill } from '../application/usecases/DeleteFretboardDrill.js'
import { GetFretboardDrills } from '../application/usecases/GetFretboardDrills.js'
import { GetFretboardDrill } from '../application/usecases/GetFretboardDrill.js'
import { CreateSweepDrill } from '../application/usecases/CreateSweepDrill.js'
import { UpdateSweepDrill } from '../application/usecases/UpdateSweepDrill.js'
import { DeleteSweepDrill } from '../application/usecases/DeleteSweepDrill.js'
import { ListSweepDrills } from '../application/usecases/ListSweepDrills.js'
import { GetSweepDrill } from '../application/usecases/GetSweepDrill.js'
import { CreateDegreesDrill } from '../application/usecases/CreateDegreesDrill.js'
import { UpdateDegreesDrill } from '../application/usecases/UpdateDegreesDrill.js'
import { DeleteDegreesDrill } from '../application/usecases/DeleteDegreesDrill.js'
import { ListDegreesDrills } from '../application/usecases/ListDegreesDrills.js'
import { GetDegreesDrill } from '../application/usecases/GetDegreesDrill.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const TIMER = { mode: 'countdown', seconds: 30 }
const FREE_TIMER = { mode: 'free' }
const ANSWER_MODE = { mode: 'pool_only' }

describe('Library drill routes (integration)', () => {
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
    await p.degreesDrill.deleteMany()
    await p.scale.deleteMany()
    await p.scaleType.deleteMany()
    await p.fretboardDrill.deleteMany()
    await p.sweepDrill.deleteMany()
  }

  async function buildApp() {
    const fretboardRepo = new DatabaseFretboardDrillAdapter(p)
    const sweepRepo = new DatabaseSweepDrillAdapter(p)
    const degreesRepo = new DatabaseDegreesDrillAdapter(p)
    const app = await createApp()
    registerFretboardDrillRoutes(app, {
      create: new CreateFretboardDrill(fretboardRepo),
      update: new UpdateFretboardDrill(fretboardRepo),
      delete: new DeleteFretboardDrill(fretboardRepo),
      getAll: new GetFretboardDrills(fretboardRepo),
      getOne: new GetFretboardDrill(fretboardRepo),
    })
    registerSweepDrillRoutes(app, {
      create: new CreateSweepDrill(sweepRepo),
      update: new UpdateSweepDrill(sweepRepo),
      delete: new DeleteSweepDrill(sweepRepo),
      getAll: new ListSweepDrills(sweepRepo),
      getOne: new GetSweepDrill(sweepRepo),
    })
    registerDegreesDrillRoutes(app, {
      create: new CreateDegreesDrill(degreesRepo),
      update: new UpdateDegreesDrill(degreesRepo),
      delete: new DeleteDegreesDrill(degreesRepo),
      getAll: new ListDegreesDrills(degreesRepo),
      getOne: new GetDegreesDrill(degreesRepo),
    })
    return app
  }

  async function createScale() {
    const scaleType = await p.scaleType.create({
      data: { name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
    })
    return p.scale.create({ data: { root: 'C', scaleTypeId: scaleType.id } })
  }

  it('covers fretboard drill CRUD and validation', async () => {
    const app = await buildApp()

    const create = await app.inject({
      method: 'POST',
      url: '/library/fretboard-drills',
      payload: {
        name: 'C notes',
        fretFrom: 0,
        fretTo: 5,
        strings: [1, 2, 3],
        allowedNotes: ['C', 'E', 'G'],
        noteCount: 12,
        timer: FREE_TIMER,
        answerMode: ANSWER_MODE,
        onWrongAnswer: 'manual_advance',
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({ name: 'C notes', noteCount: 12, timer: FREE_TIMER })

    const all = await app.inject({ method: 'GET', url: '/library/fretboard-drills?q=c%20notes' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/fretboard-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PATCH',
      url: `/library/fretboard-drills/${create.json().id}`,
      payload: { name: 'Triads', noteCount: null, timer: { mode: 'metronome', bpm: 80 } },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ name: 'Triads', noteCount: null })

    const invalid = await app.inject({
      method: 'POST',
      url: '/library/fretboard-drills',
      payload: {
        name: '',
        fretFrom: 5,
        fretTo: 1,
        strings: [7],
        allowedNotes: ['H'],
        timer: { mode: 'bad' },
        answerMode: ANSWER_MODE,
        onWrongAnswer: 'manual_advance',
      },
    })
    expect(invalid.statusCode).toBe(422)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/fretboard-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(200)
    expect(deleted.json()).toEqual({ affectedExercises: 0 })
  })

  it('covers sweep drill CRUD and validation', async () => {
    const app = await buildApp()

    const create = await app.inject({
      method: 'POST',
      url: '/library/sweep-drills',
      payload: {
        name: 'Sweep CEG',
        allowedNotes: ['C', 'E', 'G'],
        strings: [1, 2, 3, 4],
        fretFrom: 0,
        fretTo: 7,
        timer: TIMER,
        noteCount: 8,
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({ name: 'Sweep CEG', timer: TIMER, noteCount: 8 })

    const all = await app.inject({ method: 'GET', url: '/library/sweep-drills?q=sweep' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/sweep-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PUT',
      url: `/library/sweep-drills/${create.json().id}`,
      payload: { name: 'Updated sweep', timer: FREE_TIMER, noteCount: null },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({
      name: 'Updated sweep',
      timer: FREE_TIMER,
      noteCount: null,
    })

    const invalid = await app.inject({
      method: 'POST',
      url: '/library/sweep-drills',
      payload: {
        name: 'Bad',
        allowedNotes: ['H'],
        strings: [],
        fretFrom: 5,
        fretTo: 5,
        timer: { mode: 'countdown', seconds: 0 },
      },
    })
    expect(invalid.statusCode).toBe(422)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/sweep-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(200)
    expect(deleted.json()).toEqual({ affectedExercises: 0 })
  })

  it('covers degrees drill CRUD and validation', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const create = await app.inject({
      method: 'POST',
      url: '/library/degrees-drills',
      payload: {
        name: 'I IV V',
        scaleId: scale.id,
        selectedDegrees: [0, 3, 4],
        sequenceLength: 4,
        advanceMode: 'bpm',
        beatsPerChord: 2,
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({ name: 'I IV V', scaleId: scale.id })

    const all = await app.inject({ method: 'GET', url: '/library/degrees-drills?q=iv' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/degrees-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PUT',
      url: `/library/degrees-drills/${create.json().id}`,
      payload: { name: 'Manual degrees', advanceMode: 'manual', beatsPerChord: 1 },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ name: 'Manual degrees', advanceMode: 'manual' })

    const invalid = await app.inject({
      method: 'POST',
      url: '/library/degrees-drills',
      payload: {
        name: '',
        scaleId: '',
        selectedDegrees: [-1],
        sequenceLength: 1,
        advanceMode: 'bad',
        beatsPerChord: 0,
      },
    })
    expect(invalid.statusCode).toBe(422)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/degrees-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(200)
    expect(deleted.json()).toEqual({ affectedExercises: 0 })
  })
})
