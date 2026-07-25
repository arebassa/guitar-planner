import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import multipart from '@fastify/multipart'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerAttachmentRoutes } from '../infrastructure/entrypoints/routes/attachment.routes.js'
import { registerExerciseRoutes } from '../infrastructure/entrypoints/routes/exercise.routes.js'
import { DatabaseExerciseAdapter } from '../infrastructure/adapters/exercise/database-exercise.adapter.js'
import { DatabaseCatalogAdapter } from '../infrastructure/adapters/catalog/database-catalog.adapter.js'
import { DatabaseAttachmentAdapter } from '../infrastructure/adapters/attachment/database-attachment.adapter.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { GetExercises } from '../application/usecases/GetExercises.js'
import { GetExercise } from '../application/usecases/GetExercise.js'
import { UpdateExercise } from '../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import { DeleteExercise } from '../application/usecases/DeleteExercise.js'
import { DuplicateExercise } from '../application/usecases/DuplicateExercise.js'
import { UploadAttachment } from '../application/usecases/UploadAttachment.js'
import { UploadGuitarProFile } from '../application/usecases/UploadGuitarProFile.js'
import { UploadLooperMedia } from '../application/usecases/UploadLooperMedia.js'
import { DeleteAttachment } from '../application/usecases/DeleteAttachment.js'
import { GetAttachments } from '../application/usecases/GetAttachments.js'
import type { FileStoragePort } from '../domain/ports/file-storage.port.js'
import FormData from 'form-data'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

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

describe('Attachment routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  let categoryId: string
  let exerciseId: string

  beforeAll(async () => {
    await p.exerciseAttachment.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    const cat = await p.category.create({ data: { name: 'Técnica', type: 'exercise' } })
    categoryId = cat.id
    await p.catalogValue.createMany({
      data: [
        {
          catalog: 'repertoire_status',
          key: 'reading',
          i18nKey: 'catalog.repertoire_status.reading',
          sortOrder: 1,
        },
      ],
      skipDuplicates: true,
    })
  })

  afterAll(async () => {
    await p.exerciseAttachment.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.category.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const exerciseRepo = new DatabaseExerciseAdapter(p)
    const catalog = new DatabaseCatalogAdapter(p)
    const registry = new ExerciseTypeRegistryAdapter()
    registry.register(new FreeExerciseTypePlugin())
    registry.register(new RepertoireExerciseTypePlugin())
    const attachmentRepo = new DatabaseAttachmentAdapter(p)
    const storage = makeInMemoryStorage()

    const app = await createApp('/tmp')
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
    registerAttachmentRoutes(app, {
      upload: new UploadAttachment(attachmentRepo, exerciseRepo, storage),
      delete: new DeleteAttachment(attachmentRepo, storage),
      getAll: new GetAttachments(attachmentRepo, storage),
    })
    return app
  }

  it('GET /exercises/:id/attachments returns empty list', async () => {
    const app = await buildApp()
    const ex = await p.exercise.create({
      data: { name: 'Test', difficulty: 3, categories: { create: [{ categoryId }] } },
    })
    exerciseId = ex.id
    const res = await app.inject({ method: 'GET', url: `/exercises/${exerciseId}/attachments` })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual([])
  })

  it('POST /exercises/:id/attachments uploads a file', async () => {
    const app = await buildApp()
    const form = new FormData()
    form.append('file', Buffer.from('fake image data'), {
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
    })
    const res = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/attachments`,
      payload: form,
      headers: form.getHeaders(),
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.filename).toBe('photo.jpg')
    expect(body.mimeType).toBe('image/jpeg')
    expect(body.url).toContain('/uploads/')
  })

  it('GET /exercises/:id/attachments lists uploaded attachment', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `/exercises/${exerciseId}/attachments` })
    expect(res.statusCode).toBe(200)
    const list = res.json()
    expect(list).toHaveLength(1)
    expect(list[0].filename).toBe('photo.jpg')
  })

  it('POST rejects disallowed mime type', async () => {
    const app = await buildApp()
    const form = new FormData()
    form.append('file', Buffer.from('exe content'), {
      filename: 'virus.exe',
      contentType: 'application/octet-stream',
    })
    const res = await app.inject({
      method: 'POST',
      url: `/exercises/${exerciseId}/attachments`,
      payload: form,
      headers: form.getHeaders(),
    })
    expect(res.statusCode).toBe(422)
  })

  it('DELETE /exercises/:id/attachments/:attachmentId removes attachment', async () => {
    const app = await buildApp()
    const attachments = await p.exerciseAttachment.findMany({ where: { exerciseId } })
    const attachmentId = attachments[0]!.id

    const res = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exerciseId}/attachments/${attachmentId}`,
    })
    expect(res.statusCode).toBe(204)

    const after = await p.exerciseAttachment.findMany({ where: { exerciseId } })
    expect(after).toHaveLength(0)
  })

  it('DELETE returns 404 for unknown attachment', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exerciseId}/attachments/nonexistent-id`,
    })
    expect(res.statusCode).toBe(404)
  })

  it('POST returns 404 for unknown exercise', async () => {
    const app = await buildApp()
    const form = new FormData()
    form.append('file', Buffer.from('data'), {
      filename: 'file.jpg',
      contentType: 'image/jpeg',
    })
    const res = await app.inject({
      method: 'POST',
      url: '/exercises/nonexistent-id/attachments',
      payload: form,
      headers: form.getHeaders(),
    })
    expect(res.statusCode).toBe(404)
  })
})
