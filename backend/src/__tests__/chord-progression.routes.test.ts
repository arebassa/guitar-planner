import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerChordProgressionRoutes } from '../infrastructure/entrypoints/routes/chord-progression.routes.js'
import { DatabaseChordProgressionAdapter } from '../infrastructure/adapters/chord-progression/database-chord-progression.adapter.js'
import { CreateChordProgression } from '../application/usecases/CreateChordProgression.js'
import { UpdateChordProgression } from '../application/usecases/UpdateChordProgression.js'
import { DeleteChordProgression } from '../application/usecases/DeleteChordProgression.js'
import { GetChordProgressions } from '../application/usecases/GetChordProgressions.js'
import { GetChordProgression } from '../application/usecases/GetChordProgression.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const CHORDS = [
  { chordId: 'c1', fingeringId: null },
  { chordId: 'c2', fingeringId: 'f2' },
]

describe('ChordProgression routes (integration)', () => {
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
    await p.chordProgression.deleteMany()
  }

  async function buildApp() {
    const repo = new DatabaseChordProgressionAdapter(p)
    const app = await createApp()
    registerChordProgressionRoutes(app, {
      create: new CreateChordProgression(repo),
      update: new UpdateChordProgression(repo),
      delete: new DeleteChordProgression(repo),
      getAll: new GetChordProgressions(repo),
      getOne: new GetChordProgression(repo),
    })
    return app
  }

  async function createProgression(name = 'I-IV-V') {
    return p.chordProgression.create({
      data: { name, chords: CHORDS, key: 'C' },
    })
  }

  it('POST /library/chord-progressions creates a progression', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/chord-progressions',
      payload: { name: 'I-IV-V', chords: CHORDS, key: 'C' },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ name: 'I-IV-V', chords: CHORDS, key: 'C' })
  })

  it('POST /library/chord-progressions returns 400 when name is blank', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/chord-progressions',
      payload: { name: ' ', chords: CHORDS },
    })

    expect(res.statusCode).toBe(400)
  })

  it('GET /library/chord-progressions lists and reads one progression', async () => {
    const app = await buildApp()
    const progression = await createProgression()

    const all = await app.inject({ method: 'GET', url: '/library/chord-progressions' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/chord-progressions/${progression.id}`,
    })
    expect(one.statusCode).toBe(200)
    expect(one.json()).toMatchObject({ id: progression.id, name: 'I-IV-V' })

    const missing = await app.inject({
      method: 'GET',
      url: '/library/chord-progressions/missing',
    })
    expect(missing.statusCode).toBe(404)
  })

  it('PUT /library/chord-progressions/:id updates a progression', async () => {
    const app = await buildApp()
    const progression = await createProgression()
    const nextChords = [{ chordId: 'c3', fingeringId: null }]

    const res = await app.inject({
      method: 'PUT',
      url: `/library/chord-progressions/${progression.id}`,
      payload: { name: 'ii-V-I', chords: nextChords, key: 'D' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'ii-V-I', chords: nextChords, key: 'D' })

    const missing = await app.inject({
      method: 'PUT',
      url: '/library/chord-progressions/missing',
      payload: { name: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/chord-progressions/:id removes a progression', async () => {
    const app = await buildApp()
    const progression = await createProgression()

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/chord-progressions/${progression.id}`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ affectedExercises: 0 })

    const missing = await app.inject({
      method: 'DELETE',
      url: '/library/chord-progressions/missing',
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/chord-progressions/:id deletes but warns when referenced by an exercise', async () => {
    const app = await buildApp()
    const progression = await createProgression()
    const category = await p.category.create({ data: { name: 'Cat', type: 'exercise' } })
    await p.exercise.create({
      data: {
        name: 'Chord changes exercise',
        difficulty: 1,
        type: 'chord_changes',
        payload: {
          version: 1,
          chordProgressionId: progression.id,
          sequenceType: 'sequential',
          generationMode: 'random',
          chords: [
            { chordId: 'c1', fingeringId: null },
            { chordId: 'c2', fingeringId: null },
          ],
          sequence: null,
          randomConstraints: null,
        },
        categories: { create: [{ categoryId: category.id }] },
      },
    })

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/chord-progressions/${progression.id}`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ affectedExercises: 1 })

    const getDeleted = await app.inject({
      method: 'GET',
      url: `/library/chord-progressions/${progression.id}`,
    })
    expect(getDeleted.statusCode).toBe(404)
  })
})
