import type { FastifyInstance } from 'fastify'
import type { CreateBook } from '../../../application/usecases/CreateBook.js'
import type { GetBooks } from '../../../application/usecases/GetBooks.js'
import type { GetBook } from '../../../application/usecases/GetBook.js'
import type { UpdateBook } from '../../../application/usecases/UpdateBook.js'
import type { DeleteBook } from '../../../application/usecases/DeleteBook.js'
import type { UploadBookCover } from '../../../application/usecases/UploadBookCover.js'
import type { FileStoragePort } from '../../../domain/ports/file-storage.port.js'
import type { CreateBookData, UpdateBookData } from '../../../domain/ports/book.repository.port.js'

export interface BookUseCases {
  create: CreateBook
  getAll: GetBooks
  getOne: GetBook
  update: UpdateBook
  delete: DeleteBook
  uploadCover: UploadBookCover
  storage: FileStoragePort
}

export function registerBookRoutes(app: FastifyInstance, uc: BookUseCases): void {
  app.get<{ Querystring: { q?: string; categoryIds?: string } }>(
    '/library/books',
    async (request, reply) => {
      const categoryIds = request.query.categoryIds
        ? request.query.categoryIds.split(',').filter(Boolean)
        : undefined
      const books = await uc.getAll.execute(request.query.q, categoryIds)
      return reply.send(
        books.map((b) => ({
          ...b,
          coverUrl: b.coverImagePath ? uc.storage.buildPublicUrl(b.coverImagePath) : null,
        })),
      )
    },
  )

  app.get<{ Params: { id: string } }>('/library/books/:id', async (request, reply) => {
    try {
      const book = await uc.getOne.execute(request.params.id)
      return reply.send({
        ...book,
        coverUrl: book.coverImagePath ? uc.storage.buildPublicUrl(book.coverImagePath) : null,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status((err as { status?: number }).status ?? 404).send({ error: msg })
    }
  })

  app.post<{ Body: CreateBookData }>('/library/books', async (request, reply) => {
    try {
      const book = await uc.create.execute(request.body)
      return reply.status(201).send({
        ...book,
        coverUrl: null,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
    }
  })

  app.patch<{ Params: { id: string }; Body: UpdateBookData }>(
    '/library/books/:id',
    async (request, reply) => {
      try {
        const book = await uc.update.execute(request.params.id, request.body)
        return reply.send({
          ...book,
          coverUrl: book.coverImagePath ? uc.storage.buildPublicUrl(book.coverImagePath) : null,
        })
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
      }
    },
  )

  app.delete<{ Params: { id: string } }>('/library/books/:id', async (request, reply) => {
    try {
      await uc.delete.execute(request.params.id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      const affectedExercises = (err as { affectedExercises?: number }).affectedExercises
      return reply
        .status(status)
        .send(affectedExercises !== undefined ? { error: msg, affectedExercises } : { error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/library/books/:id/cover', async (request, reply) => {
    try {
      const data = await request.file()
      if (!data) return reply.status(400).send({ error: 'No file provided' })
      const buffer = await data.toBuffer()
      const book = await uc.uploadCover.execute({
        bookId: request.params.id,
        filename: data.filename,
        mimeType: data.mimetype,
        buffer,
      })
      return reply.send({
        ...book,
        coverUrl: book.coverImagePath ? uc.storage.buildPublicUrl(book.coverImagePath) : null,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
    }
  })
}
