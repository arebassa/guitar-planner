import type { FastifyInstance } from 'fastify'
import { isCatalogName, type CatalogPort } from '../../../domain/ports/catalog.port.js'

export function registerCatalogRoutes(app: FastifyInstance, catalog: CatalogPort): void {
  app.get<{ Params: { name: string } }>('/catalogs/:name', async (request, reply) => {
    const { name } = request.params
    if (!isCatalogName(name)) {
      return reply.status(404).send({ error: `Unknown catalog: ${name}` })
    }
    return catalog.getValues(name)
  })
}
