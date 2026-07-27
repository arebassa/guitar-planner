import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerMetronomePresetRoutes } from '../infrastructure/entrypoints/routes/metronome-preset.routes.js'
import { DatabaseMetronomePresetAdapter } from '../infrastructure/adapters/metronome-preset/database-metronome-preset.adapter.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { CreateMetronomePreset } from '../application/usecases/CreateMetronomePreset.js'
import { UpdateMetronomePreset } from '../application/usecases/UpdateMetronomePreset.js'
import { DeleteMetronomePreset } from '../application/usecases/DeleteMetronomePreset.js'
import { GetMetronomePresets } from '../application/usecases/GetMetronomePresets.js'
import { GetMetronomePreset } from '../application/usecases/GetMetronomePreset.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const BEATS = [
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
]

describe('MetronomePreset routes (integration)', () => {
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
    await p.metronomePreset.deleteMany()
  }

  async function buildApp() {
    const repo = new DatabaseMetronomePresetAdapter(p)
    const exerciseRepo = new DatabaseExerciseAdapter(p)
    const app = await createApp()
    registerMetronomePresetRoutes(app, {
      create: new CreateMetronomePreset(repo),
      update: new UpdateMetronomePreset(repo),
      delete: new DeleteMetronomePreset(repo, exerciseRepo),
      getAll: new GetMetronomePresets(repo),
      getOne: new GetMetronomePreset(repo),
    })
    return app
  }

  async function createPreset(name = 'Click básico') {
    return p.metronomePreset.create({
      data: {
        name,
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
      },
    })
  }

  it('POST /metronome/presets creates a preset', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Click básico',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      name: 'Click básico',
      mode: 'basic',
      timeSignature: '4/4',
      beats: BEATS,
      rampEnabled: false,
      rampMode: null,
    })
  })

  it('POST /metronome/presets returns 400 when name is blank', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: { name: '   ', mode: 'basic', timeSignature: '4/4', beats: BEATS },
    })

    expect(res.statusCode).toBe(400)
  })

  it('POST /metronome/presets creates a preset with a valid ceiling ramp', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Ramp ceiling',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 20,
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 2,
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      rampEnabled: true,
      rampMode: 'ceiling',
      rampOffsetBpm: 20,
      rampTrigger: 'bars',
      rampInterval: 4,
      rampIncrementBpm: 2,
    })
  })

  it('POST /metronome/presets creates a preset with a valid manual ramp', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Ramp manual',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'manual',
        startBpm: 60,
        maxBpm: 120,
        rampTrigger: 'time',
        rampInterval: 30,
        rampIncrementBpm: 5,
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      rampEnabled: true,
      rampMode: 'manual',
      startBpm: 60,
      maxBpm: 120,
    })
  })

  it('POST /metronome/presets returns 400 when ramp is enabled without rampOffsetBpm (ceiling/floor)', async () => {
    const app = await buildApp()

    for (const rampMode of ['ceiling', 'floor']) {
      const res = await app.inject({
        method: 'POST',
        url: '/metronome/presets',
        payload: {
          name: 'Bad ramp',
          mode: 'basic',
          timeSignature: '4/4',
          beats: BEATS,
          rampEnabled: true,
          rampMode,
          rampTrigger: 'bars',
          rampInterval: 4,
          rampIncrementBpm: 2,
        },
      })
      expect(res.statusCode).toBe(400)
    }
  })

  it('POST /metronome/presets returns 400 when a manual ramp is missing startBpm/maxBpm', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Bad manual ramp',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'manual',
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 2,
      },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /metronome/presets returns 400 when startBpm is not less than maxBpm', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Inverted manual ramp',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'manual',
        startBpm: 120,
        maxBpm: 100,
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 2,
      },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /metronome/presets returns 400 when rampInterval or rampIncrementBpm is missing', async () => {
    const app = await buildApp()

    const missingInterval = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Missing interval',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 20,
        rampTrigger: 'bars',
        rampIncrementBpm: 2,
      },
    })
    expect(missingInterval.statusCode).toBe(400)

    const missingIncrement = await app.inject({
      method: 'POST',
      url: '/metronome/presets',
      payload: {
        name: 'Missing increment',
        mode: 'basic',
        timeSignature: '4/4',
        beats: BEATS,
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 20,
        rampTrigger: 'bars',
        rampInterval: 4,
      },
    })
    expect(missingIncrement.statusCode).toBe(400)
  })

  it('PUT /metronome/presets/:id validates the ramp against the merged (existing + patch) state', async () => {
    const app = await buildApp()
    const preset = await createPreset()

    const enableWithoutOffset = await app.inject({
      method: 'PUT',
      url: `/metronome/presets/${preset.id}`,
      payload: {
        rampEnabled: true,
        rampMode: 'ceiling',
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 2,
      },
    })
    expect(enableWithoutOffset.statusCode).toBe(400)

    const enableValid = await app.inject({
      method: 'PUT',
      url: `/metronome/presets/${preset.id}`,
      payload: {
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 15,
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 2,
      },
    })
    expect(enableValid.statusCode).toBe(200)
    expect(enableValid.json()).toMatchObject({ rampEnabled: true, rampOffsetBpm: 15 })
  })

  it('GET /metronome/presets lists and reads one preset', async () => {
    const app = await buildApp()
    const preset = await createPreset()

    const all = await app.inject({ method: 'GET', url: '/metronome/presets' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({ method: 'GET', url: `/metronome/presets/${preset.id}` })
    expect(one.statusCode).toBe(200)
    expect(one.json()).toMatchObject({ id: preset.id, name: 'Click básico' })

    const missing = await app.inject({ method: 'GET', url: '/metronome/presets/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('PUT /metronome/presets/:id updates a preset', async () => {
    const app = await buildApp()
    const preset = await createPreset()

    const res = await app.inject({
      method: 'PUT',
      url: `/metronome/presets/${preset.id}`,
      payload: { name: 'Updated', timeSignature: '3/4' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'Updated', timeSignature: '3/4' })

    const missing = await app.inject({
      method: 'PUT',
      url: '/metronome/presets/missing',
      payload: { name: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /metronome/presets/:id removes a preset or 404s when missing', async () => {
    const app = await buildApp()
    const preset = await createPreset()

    const res = await app.inject({ method: 'DELETE', url: `/metronome/presets/${preset.id}` })
    expect(res.statusCode).toBe(204)

    const missing = await app.inject({ method: 'DELETE', url: '/metronome/presets/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /metronome/presets/:id returns 409 when referenced by an Exercise', async () => {
    const app = await buildApp()
    const preset = await createPreset()
    const category = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Uses preset',
        difficulty: 3,
        metronomePresetId: preset.id,
        categories: { create: { categoryId: category.id } },
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/metronome/presets/${preset.id}` })
    expect(res.statusCode).toBe(409)

    const stillThere = await app.inject({ method: 'GET', url: `/metronome/presets/${preset.id}` })
    expect(stillThere.statusCode).toBe(200)

    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('DELETE /metronome/presets/:id returns 409 when referenced by a Variation', async () => {
    const app = await buildApp()
    const preset = await createPreset()
    const category = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Host exercise',
        difficulty: 3,
        categories: { create: { categoryId: category.id } },
      },
    })
    const variation = await p.variation.create({
      data: {
        exerciseId: exercise.id,
        name: 'Uses preset',
        state: 'accepted',
        metronomePresetId: preset.id,
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/metronome/presets/${preset.id}` })
    expect(res.statusCode).toBe(409)

    await p.variation.delete({ where: { id: variation.id } })
    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })
})
