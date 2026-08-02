import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerFretboardDrillRoutes } from '../infrastructure/entrypoints/routes/fretboard-drill.routes.js'
import { registerSweepDrillRoutes } from '../infrastructure/entrypoints/routes/sweep-drill.routes.js'
import { registerDegreesDrillRoutes } from '../infrastructure/entrypoints/routes/degrees-drill.routes.js'
import { registerSpiderwalkDrillRoutes } from '../infrastructure/entrypoints/routes/spiderwalk-drill.routes.js'
import { registerTriadShapeDrillRoutes } from '../infrastructure/entrypoints/routes/triad-shape-drill.routes.js'
import { registerTriadDrillRoutes } from '../infrastructure/entrypoints/routes/triad-drill.routes.js'
import { DatabaseFretboardDrillAdapter } from '../infrastructure/adapters/fretboard-drill/database-fretboard-drill.adapter.js'
import { DatabaseSweepDrillAdapter } from '../infrastructure/adapters/sweep-drill/database-sweep-drill.adapter.js'
import { DatabaseDegreesDrillAdapter } from '../infrastructure/adapters/degrees-drill/database-degrees-drill.adapter.js'
import { DatabaseSpiderwalkDrillAdapter } from '../infrastructure/adapters/spiderwalk-drill/database-spiderwalk-drill.adapter.js'
import { DatabaseTriadShapeDrillAdapter } from '../infrastructure/adapters/triad-shape-drill/database-triad-shape-drill.adapter.js'
import { DatabaseTriadDrillAdapter } from '../infrastructure/adapters/triad-drill/database-triad-drill.adapter.js'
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
import { CreateSpiderwalkDrill } from '../application/usecases/CreateSpiderwalkDrill.js'
import { UpdateSpiderwalkDrill } from '../application/usecases/UpdateSpiderwalkDrill.js'
import { DeleteSpiderwalkDrill } from '../application/usecases/DeleteSpiderwalkDrill.js'
import { ListSpiderwalkDrills } from '../application/usecases/ListSpiderwalkDrills.js'
import { GetSpiderwalkDrill } from '../application/usecases/GetSpiderwalkDrill.js'
import { CreateTriadShapeDrill } from '../application/usecases/CreateTriadShapeDrill.js'
import { UpdateTriadShapeDrill } from '../application/usecases/UpdateTriadShapeDrill.js'
import { DeleteTriadShapeDrill } from '../application/usecases/DeleteTriadShapeDrill.js'
import { GetTriadShapeDrills } from '../application/usecases/GetTriadShapeDrills.js'
import { GetTriadShapeDrill } from '../application/usecases/GetTriadShapeDrill.js'
import { CreateTriadDrill } from '../application/usecases/CreateTriadDrill.js'
import { UpdateTriadDrill } from '../application/usecases/UpdateTriadDrill.js'
import { DeleteTriadDrill } from '../application/usecases/DeleteTriadDrill.js'
import { ListTriadDrills } from '../application/usecases/ListTriadDrills.js'
import { GetTriadDrill } from '../application/usecases/GetTriadDrill.js'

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
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.degreesDrill.deleteMany()
    await p.triadDrill.deleteMany()
    await p.scale.deleteMany()
    await p.scaleType.deleteMany()
    await p.fretboardDrill.deleteMany()
    await p.sweepDrill.deleteMany()
    await p.spiderwalkDrill.deleteMany()
    await p.triadShapeDrill.deleteMany()
  }

  async function buildApp() {
    const fretboardRepo = new DatabaseFretboardDrillAdapter(p)
    const sweepRepo = new DatabaseSweepDrillAdapter(p)
    const degreesRepo = new DatabaseDegreesDrillAdapter(p)
    const spiderwalkRepo = new DatabaseSpiderwalkDrillAdapter(p)
    const triadShapeDrillRepo = new DatabaseTriadShapeDrillAdapter(p)
    const triadDrillRepo = new DatabaseTriadDrillAdapter(p)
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
    registerSpiderwalkDrillRoutes(app, {
      create: new CreateSpiderwalkDrill(spiderwalkRepo),
      update: new UpdateSpiderwalkDrill(spiderwalkRepo),
      delete: new DeleteSpiderwalkDrill(spiderwalkRepo),
      getAll: new ListSpiderwalkDrills(spiderwalkRepo),
      getOne: new GetSpiderwalkDrill(spiderwalkRepo),
    })
    registerTriadShapeDrillRoutes(app, {
      create: new CreateTriadShapeDrill(triadShapeDrillRepo),
      update: new UpdateTriadShapeDrill(triadShapeDrillRepo),
      delete: new DeleteTriadShapeDrill(triadShapeDrillRepo),
      getAll: new GetTriadShapeDrills(triadShapeDrillRepo),
      getOne: new GetTriadShapeDrill(triadShapeDrillRepo),
    })
    registerTriadDrillRoutes(app, {
      create: new CreateTriadDrill(triadDrillRepo),
      update: new UpdateTriadDrill(triadDrillRepo),
      delete: new DeleteTriadDrill(triadDrillRepo),
      getAll: new ListTriadDrills(triadDrillRepo),
      getOne: new GetTriadDrill(triadDrillRepo),
    })
    return app
  }

  async function createScale() {
    const scaleType = await p.scaleType.create({
      data: { name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
    })
    return p.scale.create({ data: { root: 'C', scaleTypeId: scaleType.id } })
  }

  async function createReferencingExercise(type: string, payloadField: string, drillId: string) {
    const category = await p.category.create({ data: { name: 'Cat', type: 'exercise' } })
    return p.exercise.create({
      data: {
        name: `${type} exercise`,
        difficulty: 1,
        type,
        payload: { version: 1, [payloadField]: drillId },
        categories: { create: [{ categoryId: category.id }] },
      },
    })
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
      payload: { name: 'Triads', noteCount: null, timer: { mode: 'beat_pulse', bpm: 80 } },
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
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/fretboard-drills/:id blocks deletion when referenced by an exercise', async () => {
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
    const drillId = create.json().id
    await createReferencingExercise('fretboard_notes', 'fretboardDrillId', drillId)

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/fretboard-drills/${drillId}`,
    })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({
      method: 'GET',
      url: `/library/fretboard-drills/${drillId}`,
    })
    expect(stillThere.statusCode).toBe(200)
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
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/sweep-drills/:id blocks deletion when referenced by an exercise', async () => {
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
    const drillId = create.json().id
    await createReferencingExercise('fretboard_sweep', 'sweepDrillId', drillId)

    const res = await app.inject({ method: 'DELETE', url: `/library/sweep-drills/${drillId}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({ method: 'GET', url: `/library/sweep-drills/${drillId}` })
    expect(stillThere.statusCode).toBe(200)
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
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/degrees-drills/:id blocks deletion when referenced by an exercise', async () => {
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
    const drillId = create.json().id
    await createReferencingExercise('degree_changes', 'degreesDrillId', drillId)

    const res = await app.inject({ method: 'DELETE', url: `/library/degrees-drills/${drillId}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({
      method: 'GET',
      url: `/library/degrees-drills/${drillId}`,
    })
    expect(stillThere.statusCode).toBe(200)
  })

  it('covers spiderwalk drill CRUD and validation', async () => {
    const app = await buildApp()

    const create = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: {
        name: 'Spiderwalk chromatic 1-4',
        steps: [
          { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
          { finger: 2, fret: 2, string: 6, technique: 'free_picking' },
          { finger: 3, fret: 3, string: 6, technique: 'hammer_on' },
          { finger: 4, fret: 4, string: 6, technique: 'free_picking' },
        ],
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({
      name: 'Spiderwalk chromatic 1-4',
    })
    expect(create.json().steps).toHaveLength(4)

    const all = await app.inject({ method: 'GET', url: '/library/spiderwalk-drills?q=chromatic' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/spiderwalk-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PUT',
      url: `/library/spiderwalk-drills/${create.json().id}`,
      payload: {
        name: 'Araña actualizada',
        steps: [{ finger: 1, fret: 5, string: 1, technique: 'alternate_picking' }],
      },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({
      name: 'Araña actualizada',
    })
    expect(update.json().steps).toHaveLength(1)

    const invalidName = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: {
        name: '',
        steps: [{ finger: 1, fret: 1, string: 6, technique: 'free_picking' }],
      },
    })
    expect(invalidName.statusCode).toBe(422)

    const invalidNoSteps = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: { name: 'Sin steps', steps: [] },
    })
    expect(invalidNoSteps.statusCode).toBe(422)

    const invalidStepRange = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: {
        name: 'Rango inválido',
        steps: [{ finger: 5, fret: 1, string: 6, technique: 'free_picking' }],
      },
    })
    expect(invalidStepRange.statusCode).toBe(422)

    const invalidTechnique = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: {
        name: 'Técnica inválida',
        steps: [{ finger: 1, fret: 1, string: 6, technique: 'bad_technique' }],
      },
    })
    expect(invalidTechnique.statusCode).toBe(422)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/spiderwalk-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/spiderwalk-drills/:id blocks deletion when referenced by an exercise', async () => {
    const app = await buildApp()
    const create = await app.inject({
      method: 'POST',
      url: '/library/spiderwalk-drills',
      payload: {
        name: 'Spiderwalk chromatic 1-4',
        steps: [{ finger: 1, fret: 1, string: 6, technique: 'free_picking' }],
      },
    })
    const drillId = create.json().id
    await createReferencingExercise('spiderwalk', 'spiderwalkDrillId', drillId)

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/spiderwalk-drills/${drillId}`,
    })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({
      method: 'GET',
      url: `/library/spiderwalk-drills/${drillId}`,
    })
    expect(stillThere.statusCode).toBe(200)
  })

  it('covers triad shape drill CRUD and validation', async () => {
    const app = await buildApp()

    const create = await app.inject({
      method: 'POST',
      url: '/library/triad-shape-drills',
      payload: {
        name: 'Major triads',
        roots: ['C', 'G', 'D'],
        qualities: ['major'],
        stringSets: ['4-3-2', '3-2-1'],
        inversions: ['root', 'first', 'second'],
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        timer: FREE_TIMER,
        beatsPerShape: 4,
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({ name: 'Major triads', timer: FREE_TIMER })

    const all = await app.inject({ method: 'GET', url: '/library/triad-shape-drills?q=major' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/triad-shape-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PATCH',
      url: `/library/triad-shape-drills/${create.json().id}`,
      payload: { name: 'All triads', qualities: ['major', 'minor'], timer: TIMER },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ name: 'All triads', timer: TIMER })

    const invalid = await app.inject({
      method: 'POST',
      url: '/library/triad-shape-drills',
      payload: {
        name: '',
        roots: ['H'],
        qualities: [],
        stringSets: ['9-8-7'],
        inversions: [],
        fretFrom: 5,
        fretTo: 1,
        sequenceLength: 1,
        timer: { mode: 'bad' },
        beatsPerShape: 0,
      },
    })
    expect(invalid.statusCode).toBe(422)

    const notFound = await app.inject({
      method: 'GET',
      url: '/library/triad-shape-drills/00000000-0000-0000-0000-000000000000',
    })
    expect(notFound.statusCode).toBe(404)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/triad-shape-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/triad-shape-drills/:id blocks deletion when referenced by an exercise', async () => {
    const app = await buildApp()
    const create = await app.inject({
      method: 'POST',
      url: '/library/triad-shape-drills',
      payload: {
        name: 'Major triads',
        roots: ['C', 'G', 'D'],
        qualities: ['major'],
        stringSets: ['4-3-2', '3-2-1'],
        inversions: ['root', 'first', 'second'],
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        timer: FREE_TIMER,
        beatsPerShape: 4,
      },
    })
    const drillId = create.json().id
    await createReferencingExercise('triad_shapes', 'triadShapeDrillId', drillId)

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/triad-shape-drills/${drillId}`,
    })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({
      method: 'GET',
      url: `/library/triad-shape-drills/${drillId}`,
    })
    expect(stillThere.statusCode).toBe(200)
  })

  it('covers triad drill CRUD and validation', async () => {
    const app = await buildApp()
    const scale = await createScale()

    const create = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: 'G major triads',
        scaleId: scale.id,
        selectedDegrees: [0, 3, 4],
        stringSets: ['4-3-2'],
        inversionMode: 'fixed',
        inversion: 'root',
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 4,
      },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({ name: 'G major triads', scaleId: scale.id })

    const all = await app.inject({ method: 'GET', url: '/library/triad-drills?q=g%20major' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/triad-drills/${create.json().id}`,
    })
    expect(one.statusCode).toBe(200)

    const update = await app.inject({
      method: 'PUT',
      url: `/library/triad-drills/${create.json().id}`,
      payload: { name: 'All inversions', inversionMode: 'all_three', inversion: null },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ name: 'All inversions', inversionMode: 'all_three' })

    const invalidFixedNoInversion = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: 'Bad',
        scaleId: scale.id,
        selectedDegrees: [0],
        stringSets: ['4-3-2'],
        inversionMode: 'fixed',
        inversion: null,
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 4,
      },
    })
    expect(invalidFixedNoInversion.statusCode).toBe(422)

    const validClosestMode = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: 'Closest voice leading',
        scaleId: scale.id,
        selectedDegrees: [0],
        stringSets: ['4-3-2'],
        inversionMode: 'closest',
        inversion: null,
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 4,
      },
    })
    expect(validClosestMode.statusCode).toBe(201)
    expect(validClosestMode.json()).toMatchObject({ inversionMode: 'closest', inversion: null })

    const invalidInversionModeValue = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: 'Bad mode',
        scaleId: scale.id,
        selectedDegrees: [0],
        stringSets: ['4-3-2'],
        inversionMode: 'nonsense',
        inversion: null,
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 4,
      },
    })
    expect(invalidInversionModeValue.statusCode).toBe(422)

    const invalidOther = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: '',
        scaleId: '',
        selectedDegrees: [],
        stringSets: [],
        inversionMode: 'fixed',
        inversion: 'root',
        fretFrom: 5,
        fretTo: 1,
        sequenceLength: 1,
        advanceMode: 'bad',
        beatsPerChord: 0,
      },
    })
    expect(invalidOther.statusCode).toBe(422)

    const notFound = await app.inject({
      method: 'GET',
      url: '/library/triad-drills/00000000-0000-0000-0000-000000000000',
    })
    expect(notFound.statusCode).toBe(404)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/library/triad-drills/${create.json().id}`,
    })
    expect(deleted.statusCode).toBe(204)
  })

  it('DELETE /library/triad-drills/:id blocks deletion when referenced by an exercise', async () => {
    const app = await buildApp()
    const scale = await createScale()
    const create = await app.inject({
      method: 'POST',
      url: '/library/triad-drills',
      payload: {
        name: 'G major triads',
        scaleId: scale.id,
        selectedDegrees: [0, 3, 4],
        stringSets: ['4-3-2'],
        inversionMode: 'fixed',
        inversion: 'root',
        fretFrom: 0,
        fretTo: 12,
        sequenceLength: 8,
        advanceMode: 'bpm',
        beatsPerChord: 4,
      },
    })
    const drillId = create.json().id
    await createReferencingExercise('triad_changes', 'triadDrillId', drillId)

    const res = await app.inject({ method: 'DELETE', url: `/library/triad-drills/${drillId}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({ method: 'GET', url: `/library/triad-drills/${drillId}` })
    expect(stillThere.statusCode).toBe(200)
  })
})
