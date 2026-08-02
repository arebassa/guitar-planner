import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerBookRoutes } from '../infrastructure/entrypoints/routes/book.routes.js'
import { registerBookReferenceRoutes } from '../infrastructure/entrypoints/routes/book-reference.routes.js'
import { DatabaseBookAdapter } from '../infrastructure/adapters/book/database-book.adapter.js'
import { DatabaseBookReferenceAdapter } from '../infrastructure/adapters/book/database-book-reference.adapter.js'
import { CreateBook } from '../application/usecases/CreateBook.js'
import { UpdateBook } from '../application/usecases/UpdateBook.js'
import { DeleteBook } from '../application/usecases/DeleteBook.js'
import { GetBooks } from '../application/usecases/GetBooks.js'
import { GetBook } from '../application/usecases/GetBook.js'
import { UploadBookCover } from '../application/usecases/UploadBookCover.js'
import { CreateBookReference } from '../application/usecases/CreateBookReference.js'
import { UpdateBookReference } from '../application/usecases/UpdateBookReference.js'
import { DeleteBookReference } from '../application/usecases/DeleteBookReference.js'
import { GetBookReferences } from '../application/usecases/GetBookReferences.js'
import { GetBookExercises } from '../application/usecases/GetBookExercises.js'
import type { FileStoragePort } from '../domain/ports/file-storage.port.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Book routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma
  const storage: FileStoragePort = {
    uploadsRoot: '/tmp/uploads',
    save: async (bookId, filename) => `books/${bookId}/${filename}`,
    delete: async () => undefined,
    buildPublicUrl: (filePath) => `/uploads/${filePath}`,
  }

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
    await p.bookReference.deleteMany()
    await p.exerciseCategory.deleteMany()
    await p.exercise.deleteMany()
    await p.bookCategory.deleteMany()
    await p.book.deleteMany()
    await p.category.deleteMany()
  }

  async function buildApp() {
    const bookRepo = new DatabaseBookAdapter(p)
    const referenceRepo = new DatabaseBookReferenceAdapter(p)
    const app = await createApp()
    registerBookRoutes(app, {
      create: new CreateBook(bookRepo),
      getAll: new GetBooks(bookRepo),
      getOne: new GetBook(bookRepo),
      update: new UpdateBook(bookRepo),
      delete: new DeleteBook(bookRepo),
      uploadCover: new UploadBookCover(bookRepo, storage),
      storage,
    })
    registerBookReferenceRoutes(app, {
      create: new CreateBookReference(referenceRepo, bookRepo),
      getByExercise: new GetBookReferences(referenceRepo),
      getByBook: new GetBookExercises(referenceRepo),
      update: new UpdateBookReference(referenceRepo),
      delete: new DeleteBookReference(referenceRepo),
    })
    return app
  }

  async function createCategory(name = 'Books') {
    return p.category.create({ data: { name, type: 'exercise' } })
  }

  async function createBook(title = 'Modern Method') {
    return p.book.create({
      data: {
        title,
        author: 'William Leavitt',
        publisher: 'Berklee',
        year: 1966,
        edition: 'Vol. 1',
        isbn: '123456',
        url: 'https://example.test/book',
        notes: 'Classic method',
      },
    })
  }

  async function createExercise(name = 'Reading study') {
    return p.exercise.create({
      data: {
        name,
        difficulty: 2,
        type: 'free',
        payload: {},
      },
    })
  }

  it('POST /library/books creates a book with categories', async () => {
    const app = await buildApp()
    const category = await createCategory()

    const res = await app.inject({
      method: 'POST',
      url: '/library/books',
      payload: {
        title: '  Modern Method  ',
        author: 'William Leavitt',
        publisher: 'Berklee',
        year: 1966,
        edition: 'Vol. 1',
        isbn: '123456',
        url: 'https://example.test/book',
        notes: 'Classic method',
        categoryIds: [category.id],
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({
      title: 'Modern Method',
      author: 'William Leavitt',
      categoryIds: [category.id],
      coverUrl: null,
    })
  })

  it('POST /library/books rejects blank titles', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'POST',
      url: '/library/books',
      payload: { title: ' ' },
    })

    expect(res.statusCode).toBe(400)
  })

  it('GET /library/books lists, filters, and returns public cover URLs', async () => {
    const app = await buildApp()
    const category = await createCategory()
    const book = await p.book.create({
      data: {
        title: 'Jazz Guitar',
        coverImagePath: 'books/cover.png',
        categories: { create: [{ categoryId: category.id }] },
      },
    })
    await createBook('Classical Guitar')

    const byQuery = await app.inject({ method: 'GET', url: '/library/books?q=jazz' })
    expect(byQuery.statusCode).toBe(200)
    expect(byQuery.json().map((b: { title: string }) => b.title)).toEqual(['Jazz Guitar'])

    const byCategory = await app.inject({
      method: 'GET',
      url: `/library/books?categoryIds=${category.id}`,
    })
    expect(byCategory.json().map((b: { id: string }) => b.id)).toEqual([book.id])
    expect(byCategory.json()[0].coverUrl).toBe('/uploads/books/cover.png')
  })

  it('GET /library/books/:id returns one book or 404', async () => {
    const app = await buildApp()
    const book = await createBook()

    const res = await app.inject({ method: 'GET', url: `/library/books/${book.id}` })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ id: book.id, title: 'Modern Method' })

    const missing = await app.inject({ method: 'GET', url: '/library/books/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('PATCH /library/books/:id updates a book and replaces categories', async () => {
    const app = await buildApp()
    const book = await createBook()
    const category = await createCategory('Updated category')

    const res = await app.inject({
      method: 'PATCH',
      url: `/library/books/${book.id}`,
      payload: {
        title: 'Updated Method',
        author: null,
        categoryIds: [category.id],
        coverImagePath: 'books/new-cover.png',
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      title: 'Updated Method',
      author: null,
      categoryIds: [category.id],
      coverUrl: '/uploads/books/new-cover.png',
    })

    const invalid = await app.inject({
      method: 'PATCH',
      url: `/library/books/${book.id}`,
      payload: { title: ' ' },
    })
    expect(invalid.statusCode).toBe(400)

    const missing = await app.inject({
      method: 'PATCH',
      url: '/library/books/missing',
      payload: { title: 'Nope' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/books/:id deletes an unreferenced book', async () => {
    const app = await buildApp()
    const book = await createBook()

    const res = await app.inject({ method: 'DELETE', url: `/library/books/${book.id}` })
    expect(res.statusCode).toBe(204)

    const missing = await app.inject({ method: 'DELETE', url: '/library/books/missing' })
    expect(missing.statusCode).toBe(404)
  })

  it('DELETE /library/books/:id blocks deletion when referenced by an exercise', async () => {
    const app = await buildApp()
    const book = await createBook()
    const exercise = await createExercise()
    await p.bookReference.create({ data: { bookId: book.id, exerciseId: exercise.id } })

    const res = await app.inject({ method: 'DELETE', url: `/library/books/${book.id}` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ affectedExercises: 1 })

    const stillThere = await app.inject({ method: 'GET', url: `/library/books/${book.id}` })
    expect(stillThere.statusCode).toBe(200)
  })

  it('manages exercise book references and book exercise listings', async () => {
    const app = await buildApp()
    const book = await createBook()
    const exercise = await createExercise()

    const create = await app.inject({
      method: 'POST',
      url: `/exercises/${exercise.id}/book-references`,
      payload: { bookId: book.id, pages: '12-13', notes: 'Read slowly' },
    })
    expect(create.statusCode).toBe(201)
    expect(create.json()).toMatchObject({
      exerciseId: exercise.id,
      bookId: book.id,
      bookTitle: 'Modern Method',
      pages: '12-13',
    })

    const byExercise = await app.inject({
      method: 'GET',
      url: `/exercises/${exercise.id}/book-references`,
    })
    expect(byExercise.statusCode).toBe(200)
    expect(byExercise.json()).toHaveLength(1)

    const byBook = await app.inject({
      method: 'GET',
      url: `/library/books/${book.id}/exercises`,
    })
    expect(byBook.statusCode).toBe(200)
    expect(byBook.json()).toEqual([
      { exerciseId: exercise.id, exerciseName: 'Reading study', pages: '12-13' },
    ])

    const update = await app.inject({
      method: 'PATCH',
      url: `/exercises/${exercise.id}/book-references/${create.json().id}`,
      payload: { pages: '20', notes: null },
    })
    expect(update.statusCode).toBe(200)
    expect(update.json()).toMatchObject({ pages: '20', notes: null })

    const remove = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exercise.id}/book-references/${create.json().id}`,
    })
    expect(remove.statusCode).toBe(204)
  })

  it('returns errors for invalid book reference operations', async () => {
    const app = await buildApp()
    const exercise = await createExercise()

    const missingBook = await app.inject({
      method: 'POST',
      url: `/exercises/${exercise.id}/book-references`,
      payload: { bookId: 'missing' },
    })
    expect(missingBook.statusCode).toBe(404)

    const updateMissing = await app.inject({
      method: 'PATCH',
      url: `/exercises/${exercise.id}/book-references/missing`,
      payload: { pages: '1' },
    })
    expect(updateMissing.statusCode).toBe(404)

    const deleteMissing = await app.inject({
      method: 'DELETE',
      url: `/exercises/${exercise.id}/book-references/missing`,
    })
    expect(deleteMissing.statusCode).toBe(404)
  })
})
