import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerExerciseRoutes } from '../infrastructure/entrypoints/routes/exercise.routes.js'
import { registerVariationRoutes } from '../infrastructure/entrypoints/routes/variation.routes.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { DatabaseVariationAdapter } from '../infrastructure/adapters/variation/database-variation.adapter.js'
import { DatabaseCatalogAdapter } from '../infrastructure/adapters/catalog/database-catalog.adapter.js'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import { DeleteExercise } from '../application/usecases/DeleteExercise.js'
import { GetExercises } from '../application/usecases/GetExercises.js'
import { GetExercise } from '../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../application/usecases/DuplicateExercise.js'
import { DatabaseStrummingPatternAdapter } from '../infrastructure/adapters/strumming-pattern/database-strumming-pattern.adapter.js'
import { CreateVariation } from '../application/usecases/CreateVariation.js'
import { UpdateVariation } from '../application/usecases/UpdateVariation.js'
import { ArchiveVariation } from '../application/usecases/ArchiveVariation.js'
import { DeleteVariation } from '../application/usecases/DeleteVariation.js'
import { GetVariations } from '../application/usecases/GetVariations.js'
import { GetVariation } from '../application/usecases/GetVariation.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'
import { UploadGuitarProFile } from '../application/usecases/UploadGuitarProFile.js'
import { UploadLooperMedia } from '../application/usecases/UploadLooperMedia.js'
import type { FileStoragePort } from '../domain/ports/file-storage.port.js'

