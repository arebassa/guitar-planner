import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerMetronomePresetRoutes } from '../infrastructure/entrypoints/routes/metronome-preset.routes.js'
import { DatabaseMetronomePresetAdapter } from '../infrastructure/adapters/metronome-preset/database-metronome-preset.adapter.js'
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
    const app = await createApp()
    registerMetronomePresetRoutes(app, {
      create: new CreateMetronomePreset(repo),
      update: new UpdateMetronomePreset(repo),
      delete: new DeleteMetronomePreset(repo),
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
})
