import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerStrummingPatternRoutes } from '../infrastructure/entrypoints/routes/strumming-pattern.routes.js'
import { DatabaseStrummingPatternAdapter } from '../infrastructure/adapters/strumming-pattern/database-strumming-pattern.adapter.js'
import { CreateStrummingPattern } from '../application/usecases/CreateStrummingPattern.js'
import { UpdateStrummingPattern } from '../application/usecases/UpdateStrummingPattern.js'
import { DeleteStrummingPattern } from '../application/usecases/DeleteStrummingPattern.js'
import { GetStrummingPatterns } from '../application/usecases/GetStrummingPatterns.js'
import { GetStrummingPattern } from '../application/usecases/GetStrummingPattern.js'
import type { VariationRepository } from '../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../domain/ports/exercise.repository.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const PATTERN = [
  { beat: 4, stroke: 'down' },
  { beat: 6, stroke: 'up' },
]

describe('StrummingPattern routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let patternInUse = false
  let patternInVariation = false

  beforeAll(async () => {
    await clean()
  })

  beforeEach(async () => {
    patternInUse = false
    patternInVariation = false
    await clean()
  })

  afterAll(async () => {
    await clean()
    await p.$disconnect()
  })

  async function clean() {
    await p.strummingPattern.deleteMany()
  }

  async function buildApp() {
    const repo = new DatabaseStrummingPatternAdapter(p)
    const exerciseRepo = {
      hasActiveChordProgressionReferencingPattern: async () => patternInUse,
    } as unknown as ExerciseRepository
    const app = await createApp()
    registerStrummingPatternRoutes(app, {
      create: new CreateStrummingPattern(repo),
      update: new UpdateStrummingPattern(repo),
      delete: new DeleteStrummingPattern(repo, exerciseRepo, {
        usesStrummingPattern: async () => patternInVariation,
      } as unknown as VariationRepository),
      getAll: new GetStrummingPatterns(repo),
      getOne: new GetStrummingPattern(repo),
    })
    return app
  }

  async function createPattern(name = 'Rock 1') {
    return p.strummingPattern.create({
      data: {
        name,
        timeSignature: '4/4',
        subdivision: 'sixteenth',
        bars: 1,
        generationMode: 'fixed',
        pattern: PATTERN,
        randomConstraints: { density: 'medium' },
      },
    })
  }

  it('POST /library/strumming-patterns creates a pattern', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/strumming-patterns',
      payload: {
        name: 'Rock 1',
        timeSignature: '4/4',
        subdivision: 'sixteenth',
        bars: 1,
        generationMode: 'fixed',
        pattern: PATTERN,
        randomConstraints: { density: 'medium' },
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      name: 'Rock 1',
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: PATTERN,
      randomConstraints: { density: 'medium' },
    })
  })

  it('POST /library/strumming-patterns returns 400 when name is blank', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/strumming-patterns',
      payload: {
        name: '',
        timeSignature: '4/4',
        subdivision: 'sixteenth',
        bars: 1,
        generationMode: 'fixed',
        pattern: PATTERN,
      },
    })

    expect(res.statusCode).toBe(400)
  })

  it.each([
    ['an unknown time signature', { timeSignature: '5/4' }],
    ['too many bars', { bars: 9 }],
    ['a beat outside the grid', { pattern: [{ beat: 16, stroke: 'down' }] }],
    ['a fractional beat', { pattern: [{ beat: 1.5, stroke: 'down' }] }],
    ['an unknown stroke', { pattern: [{ beat: 0, stroke: 'slap' }] }],
    [
      'two strokes on the same beat',
      {
        pattern: [
          { beat: 0, stroke: 'down' },
          { beat: 0, stroke: 'up' },
        ],
      },
    ],
  ])('POST /library/strumming-patterns returns 422 for %s', async (_, invalid) => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/strumming-patterns',
      payload: {
        name: 'Rota',
        timeSignature: '4/4',
        subdivision: 'sixteenth',
        bars: 1,
        generationMode: 'fixed',
        pattern: PATTERN,
        ...invalid,
      },
    })

    expect(res.statusCode).toBe(422)
  })

  it('GET /library/strumming-patterns lists and reads one pattern', async () => {
    const app = await buildApp()
    const pattern = await createPattern()

    const all = await app.inject({ method: 'GET', url: '/library/strumming-patterns' })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toHaveLength(1)

    const one = await app.inject({
      method: 'GET',
      url: `/library/strumming-patterns/${pattern.id}`,
    })
    expect(one.statusCode).toBe(200)
    expect(one.json()).toMatchObject({ id: pattern.id, name: 'Rock 1' })

    const missing = await app.inject({
      method: 'GET',
      url: '/library/strumming-patterns/missing',
    })
    expect(missing.statusCode).toBe(404)
  })

  it('PUT /library/strumming-patterns/:id updates a pattern and clears constraints', async () => {
    const app = await buildApp()
    const pattern = await createPattern()

    const res = await app.inject({
      method: 'PUT',
      url: `/library/strumming-patterns/${pattern.id}`,
      payload: {
        name: 'Updated',
        bars: 2,
        randomConstraints: null,
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'Updated', bars: 2, randomConstraints: null })

    const missing = await app.inject({
      method: 'PUT',
      url: '/library/strumming-patterns/missing',
      payload: { name: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/strumming-patterns/:id removes a pattern or rejects active usage', async () => {
    const app = await buildApp()
    const pattern = await createPattern()

    patternInUse = true
    const inUse = await app.inject({
      method: 'DELETE',
      url: `/library/strumming-patterns/${pattern.id}`,
    })
    expect(inUse.statusCode).toBe(409)

    patternInUse = false
    const res = await app.inject({
      method: 'DELETE',
      url: `/library/strumming-patterns/${pattern.id}`,
    })
    expect(res.statusCode).toBe(204)

    const missing = await app.inject({
      method: 'DELETE',
      url: '/library/strumming-patterns/missing',
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE returns 409 when a variation uses the pattern (ADR-0076)', async () => {
    const app = await buildApp()
    const pattern = await createPattern()
    patternInVariation = true

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/strumming-patterns/${pattern.id}`,
    })

    expect(res.statusCode).toBe(409)
  })

  it('keeps the source given on creation through read and edit (ADR-0077)', async () => {
    const app = await buildApp()
    const base = '/library/strumming-patterns'
    const body = {
      name: 'Fuente',
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: PATTERN,
    }
    const create = (extra: object) =>
      app.inject({ method: 'POST', url: base, payload: { ...body, ...extra } })

    expect((await create({})).json().source).toBe('user')
    expect((await create({ source: 'seed' })).statusCode).toBe(422)
    const created = await create({ source: 'assistant' })
    expect(created.json().source).toBe('assistant')

    const url = `${base}/${created.json().id}`
    await app.inject({ method: 'PUT', url, payload: { name: 'Editado', source: 'user' } })
    expect((await app.inject({ method: 'GET', url })).json().source).toBe('assistant')
  })
})
