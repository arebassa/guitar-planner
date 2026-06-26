import type { FastifyInstance } from 'fastify'
import type { CreateBookReference } from '../../../application/usecases/CreateBookReference.js'
import type { GetBookReferences } from '../../../application/usecases/GetBookReferences.js'
import type { GetBookExercises } from '../../../application/usecases/GetBookExercises.js'
import type { UpdateBookReference } from '../../../application/usecases/UpdateBookReference.js'
import type { DeleteBookReference } from '../../../application/usecases/DeleteBookReference.js'

export interface BookReferenceUseCases {
  create: CreateBookReference
  getByExercise: GetBookReferences
  getByBook: GetBookExercises
  update: UpdateBookReference
  delete: DeleteBookReference
}

export function registerBookReferenceRoutes(app: FastifyInstance, uc: BookReferenceUseCases): void {
  app.get<{ Params: { exerciseId: string } }>(
    '/exercises/:exerciseId/book-references',
    async (request, reply) => {
      const refs = await uc.getByExercise.execute(request.params.exerciseId)
      return reply.send(refs)
    },
  )

  app.post<{
    Params: { exerciseId: string }
    Body: { bookId: string; pages?: string | null; notes?: string | null }
  }>('/exercises/:exerciseId/book-references', async (request, reply) => {
    try {
      const ref = await uc.create.execute({
        exerciseId: request.params.exerciseId,
        bookId: request.body.bookId,
        pages: request.body.pages ?? null,
        notes: request.body.notes ?? null,
      })
      return reply.status(201).send(ref)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
    }
  })

  app.patch<{
    Params: { exerciseId: string; refId: string }
    Body: { pages?: string | null; notes?: string | null }
  }>('/exercises/:exerciseId/book-references/:refId', async (request, reply) => {
    try {
      const ref = await uc.update.execute(request.params.refId, {
        pages: request.body.pages,
        notes: request.body.notes,
      })
      return reply.send(ref)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status((err as { status?: number }).status ?? 400).send({ error: msg })
    }
  })

  app.delete<{ Params: { exerciseId: string; refId: string } }>(
    '/exercises/:exerciseId/book-references/:refId',
    async (request, reply) => {
      try {
        await uc.delete.execute(request.params.refId)
        return reply.status(204).send()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        return reply.status((err as { status?: number }).status ?? 404).send({ error: msg })
      }
    },
  )

  app.get<{ Params: { bookId: string } }>(
    '/library/books/:bookId/exercises',
    async (request, reply) => {
      const rows = await uc.getByBook.execute(request.params.bookId)
      return reply.send(rows)
    },
  )
}
