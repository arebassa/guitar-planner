import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerChordRoutes } from '../infrastructure/entrypoints/routes/chord.routes.js'
import { registerChordFingeringRoutes } from '../infrastructure/entrypoints/routes/chord-fingering.routes.js'
import { DatabaseChordAdapter } from '../infrastructure/adapters/chord/database-chord.adapter.js'
import { DatabaseChordFingeringAdapter } from '../infrastructure/adapters/chord-fingering/database-chord-fingering.adapter.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { CreateChord } from '../application/usecases/CreateChord.js'
import { UpdateChord } from '../application/usecases/UpdateChord.js'
import { DeleteChord } from '../application/usecases/DeleteChord.js'
import { GetChords } from '../application/usecases/GetChords.js'
import { GetChord } from '../application/usecases/GetChord.js'
import { GetChordTags } from '../application/usecases/GetChordTags.js'
import { CreateChordFingering } from '../application/usecases/CreateChordFingering.js'
import { UpdateChordFingering } from '../application/usecases/UpdateChordFingering.js'
import { DeleteChordFingering } from '../application/usecases/DeleteChordFingering.js'
import { GetChordFingerings } from '../application/usecases/GetChordFingerings.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

const FINGERING_DATA = {
  version: 1,
  startFret: 1,
  strings: [
    { type: 'open' },
    { type: 'fret', fret: 1 },
    { type: 'fret', fret: 2 },
    { type: 'fret', fret: 2 },
    { type: 'open' },
    { type: 'muted' },
  ],
  barre: null,
}

