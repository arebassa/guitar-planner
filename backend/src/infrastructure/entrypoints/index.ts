import { PrismaClient } from '@prisma/client'
import { createApp } from './app.js'
import { registerCatalogRoutes } from './routes/catalog.routes.js'
import { registerCategoryRoutes } from './routes/category.routes.js'
import { DatabaseCatalogAdapter } from '../adapters/catalog/database-catalog.adapter.js'
import { DatabaseCategoryAdapter } from '../adapters/category/database-category.adapter.js'
import { CreateCategory } from '../../application/usecases/CreateCategory.js'
import { UpdateCategory } from '../../application/usecases/UpdateCategory.js'
import { ArchiveCategory } from '../../application/usecases/ArchiveCategory.js'
import { GetCategories } from '../../application/usecases/GetCategories.js'

const prisma = new PrismaClient()

const catalog = new DatabaseCatalogAdapter(prisma)
const categoryRepo = new DatabaseCategoryAdapter(prisma)

const app = createApp()

registerCatalogRoutes(app, catalog)
registerCategoryRoutes(app, {
  create: new CreateCategory(categoryRepo),
  update: new UpdateCategory(categoryRepo),
  archive: new ArchiveCategory(categoryRepo),
  getAll: new GetCategories(categoryRepo),
})

await app.listen({ port: 3000, host: '0.0.0.0' })
