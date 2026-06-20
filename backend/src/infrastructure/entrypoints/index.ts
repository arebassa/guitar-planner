import { PrismaClient } from '@prisma/client'
import { createApp } from './app.js'
import { registerCatalogRoutes } from './routes/catalog.routes.js'
import { registerCategoryRoutes } from './routes/category.routes.js'
import { registerExerciseRoutes } from './routes/exercise.routes.js'
import { registerVariationRoutes } from './routes/variation.routes.js'
import { DatabaseCatalogAdapter } from '../adapters/catalog/database-catalog.adapter.js'
import { DatabaseCategoryAdapter } from '../adapters/category/database-category.adapter.js'
import { DatabaseExerciseAdapter } from '../adapters/exercise/database-exercise.adapter.js'
import { DatabaseVariationAdapter } from '../adapters/variation/database-variation.adapter.js'
import { CreateCategory } from '../../application/usecases/CreateCategory.js'
import { UpdateCategory } from '../../application/usecases/UpdateCategory.js'
import { ArchiveCategory } from '../../application/usecases/ArchiveCategory.js'
import { GetCategories } from '../../application/usecases/GetCategories.js'
import { CreateExercise } from '../../application/usecases/CreateExercise.js'
import { UpdateExercise } from '../../application/usecases/UpdateExercise.js'
import { ArchiveExercise } from '../../application/usecases/ArchiveExercise.js'
import { GetExercises } from '../../application/usecases/GetExercises.js'
import { GetExercise } from '../../application/usecases/GetExercise.js'
import { DuplicateExercise } from '../../application/usecases/DuplicateExercise.js'
import { CreateVariation } from '../../application/usecases/CreateVariation.js'
import { UpdateVariation } from '../../application/usecases/UpdateVariation.js'
import { ArchiveVariation } from '../../application/usecases/ArchiveVariation.js'
import { GetVariations } from '../../application/usecases/GetVariations.js'
import { GetVariation } from '../../application/usecases/GetVariation.js'

const prisma = new PrismaClient()

const catalog = new DatabaseCatalogAdapter(prisma)
const categoryRepo = new DatabaseCategoryAdapter(prisma)
const exerciseRepo = new DatabaseExerciseAdapter(prisma)
const variationRepo = new DatabaseVariationAdapter(prisma)

const app = createApp()

registerCatalogRoutes(app, catalog)
registerCategoryRoutes(app, {
  create: new CreateCategory(categoryRepo),
  update: new UpdateCategory(categoryRepo),
  archive: new ArchiveCategory(categoryRepo),
  getAll: new GetCategories(categoryRepo),
})
registerExerciseRoutes(app, {
  create: new CreateExercise(exerciseRepo, catalog),
  update: new UpdateExercise(exerciseRepo, catalog),
  archive: new ArchiveExercise(exerciseRepo),
  getAll: new GetExercises(exerciseRepo),
  getOne: new GetExercise(exerciseRepo),
  duplicate: new DuplicateExercise(exerciseRepo),
})
registerVariationRoutes(app, {
  create: new CreateVariation(variationRepo, exerciseRepo),
  update: new UpdateVariation(variationRepo),
  archive: new ArchiveVariation(variationRepo),
  getAll: new GetVariations(variationRepo, exerciseRepo),
  getOne: new GetVariation(variationRepo, exerciseRepo),
})

await app.listen({ port: 3000, host: '0.0.0.0' })