function makeInMemoryStorage(): FileStoragePort {
  const store = new Map<string, Buffer>()
  const root = '/fake-uploads'
  return {
    uploadsRoot: root,
    async save(exerciseId, filename, buffer) {
      const path = `${root}/exercises/${exerciseId}/${filename}`
      store.set(path, buffer)
      return path
    },
    async delete(filePath) {
      store.delete(filePath)
    },
    buildPublicUrl(filePath) {
      return filePath.replace(root, '/uploads')
    },
  }
}

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Variation routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let exerciseId: string

  beforeAll(async () => {
    await p.variation.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.metronomePreset.deleteMany({ where: { name: { startsWith: 'Exercise-level' } } })
    await p.metronomePreset.deleteMany({ where: { name: { startsWith: 'Variation-level' } } })

    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    const ex = await p.exercise.create({
      data: {
        name: 'Escala mayor',
        difficulty: 3,
        bpm: 100,
        categories: { create: { categoryId: cat.id } },
      },
    })
    exerciseId = ex.id
  })

  afterAll(async () => {
    await p.practice.deleteMany() // cascades to plannedExercise — must run before variation/exercise cleanup
    await p.variation.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.metronomePreset.deleteMany({ where: { name: { startsWith: 'Exercise-level' } } })
    await p.metronomePreset.deleteMany({ where: { name: { startsWith: 'Variation-level' } } })
    await p.$disconnect()
  })

  async function buildApp() {
    const exerciseRepo = new DatabaseExerciseAdapter(p)
    const variationRepo = new DatabaseVariationAdapter(p)
    const catalog = new DatabaseCatalogAdapter(p)
    const registry = new ExerciseTypeRegistryAdapter()
    registry.register(new FreeExerciseTypePlugin())
    registry.register(new RepertoireExerciseTypePlugin())
    const app = await createApp()
    const storage = makeInMemoryStorage()
    registerExerciseRoutes(app, {
      create: new CreateExercise(exerciseRepo, catalog, registry),
      update: new UpdateExercise(exerciseRepo, catalog),
      archive: new ArchiveExercise(exerciseRepo),
      delete: new DeleteExercise(exerciseRepo),
      getAll: new GetExercises(exerciseRepo),
      getOne: new GetExercise(exerciseRepo),
      duplicate: new DuplicateExercise(exerciseRepo),
      uploadGuitarProFile: new UploadGuitarProFile(exerciseRepo, storage),
      uploadLooperMedia: new UploadLooperMedia(exerciseRepo, storage),
      storage,
    })
    registerVariationRoutes(app, {
      create: new CreateVariation(
        variationRepo,
        exerciseRepo,
        new DatabaseStrummingPatternAdapter(p),
      ),
      update: new UpdateVariation(
        variationRepo,
        exerciseRepo,
        new DatabaseStrummingPatternAdapter(p),
      ),
      archive: new ArchiveVariation(variationRepo),
      delete: new DeleteVariation(variationRepo),
      getAll: new GetVariations(variationRepo, exerciseRepo),
      getOne: new GetVariation(variationRepo, exerciseRepo),
    })
    return app
  }

  it('POST /exercises/:id/variations creates a variation with accepted state', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'Versión lenta', bpm: 60 },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Versión lenta')
    expect(body.state).toBe('accepted')
    expect(body.archived).toBe(false)
    expect(body.bpm).toBe(60)
  })

  it('GET /exercises/:id/variations returns list with resolved values', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations`,
    })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(Array.isArray(list)).toBe(true)
    expect(list.length).toBeGreaterThan(0)
    // resolvedDifficulty falls back to exercise difficulty when variation has none
    expect(list[0].resolvedDifficulty).toBe(3)
    // resolvedBpm uses the variation's own bpm when set
    expect(list[0].resolvedBpm).toBe(60)
  })

  it('GET /exercises/:id/variations/:varId returns single resolved variation', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'Detail test' },
    })
    const { id: varId } = created.json()

    const res = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations/${varId}`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(varId)
    // difficulty is null → resolves from exercise (3)
    expect(res.json().resolvedDifficulty).toBe(3)
    // bpm is null → resolves from exercise (100)
    expect(res.json().resolvedBpm).toBe(100)
  })

  it('PATCH /exercises/:id/variations/:varId updates fields', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'Before' },
    })
    const { id: varId } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/exercises/${exerciseId}/variations/${varId}`,
      payload: { name: 'After', bpm: 140 },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('After')
    expect(res.json().bpm).toBe(140)
  })

  it('POST /exercises/:id/variations/:varId/archive archives the variation', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'To Archive' },
    })
    const { id: varId } = created.json()

    const res = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations/${varId}/archive`,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().archived).toBe(true)
  })

  it('DELETE /exercises/:id/variations/:varId deletes a variation with no practice history', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'To Delete' },
    })
    const { id: varId } = created.json()

    const res = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exerciseId}/variations/${varId}`,
    })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations/${varId}`,
    })
    expect(getRes.statusCode).toBe(404)
  })

  it('DELETE /exercises/:id/variations/:varId returns 409 when the variation has practice history', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: 'With History' },
    })
    const { id: varId } = created.json()

    const practice = await p.practice.create({
      data: { state: 'completed', type: 'normal', totalDurationMinutes: 30 },
    })
    await p.plannedExercise.create({
      data: {
        practiceId: practice.id,
        exerciseId,
        variationId: varId,
        state: 'performed',
        inclusionReasonKey: 'variety',
        order: 0,
        plannedDurationSeconds: 300,
        snapshotExerciseName: 'With History',
        snapshotDifficulty: 1,
      },
    })

    const res = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exerciseId}/variations/${varId}`,
    })
    expect(res.statusCode).toBe(409)

    const getRes = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations/${varId}`,
    })
    expect(getRes.statusCode).toBe(200)
  })

  it('GET /exercises/:id/variations excludes archived by default', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations`,
    })
    expect(res.json().every((v: { archived: boolean }) => !v.archived)).toBe(true)
  })

  it('GET /exercises/:id/variations?archived=true includes archived', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: `/exercises/${exerciseId}/variations?archived=true`,
    })
    expect(res.json().some((v: { archived: boolean }) => v.archived)).toBe(true)
  })

  it('POST with empty name returns 400', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/variations`,
      payload: { name: '   ' },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error).toContain('empty')
  })

  it('POST to unknown exercise returns 404', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises/00000000-0000-0000-0000-000000000000/variations',
      payload: { name: 'Orphan' },
    })
    expect(res.statusCode).toBe(404)
  })

  // ── resolvedMetronomePresetId (ADR-0064) — mirrors resolvedBpm exactly ──
  describe('resolvedMetronomePresetId', () => {
    async function makePreset(name: string) {
      return p.metronomePreset.create({
        data: {
          name,
          mode: 'basic',
          timeSignature: '4/4',
          beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
        },
      })
    }

    it('resolves to null when neither exercise nor variation has a preset', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: `/exercises/${exerciseId}/variations`,
        payload: { name: 'No preset anywhere' },
      })
      const { id: varId } = created.json()

      const res = await app.inject({
        method: 'GET',
        url: `/exercises/${exerciseId}/variations/${varId}`,
      })
      expect(res.json().resolvedMetronomePresetId).toBeNull()
    })

    it('resolves to the exercise-level preset when the variation has none', async () => {
      const preset = await makePreset('Exercise-level preset')
      await p.exercise.update({
        where: { id: exerciseId },
        data: { metronomePresetId: preset.id },
      })
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: `/exercises/${exerciseId}/variations`,
        payload: { name: 'Inherits exercise preset' },
      })
      const { id: varId } = created.json()

      const res = await app.inject({
        method: 'GET',
        url: `/exercises/${exerciseId}/variations/${varId}`,
      })
      expect(res.json().resolvedMetronomePresetId).toBe(preset.id)

      await p.exercise.update({ where: { id: exerciseId }, data: { metronomePresetId: null } })
    })

    it('a variation-level preset overrides the exercise-level preset', async () => {
      const exercisePreset = await makePreset('Exercise-level (overridden)')
      const variationPreset = await makePreset('Variation-level (wins)')
      await p.exercise.update({
        where: { id: exerciseId },
        data: { metronomePresetId: exercisePreset.id },
      })
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: `/exercises/${exerciseId}/variations`,
        payload: { name: 'Overrides with its own preset', metronomePresetId: variationPreset.id },
      })
      const { id: varId } = created.json()

      const res = await app.inject({
        method: 'GET',
        url: `/exercises/${exerciseId}/variations/${varId}`,
      })
      expect(res.json().resolvedMetronomePresetId).toBe(variationPreset.id)

      await p.exercise.update({ where: { id: exerciseId }, data: { metronomePresetId: null } })
    })
  })

  it('keeps the source given on creation through read and edit (ADR-0077)', async () => {
    const app = await buildApp()
    const base = `/exercises/${exerciseId}/variations`
    const create = (extra: object) =>
      app.inject({ method: 'POST', url: base, payload: { name: 'Fuente', ...extra } })

    expect((await create({})).json().source).toBe('user')
    expect((await create({ source: 'seed' })).statusCode).toBe(422)
    const created = await create({ source: 'assistant' })
    expect(created.json().source).toBe('assistant')

    const url = `${base}/${created.json().id}`
    await app.inject({ method: 'PATCH', url, payload: { name: 'Editada', source: 'user' } })
    expect((await app.inject({ method: 'GET', url })).json().source).toBe('assistant')
  })
})
