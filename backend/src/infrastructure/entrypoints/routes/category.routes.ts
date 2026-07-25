import type { FastifyInstance } from 'fastify'
import type { CreateCategory } from '../../../application/usecases/CreateCategory.js'
import type { UpdateCategory } from '../../../application/usecases/UpdateCategory.js'
import type { ArchiveCategory } from '../../../application/usecases/ArchiveCategory.js'
import type { DeleteCategory } from '../../../application/usecases/DeleteCategory.js'
import type { GetCategories } from '../../../application/usecases/GetCategories.js'

export interface CategoryUseCases {
  create: CreateCategory
  update: UpdateCategory
  archive: ArchiveCategory
  delete: DeleteCategory
  getAll: GetCategories
}

export function registerCategoryRoutes(app: FastifyInstance, useCases: CategoryUseCases): void {
  app.post('/categories', async (request, reply) => {
    const body = request.body as { name: string; type: string; parentId: string | null }
    try {
      const category = await useCases.create.execute({
        name: body.name,
        type: body.type as never,
        parentId: body.parentId ?? null,
      })
      return reply.status(201).send(category)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(400).send({ error: msg })
    }
  })

  app.get<{ Querystring: { includeArchived?: string } }>('/categories', async (request) => {
    const include = request.query.includeArchived === 'true'
    return useCases.getAll.execute(include)
  })

  app.patch<{ Params: { id: string } }>('/categories/:id', async (request, reply) => {
    const { id } = request.params
    const body = request.body as { name?: string; type?: string; parentId?: string | null }
    try {
      const category = await useCases.update.execute(id, {
        name: body.name,
        type: body.type as never,
        parentId: body.parentId,
      })
      return category
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 400
      return reply.status(status).send({ error: msg })
    }
  })

  app.post<{ Params: { id: string } }>('/categories/:id/archive', async (request, reply) => {
    const { id } = request.params
    try {
      return await useCases.archive.execute(id)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(404).send({ error: msg })
    }
  })

  app.delete<{ Params: { id: string } }>('/categories/:id', async (request, reply) => {
    const { id } = request.params
    try {
      await useCases.delete.execute(id)
      return reply.status(204).send()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      const status = (err as { status?: number }).status ?? 404
      const codes = (err as { codes?: string[] }).codes
      return reply.status(status).send(codes ? { error: msg, codes } : { error: msg })
    }
  })
}
