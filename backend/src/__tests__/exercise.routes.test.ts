import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerExerciseRoutes } from '../infrastructure/entrypoints/routes/exercise.routes.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { DatabaseCatalogAdapter } from '../infrastructure/adapters/catalog/database-catalog.adapter.js'
import { StrummingExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/strumming-exercise-type.plugin.js'
import { DatabaseLibraryReferenceAdapter } from '../infrastructure/adapters/library-reference/database-library-reference.adapter.js'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import { DeleteExercise } from '../application/usecases/DeleteExercise.js'
import { GetExercises } from '../application/usecases/GetExercises.js'
import { GetExercise } from '../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../application/usecases/DuplicateExercise.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'
import { GuitarProExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/guitar-pro-exercise-type.plugin.js'
import { LooperExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/looper-exercise-type.plugin.js'
import { UploadGuitarProFile } from '../application/usecases/UploadGuitarProFile.js'
import { UploadLooperMedia } from '../application/usecases/UploadLooperMedia.js'
import type { FileStoragePort } from '../domain/ports/file-storage.port.js'
import FormData from 'form-data'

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

describe('Exercise routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string

  beforeAll(async () => {
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    const cat = await p.category.create({
      data: { name: 'Técnica', type: 'exercise' },
    })
    categoryId = cat.id
    await p.catalogValue.createMany({
      data: [
        {
          catalog: 'repertoire_status',
          key: 'reading',
          i18nKey: 'catalog.repertoire_status.reading',
          sortOrder: 1,
        },
        {
          catalog: 'repertoire_status',
          key: 'memorization',
          i18nKey: 'catalog.repertoire_status.memorization',
          sortOrder: 2,
        },
        {
          catalog: 'repertoire_status',
          key: 'cleaning',
          i18nKey: 'catalog.repertoire_status.cleaning',
          sortOrder: 3,
        },
        {
          catalog: 'repertoire_status',
          key: 'tempo',
          i18nKey: 'catalog.repertoire_status.tempo',
          sortOrder: 4,
        },
        {
          catalog: 'repertoire_status',
          key: 'interpretation',
          i18nKey: 'catalog.repertoire_status.interpretation',
          sortOrder: 5,
        },
        {
          catalog: 'repertoire_status',
          key: 'maintenance',
          i18nKey: 'catalog.repertoire_status.maintenance',
          sortOrder: 6,
        },
      ],
      skipDuplicates: true,
    })
  })

  afterAll(async () => {
    await p.practice.deleteMany() // cascades to plannedExercise — must run before exercise cleanup
    await p.practiceTemplate.deleteMany() // cascades to block
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseExerciseAdapter(p)
    const catalog = new DatabaseCatalogAdapter(p)
    const registry = new ExerciseTypeRegistryAdapter()
    registry.register(new FreeExerciseTypePlugin())
    registry.register(new StrummingExerciseTypePlugin())
    registry.register(new RepertoireExerciseTypePlugin())
    registry.register(new GuitarProExerciseTypePlugin())
    registry.register(new LooperExerciseTypePlugin())
    const app = await createApp()
    const storage = makeInMemoryStorage()
    registerExerciseRoutes(app, {
      create: new CreateExercise(
        repo,
        catalog,
        registry,
        undefined,
        new DatabaseLibraryReferenceAdapter(p),
      ),
      update: new UpdateExercise(repo, catalog),
      archive: new ArchiveExercise(repo),
      delete: new DeleteExercise(repo),
      getAll: new GetExercises(repo),
      getOne: new GetExercise(repo),
      duplicate: new DuplicateExercise(repo),
      uploadGuitarProFile: new UploadGuitarProFile(repo, storage),
      uploadLooperMedia: new UploadLooperMedia(repo, storage),
      storage,
    })
    return app
  }

  it('POST /exercises creates an exercise', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Escala mayor', difficulty: 3, categoryIds: [categoryId] },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.name).toBe('Escala mayor')
    expect(body.difficulty).toBe(3)
    expect(body.archived).toBe(false)
    expect(body.categories).toHaveLength(1)
    expect(body.categories[0].id).toBe(categoryId)
  })

  it('GET /exercises returns list', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.statusCode).toBe(200)
    expect(Array.isArray(res.json())).toBe(true)
    expect(res.json().length).toBeGreaterThan(0)
  })

  it('GET /exercises?categoryId= filters by category', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `/exercises?categoryId=${categoryId}` })
    expect(res.statusCode).toBe(200)
    expect(
      res
        .json()
        .every((e: { categories: { id: string }[] }) =>
          e.categories.some((c) => c.id === categoryId),
        ),
    ).toBe(true)
  })

  it('GET /exercises/:id returns full detail', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Arpegio', difficulty: 4, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'GET', url: `/exercises/${id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json().id).toBe(id)
  })

  it('PATCH /exercises/:id updates fields', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Old', difficulty: 2, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({
      method: 'PATCH',
      url: `/exercises/${id}`,
      payload: { name: 'New', difficulty: 5 },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().name).toBe('New')
    expect(res.json().difficulty).toBe(5)
  })

  it('POST /exercises/:id/archive archives the exercise', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'To Archive', difficulty: 1, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/archive` })
    expect(res.statusCode).toBe(200)
    expect(res.json().archived).toBe(true)
  })

  it('GET /exercises excludes archived by default', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises' })
    expect(res.json().every((e: { archived: boolean }) => !e.archived)).toBe(true)
  })

  it('GET /exercises?archived=true includes archived', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/exercises?archived=true' })
    expect(res.json().some((e: { archived: boolean }) => e.archived)).toBe(true)
  })

  it('DELETE /exercises/:id deletes an exercise with no practice history', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'To Delete', difficulty: 1, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'DELETE', url: `/exercises/${id}` })
    expect(res.statusCode).toBe(204)

    const getRes = await app.inject({ method: 'GET', url: `/exercises/${id}` })
    expect(getRes.statusCode).toBe(404)
  })

  it('DELETE /exercises/:id returns 409 when the exercise has practice history', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'With History', difficulty: 1, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const practice = await p.practice.create({
      data: { state: 'completed', type: 'normal', totalDurationMinutes: 30 },
    })
    await p.plannedExercise.create({
      data: {
        practiceId: practice.id,
        exerciseId: id,
        state: 'performed',
        inclusionReasonKey: 'variety',
        order: 0,
        plannedDurationSeconds: 300,
        snapshotExerciseName: 'With History',
        snapshotDifficulty: 1,
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/exercises/${id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ codes: ['has_practice_history'] })

    const getRes = await app.inject({ method: 'GET', url: `/exercises/${id}` })
    expect(getRes.statusCode).toBe(200)
  })

  it('DELETE /exercises/:id returns 409 when the exercise is pinned in a practice template block', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Pinned', difficulty: 1, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const template = await p.practiceTemplate.create({
      data: { name: 'Template', totalDurationMinutes: 30 },
    })
    await p.block.create({
      data: {
        templateId: template.id,
        mode: 'pinned',
        exerciseId: id,
        minExercises: 1,
        maxExercises: 1,
        order: 0,
      },
    })

    const res = await app.inject({ method: 'DELETE', url: `/exercises/${id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ codes: ['pinned_in_template'] })

    const getRes = await app.inject({ method: 'GET', url: `/exercises/${id}` })
    expect(getRes.statusCode).toBe(200)
  })

  it('POST /exercises/:id/duplicate creates an independent copy', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Original', difficulty: 3, categoryIds: [categoryId] },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/duplicate` })
    expect(res.statusCode).toBe(201)
    expect(res.json().id).not.toBe(id)
    expect(res.json().name).toContain('Original')
  })

  it('POST /exercises creates a repertoire exercise with all fields', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Romance Anónimo',
        difficulty: 3,
        categoryIds: [categoryId],
        type: 'repertoire',
        title: 'Romance Anónimo',
        artistComposer: 'Anónimo',
        section: 'Intro',
        pieceStatusKey: 'reading',
        currentBpm: 60,
        targetBpm: 100,
      },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.type).toBe('repertoire')
    expect(body.title).toBe('Romance Anónimo')
    expect(body.artistComposer).toBe('Anónimo')
    expect(body.pieceStatusKey).toBe('reading')
    expect(body.currentBpm).toBe(60)
    expect(body.targetBpm).toBe(100)
  })

  it('POST /exercises with invalid pieceStatusKey returns 422', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Test',
        difficulty: 3,
        categoryIds: [categoryId],
        pieceStatusKey: 'not_a_real_status',
      },
    })
    expect(res.statusCode).toBe(422)
  })

  describe('Instructions Gate (ADR-0068, issue #498)', () => {
    it('defaults instructionsGateRecommended to false when not specified', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: { name: 'Sin gate', difficulty: 3, categoryIds: [categoryId] },
      })
      expect(res.statusCode).toBe(201)
      expect(res.json().instructionsGateRecommended).toBe(false)
    })

    it('creates an exercise with instructionsGateRecommended: true when instructions are present', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Con gate',
          difficulty: 3,
          categoryIds: [categoryId],
          instructions: '<p>Configura el capo en el traste 3.</p>',
          instructionsGateRecommended: true,
        },
      })
      expect(res.statusCode).toBe(201)
      expect(res.json().instructionsGateRecommended).toBe(true)
    })

    it('rejects instructionsGateRecommended: true with no instructions', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Gate sin instrucciones',
          difficulty: 3,
          categoryIds: [categoryId],
          instructionsGateRecommended: true,
        },
      })
      expect(res.statusCode).toBe(400)
    })

    it('rejects instructionsGateRecommended: true with whitespace-only instructions', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Gate con instrucciones vacías',
          difficulty: 3,
          categoryIds: [categoryId],
          instructions: '   ',
          instructionsGateRecommended: true,
        },
      })
      expect(res.statusCode).toBe(400)
    })

    it('PATCH allows enabling instructionsGateRecommended when instructions already exist', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Ya tiene instrucciones',
          difficulty: 3,
          categoryIds: [categoryId],
          instructions: '<p>Paso 1, paso 2.</p>',
        },
      })
      const { id } = created.json()

      const res = await app.inject({
        method: 'PATCH',
        url: `/exercises/${id}`,
        payload: { instructionsGateRecommended: true },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().instructionsGateRecommended).toBe(true)
    })

    it('PATCH rejects enabling instructionsGateRecommended with no instructions on the existing exercise', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: { name: 'Sin instrucciones', difficulty: 3, categoryIds: [categoryId] },
      })
      const { id } = created.json()

      const res = await app.inject({
        method: 'PATCH',
        url: `/exercises/${id}`,
        payload: { instructionsGateRecommended: true },
      })
      expect(res.statusCode).toBe(400)
    })

    it('PATCH rejects clearing instructions while instructionsGateRecommended is already true', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Con gate activo',
          difficulty: 3,
          categoryIds: [categoryId],
          instructions: '<p>Instrucciones.</p>',
          instructionsGateRecommended: true,
        },
      })
      const { id } = created.json()

      const res = await app.inject({
        method: 'PATCH',
        url: `/exercises/${id}`,
        payload: { instructions: null },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /exercises/:id/duplicate copies instructionsGateRecommended', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Original con gate',
          difficulty: 3,
          categoryIds: [categoryId],
          instructions: '<p>Instrucciones.</p>',
          instructionsGateRecommended: true,
        },
      })
      const { id } = created.json()

      const res = await app.inject({ method: 'POST', url: `/exercises/${id}/duplicate` })
      expect(res.statusCode).toBe(201)
      expect(res.json().instructionsGateRecommended).toBe(true)
    })
  })

  it('POST /exercises/:id/duplicate copies repertoire fields', async () => {
    const app = await buildApp()
    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Pieza',
        difficulty: 3,
        categoryIds: [categoryId],
        type: 'repertoire',
        title: 'La Pieza',
        pieceStatusKey: 'tempo',
        currentBpm: 80,
        targetBpm: 120,
      },
    })
    const { id } = created.json()

    const res = await app.inject({ method: 'POST', url: `/exercises/${id}/duplicate` })
    expect(res.statusCode).toBe(201)
    const copy = res.json()
    expect(copy.type).toBe('repertoire')
    expect(copy.title).toBe('La Pieza')
    expect(copy.pieceStatusKey).toBe('tempo')
    expect(copy.currentBpm).toBe(80)
    expect(copy.targetBpm).toBe(120)
  })

  describe('guitar_pro', () => {
    // What the form sends before uploading the file (ADR-0079: never omitted).
    const emptyGuitarPro = {
      version: 1,
      filePath: '',
      originalFilename: '',
      trackIndex: 0,
      artist: null,
    }

    it('creates a guitar_pro exercise with the placeholder payload', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Canon en Re',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'guitar_pro',
          payload: emptyGuitarPro,
        },
      })
      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body.type).toBe('guitar_pro')
      expect(body.payload).toEqual({
        version: 1,
        filePath: '',
        originalFilename: '',
        trackIndex: 0,
        artist: null,
      })
    })

    it('POST /exercises/:id/guitar-pro-file uploads a file and returns its path + url', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Pieza GP',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'guitar_pro',
          payload: emptyGuitarPro,
        },
      })
      const { id } = created.json()

      const form = new FormData()
      form.append('file', Buffer.from('fake gp5 bytes'), { filename: 'song.gp5' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/guitar-pro-file`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.originalFilename).toBe('song.gp5')
      expect(body.filePath).toContain(id)
      expect(body.url).toContain('/uploads')

      const patched = await app.inject({
        method: 'PATCH',
        url: `/exercises/${id}`,
        payload: {
          payload: {
            version: 1,
            filePath: body.filePath,
            originalFilename: 'song.gp5',
            trackIndex: 0,
            artist: null,
          },
        },
      })
      expect(patched.statusCode).toBe(200)
      expect(patched.json().payload.filePath).toBe(body.filePath)
      expect(patched.json().payload.url).toBe(body.url)

      const fetched = await app.inject({ method: 'GET', url: `/exercises/${id}` })
      expect(fetched.json().payload.url).toBe(body.url)
    })

    it('POST /exercises/:id/guitar-pro-file rejects a disallowed extension', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Pieza GP',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'guitar_pro',
          payload: emptyGuitarPro,
        },
      })
      const { id } = created.json()

      const form = new FormData()
      form.append('file', Buffer.from('not a gp file'), { filename: 'notes.txt' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/guitar-pro-file`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(422)
    })

    it('POST /exercises/:id/guitar-pro-file rejects upload for a non guitar_pro exercise', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Ejercicio libre',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'free',
        },
      })
      const { id } = created.json()

      const form = new FormData()
      form.append('file', Buffer.from('fake gp5 bytes'), { filename: 'song.gp5' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/guitar-pro-file`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(422)
    })

    it('POST /exercises/:id/guitar-pro-file returns 404 for unknown exercise', async () => {
      const app = await buildApp()
      const form = new FormData()
      form.append('file', Buffer.from('fake gp5 bytes'), { filename: 'song.gp5' })
      const res = await app.inject({
        method: 'POST',
        url: '/exercises/00000000-0000-0000-0000-000000000000/guitar-pro-file',
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(404)
    })
  })

  describe('looper', () => {
    const validSegments = [{ label: 'Intro', start: 0, end: 10, repeatCount: 3, playbackRate: 1 }]

    async function createLooperExercise(app: Awaited<ReturnType<typeof buildApp>>) {
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
            segments: validSegments,
          },
        },
      })
      return created.json() as { id: string }
    }

    it('rejects a looper exercise created without a payload (ADR-0079)', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
        },
      })
      expect(res.statusCode).toBe(422)
    })

    it('rejects a payload with no Loop Segments', async () => {
      const res = await (
        await buildApp()
      ).inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
            segments: [],
          },
        },
      })
      expect(res.statusCode).toBe(422)
    })

    it('rejects a Loop Segment with end <= start', async () => {
      const res = await (
        await buildApp()
      ).inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
            segments: [{ label: null, start: 10, end: 5, repeatCount: 1, playbackRate: 1 }],
          },
        },
      })
      expect(res.statusCode).toBe(422)
    })

    it('rejects an external_url origin with a missing url', async () => {
      const res = await (
        await buildApp()
      ).inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'external_url', mediaKind: 'audio', url: '' },
            segments: validSegments,
          },
        },
      })
      expect(res.statusCode).toBe(422)
    })

    it('accepts "infinite" as a Loop Segment repeatCount', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Riff a repetir',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'looper',
          payload: {
            version: 1,
            mediaSource: { origin: 'youtube', mediaKind: 'video', url: 'https://youtu.be/abc123' },
            segments: [
              { label: null, start: 0, end: 10, repeatCount: 'infinite', playbackRate: 1 },
            ],
          },
        },
      })
      expect(res.statusCode).toBe(201)
      expect(res.json().payload.segments[0].repeatCount).toBe('infinite')
    })

    it('POST /exercises/:id/looper-media uploads an audio file and returns its path + url', async () => {
      const app = await buildApp()
      const { id } = await createLooperExercise(app)

      const form = new FormData()
      form.append('file', Buffer.from('fake mp3 bytes'), { filename: 'riff.mp3' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/looper-media?mediaKind=audio`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.originalFilename).toBe('riff.mp3')
      expect(body.filePath).toContain(id)
      expect(body.url).toContain('/uploads')

      const patched = await app.inject({
        method: 'PATCH',
        url: `/exercises/${id}`,
        payload: {
          payload: {
            version: 1,
            mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath: body.filePath },
            segments: validSegments,
          },
        },
      })
      expect(patched.statusCode).toBe(200)
      expect(patched.json().payload.mediaSource.url).toBe(body.url)

      const fetched = await app.inject({ method: 'GET', url: `/exercises/${id}` })
      expect(fetched.json().payload.mediaSource.url).toBe(body.url)
    })

    it('POST /exercises/:id/looper-media uploads a video file and returns its path + url', async () => {
      const app = await buildApp()
      const { id } = await createLooperExercise(app)

      const form = new FormData()
      form.append('file', Buffer.from('fake mp4 bytes'), { filename: 'riff.mp4' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/looper-media?mediaKind=video`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().filePath).toContain(id)
    })

    it('rejects an audio upload with a disallowed extension', async () => {
      const app = await buildApp()
      const { id } = await createLooperExercise(app)

      const form = new FormData()
      form.append('file', Buffer.from('not audio'), { filename: 'notes.txt' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/looper-media?mediaKind=audio`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(422)
    })

    it('rejects a video file when mediaKind=audio is requested', async () => {
      const app = await buildApp()
      const { id } = await createLooperExercise(app)

      const form = new FormData()
      form.append('file', Buffer.from('fake mp4 bytes'), { filename: 'riff.mp4' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/looper-media?mediaKind=audio`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(422)
    })

    it('rejects upload for a non-looper exercise', async () => {
      const app = await buildApp()
      const created = await app.inject({
        method: 'POST',
        url: '/exercises',
        payload: {
          name: 'Ejercicio libre',
          difficulty: 3,
          categoryIds: [categoryId],
          type: 'free',
        },
      })
      const { id } = created.json()

      const form = new FormData()
      form.append('file', Buffer.from('fake mp3 bytes'), { filename: 'riff.mp3' })
      const res = await app.inject({
        method: 'POST',
        url: `/exercises/${id}/looper-media?mediaKind=audio`,
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(422)
    })

    it('POST /exercises/:id/looper-media returns 404 for unknown exercise', async () => {
      const app = await buildApp()
      const form = new FormData()
      form.append('file', Buffer.from('fake mp3 bytes'), { filename: 'riff.mp3' })
      const res = await app.inject({
        method: 'POST',
        url: '/exercises/00000000-0000-0000-0000-000000000000/looper-media?mediaKind=audio',
        payload: form,
        headers: form.getHeaders(),
      })
      expect(res.statusCode).toBe(404)
    })
  })

  it('keeps the source given on creation through read and edit (ADR-0077)', async () => {
    const app = await buildApp()
    const base = { name: 'Del asistente', difficulty: 2, categoryIds: [categoryId] }
    const create = (extra: object) =>
      app.inject({ method: 'POST', url: '/exercises', payload: { ...base, ...extra } })

    expect((await create({})).json().source).toBe('user')
    expect((await create({ source: 'seed' })).statusCode).toBe(422)
    const created = await create({ source: 'assistant' })
    expect(created.json().source).toBe('assistant')

    const url = `/exercises/${created.json().id}`
    await app.inject({ method: 'PATCH', url, payload: { name: 'Editado', source: 'user' } })
    expect((await app.inject({ method: 'GET', url })).json().source).toBe('assistant')
  })

  it('rejects a payload that points to a missing library item (ADR-0079)', async () => {
    const app = await buildApp()
    const payload = { version: 2, strummingPatternId: 'missing' }
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: {
        name: 'Sin patrón',
        difficulty: 2,
        categoryIds: [categoryId],
        type: 'strumming',
        payload,
      },
    })
    expect(res.statusCode).toBe(422)

    const created = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Libre', difficulty: 2, categoryIds: [categoryId] },
    })
    const updated = await app.inject({
      method: 'PATCH',
      url: `/exercises/${created.json().id}`,
      payload: { payload },
    })
    // A free exercise declares no references, so any payload is accepted.
    expect(updated.statusCode).toBe(200)
  })

  it('answers 422, not a database dump, for an unknown category', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/exercises',
      payload: { name: 'Sin categoría', difficulty: 2, categoryIds: ['missing'] },
    })
    expect(res.statusCode).toBe(422)
    expect(res.json().error).toBe('Unknown category or metronome preset id')
  })
})
