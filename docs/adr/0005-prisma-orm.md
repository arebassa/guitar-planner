# Prisma as ORM for the Node/TypeScript backend

We use Prisma as the database access layer. The schema is declared in `schema.prisma`, migrations are versioned and explicit, and the generated client provides fully typed queries without maintaining separate TypeScript interfaces for entities. TypeORM and raw SQL were considered; Prisma was chosen for its TypeScript-first design and integrated migration workflow, which suits a ~15-entity domain model with complex relations.
