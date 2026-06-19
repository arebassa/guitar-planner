import { PrismaClient } from '@prisma/client'
import { createApp } from './app.js'
import { registerCatalogRoutes } from './routes/catalog.routes.js'
import { DatabaseCatalogAdapter } from '../adapters/catalog/database-catalog.adapter.js'

const prisma = new PrismaClient()
const catalog = new DatabaseCatalogAdapter(prisma)

const app = createApp()
registerCatalogRoutes(app, catalog)

await app.listen({ port: 3000, host: '0.0.0.0' })