describe('Chord routes (integration)', () => {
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
    await p.variation.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.chordFingering.deleteMany()
    await p.chord.deleteMany()
  }

  async function buildApp() {
    const chordRepo = new DatabaseChordAdapter(p)
    const fingeringRepo = new DatabaseChordFingeringAdapter(p)
    const exerciseRepo = new DatabaseExerciseAdapter(p)
    const app = await createApp()
    registerChordRoutes(app, {
      create: new CreateChord(chordRepo),
      update: new UpdateChord(chordRepo),
      delete: new DeleteChord(chordRepo, exerciseRepo),
      getAll: new GetChords(chordRepo),
      getOne: new GetChord(chordRepo),
      getTags: new GetChordTags(chordRepo),
    })
    registerChordFingeringRoutes(app, {
      getAll: new GetChordFingerings(fingeringRepo),
      create: new CreateChordFingering(fingeringRepo, chordRepo),
      update: new UpdateChordFingering(fingeringRepo),
      delete: new DeleteChordFingering(fingeringRepo, exerciseRepo),
    })
    return app
  }

  async function createChord(name = 'Am') {
    return p.chord.create({
      data: {
        name,
        root: name[0] ?? null,
        quality: name.includes('m') ? 'm' : 'major',
        difficulty: 2,
        tags: ['open', 'beginner'],
      },
    })
  }

  it('POST /library/chords creates a chord with normalized name', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/chords',
      payload: {
        name: '  Am  ',
        root: 'A',
        quality: 'm',
        difficulty: 2,
        tags: ['open', 'minor'],
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      name: 'Am',
      root: 'A',
      quality: 'm',
      difficulty: 2,
      tags: ['open', 'minor'],
    })
  })

  it('POST /library/chords returns 400 when name is blank', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/chords',
      payload: { name: '   ' },
    })

    expect(res.statusCode).toBe(400)
  })

  it('GET /library/chords lists, searches, and exposes unique tags', async () => {
    const app = await buildApp()
    await createChord('Am')
    await createChord('C')

    const all = await app.inject({ method: 'GET', url: '/library/chords' })
    expect(all.statusCode).toBe(200)
    expect(all.json().map((c: { name: string }) => c.name)).toEqual(['Am', 'C'])

    const filtered = await app.inject({ method: 'GET', url: '/library/chords?q=am' })
    expect(filtered.json().map((c: { name: string }) => c.name)).toEqual(['Am'])

    const tags = await app.inject({ method: 'GET', url: '/library/chords/tags' })
    expect(tags.statusCode).toBe(200)
    expect(tags.json()).toEqual(['beginner', 'open'])
  })

  it('GET /library/chords reports fingeringsCount and distinct cagedShapesCovered per chord', async () => {
    const app = await buildApp()
    const complete = await createChord('E')
    const partial = await createChord('Am')
    const untouched = await createChord('C')

    for (const shape of ['C', 'A', 'G', 'E', 'D'] as const) {
      await app.inject({
        method: 'POST',
        url: `/library/chords/${complete.id}/fingerings`,
        payload: { label: `${shape} shape`, fingeringData: FINGERING_DATA, cagedShape: shape },
      })
    }

    await app.inject({
      method: 'POST',
      url: `/library/chords/${partial.id}/fingerings`,
      payload: { label: 'C shape', fingeringData: FINGERING_DATA, cagedShape: 'C' },
    })
    await app.inject({
      method: 'POST',
      url: `/library/chords/${partial.id}/fingerings`,
      payload: { label: 'Untagged shape', fingeringData: FINGERING_DATA },
    })

    const res = await app.inject({ method: 'GET', url: '/library/chords' })
    const byId = new Map(
      res
        .json()
        .map((c: { id: string; fingeringsCount: number; cagedShapesCovered: string[] }) => [
          c.id,
          c,
        ]),
    )

    expect(byId.get(complete.id)).toMatchObject({
      fingeringsCount: 5,
      cagedShapesCovered: expect.arrayContaining(['C', 'A', 'G', 'E', 'D']),
    })
    expect(
      (byId.get(complete.id) as { cagedShapesCovered: string[] }).cagedShapesCovered,
    ).toHaveLength(5)

    expect(byId.get(partial.id)).toMatchObject({
      fingeringsCount: 2,
      cagedShapesCovered: ['C'],
    })

    expect(byId.get(untouched.id)).toMatchObject({ fingeringsCount: 0, cagedShapesCovered: [] })
  })

  it('GET /library/chords reports zero fingerings for a chord with none, and dedupes duplicate-lettered fingerings', async () => {
    const app = await buildApp()
    const chord = await createChord('G')

    const noFingerings = await app.inject({ method: 'GET', url: '/library/chords' })
    expect(noFingerings.json()[0]).toMatchObject({ fingeringsCount: 0, cagedShapesCovered: [] })

    await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'G shape', fingeringData: FINGERING_DATA, cagedShape: 'G' },
    })
    // Duplicate letter on the same chord is rejected by the uniqueness rule (409, see the
    // CAGED-tagging test below), so simulate the "two fingerings, same distinct shape" scenario
    // ADR-0062 dedupes for directly against the Prisma layer instead of going through the API.
    await p.chordFingering.create({
      data: {
        chordId: chord.id,
        label: 'Alt G shape',
        fingeringData: FINGERING_DATA,
        cagedShape: 'G',
      },
    })

    const res = await app.inject({ method: 'GET', url: '/library/chords' })
    expect(res.json()[0]).toMatchObject({ fingeringsCount: 2, cagedShapesCovered: ['G'] })
  })

  it('GET /library/chords/:id returns one chord or 404', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const res = await app.inject({ method: 'GET', url: `/library/chords/${chord.id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(chord.id)

    const missing = await app.inject({ method: 'GET', url: '/library/chords/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('PUT /library/chords/:id updates a chord and returns 404 for missing ids', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const res = await app.inject({
      method: 'PUT',
      url: `/library/chords/${chord.id}`,
      payload: { name: 'Am7', quality: 'm7', difficulty: 3, tags: ['jazz'] },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'Am7', quality: 'm7', difficulty: 3, tags: ['jazz'] })

    const missing = await app.inject({
      method: 'PUT',
      url: '/library/chords/missing',
      payload: { name: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/chords/:id removes a chord or returns 404', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const res = await app.inject({ method: 'DELETE', url: `/library/chords/${chord.id}` })
    expect(res.statusCode).toBe(204)

    const missing = await app.inject({ method: 'DELETE', url: '/library/chords/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/chords/:id returns 409 when referenced by a chord_changes Exercise', async () => {
    const app = await buildApp()
    const chord = await createChord()
    const category = await p.category.create({ data: { name: 'Acordes', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Uses chord',
        difficulty: 2,
        type: 'chord_changes',
        payload: { version: 1, chords: [{ chordId: chord.id, fingeringId: null }] },
        categories: { create: { categoryId: category.id } },
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/library/chords/${chord.id}` })
    expect(res.statusCode).toBe(409)

    const stillThere = await app.inject({ method: 'GET', url: `/library/chords/${chord.id}` })
    expect(stillThere.statusCode).toBe(200)

    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('DELETE /library/chords/:id returns 409 when referenced by a caged Exercise', async () => {
    const app = await buildApp()
    const chord = await createChord()
    const category = await p.category.create({ data: { name: 'Acordes', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Uses chord via CAGED',
        difficulty: 2,
        type: 'caged',
        payload: { version: 1, chordId: chord.id, selectedShapes: ['C'] },
        categories: { create: { categoryId: category.id } },
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/library/chords/${chord.id}` })
    expect(res.statusCode).toBe(409)

    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('DELETE /library/chords/:id returns 409 when referenced by a chord_changes Variation', async () => {
    const app = await buildApp()
    const chord = await createChord()
    const category = await p.category.create({ data: { name: 'Acordes', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Host exercise',
        difficulty: 2,
        type: 'chord_changes',
        payload: { version: 1, chords: [] },
        categories: { create: { categoryId: category.id } },
      },
    })
    const variation = await p.variation.create({
      data: {
        exerciseId: exercise.id,
        name: 'Uses chord',
        state: 'accepted',
        payload: { version: 1, chords: [{ chordId: chord.id, fingeringId: null }] },
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/library/chords/${chord.id}` })
    expect(res.statusCode).toBe(409)

    await p.variation.delete({ where: { id: variation.id } })
    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('manages chord fingerings through nested routes', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const create = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'Open shape', fingeringData: FINGERING_DATA },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({
      chordId: chord.id,
      label: 'Open shape',
      fingeringData: FINGERING_DATA,
    })

    const list = await app.inject({
      method: 'GET',
      url: `/library/chords/${chord.id}/fingerings`,
    })
    expect(list.statusCode).toBe(200)
    expect(list.json().map((f: { label: string }) => f.label)).toEqual(['Open shape'])

    const update = await app.inject({
      method: 'PATCH',
      url: `/library/chords/${chord.id}/fingerings/${create.json().id}`,
      payload: { label: 'Updated shape' },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json().label).toBe('Updated shape')

    const remove = await app.inject({
      method: 'DELETE',
      url: `/library/chords/${chord.id}/fingerings/${create.json().id}`,
    })
    expect(remove.statusCode).toBe(204)
  })

  it('returns validation errors for invalid fingering operations', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const missingChord = await app.inject({
      method: 'POST',
      url: '/library/chords/missing/fingerings',
      payload: { label: 'No chord', fingeringData: FINGERING_DATA },
    })
    expect(missingChord.statusCode).toBe(404)

    const blankLabel = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: ' ', fingeringData: FINGERING_DATA },
    })
    expect(blankLabel.statusCode).toBe(422)

    const updateMissing = await app.inject({
      method: 'PATCH',
      url: `/library/chords/${chord.id}/fingerings/missing`,
      payload: { label: 'Updated' },
    })
    expect(updateMissing.statusCode).toBe(404)

    const deleteMissing = await app.inject({
      method: 'DELETE',
      url: `/library/chords/${chord.id}/fingerings/missing`,
    })
    expect(deleteMissing.statusCode).toBe(404)
  })

  it('DELETE fingering returns 409 when referenced by a chord_changes Exercise', async () => {
    const app = await buildApp()
    const chord = await createChord()
    const create = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'Open shape', fingeringData: FINGERING_DATA },
    })
    const fingeringId = create.json().id

    const category = await p.category.create({ data: { name: 'Acordes', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Uses fingering',
        difficulty: 2,
        type: 'chord_changes',
        payload: { version: 1, chords: [{ chordId: chord.id, fingeringId }] },
        categories: { create: { categoryId: category.id } },
      },
    })

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/chords/${chord.id}/fingerings/${fingeringId}`,
    })
    expect(res.statusCode).toBe(409)

    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('DELETE fingering returns 409 when referenced by a chord_changes Variation', async () => {
    const app = await buildApp()
    const chord = await createChord()
    const create = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'Open shape', fingeringData: FINGERING_DATA },
    })
    const fingeringId = create.json().id

    const category = await p.category.create({ data: { name: 'Acordes', type: 'exercise' } })
    const exercise = await p.exercise.create({
      data: {
        name: 'Host exercise',
        difficulty: 2,
        type: 'chord_changes',
        payload: { version: 1, chords: [] },
        categories: { create: { categoryId: category.id } },
      },
    })
    const variation = await p.variation.create({
      data: {
        exerciseId: exercise.id,
        name: 'Uses fingering',
        state: 'accepted',
        payload: { version: 1, chords: [{ chordId: chord.id, fingeringId }] },
      },
    })

    const res = await app.inject({
      method: 'DELETE',
      url: `/library/chords/${chord.id}/fingerings/${fingeringId}`,
    })
    expect(res.statusCode).toBe(409)

    await p.variation.delete({ where: { id: variation.id } })
    await p.exercise.delete({ where: { id: exercise.id } })
    await p.category.delete({ where: { id: category.id } })
  })

  it('tags fingerings with a CAGED shape and enforces one-per-letter uniqueness', async () => {
    const app = await buildApp()
    const chord = await createChord()

    const createC = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'C shape', fingeringData: FINGERING_DATA, cagedShape: 'C' },
    })
    expect(createC.statusCode).toBe(201)
    expect(createC.json().cagedShape).toBe('C')

    const duplicateShape = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'Another C shape', fingeringData: FINGERING_DATA, cagedShape: 'C' },
    })
    expect(duplicateShape.statusCode).toBe(409)

    const invalidShape = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'Bad shape', fingeringData: FINGERING_DATA, cagedShape: 'Z' },
    })
    expect(invalidShape.statusCode).toBe(422)

    const createA = await app.inject({
      method: 'POST',
      url: `/library/chords/${chord.id}/fingerings`,
      payload: { label: 'A shape', fingeringData: FINGERING_DATA },
    })
    expect(createA.statusCode).toBe(201)
    expect(createA.json().cagedShape).toBeNull()

    const updateToA = await app.inject({
      method: 'PATCH',
      url: `/library/chords/${chord.id}/fingerings/${createA.json().id}`,
      payload: { cagedShape: 'A' },
    })
    expect(updateToA.statusCode).toBe(200)
    expect(updateToA.json().cagedShape).toBe('A')

    const updateToConflictingC = await app.inject({
      method: 'PATCH',
      url: `/library/chords/${chord.id}/fingerings/${createA.json().id}`,
      payload: { cagedShape: 'C' },
    })
    expect(updateToConflictingC.statusCode).toBe(409)

    const reaffirmOwnShape = await app.inject({
      method: 'PATCH',
      url: `/library/chords/${chord.id}/fingerings/${createA.json().id}`,
      payload: { cagedShape: 'A' },
    })
    expect(reaffirmOwnShape.statusCode).toBe(200)
  })
})
