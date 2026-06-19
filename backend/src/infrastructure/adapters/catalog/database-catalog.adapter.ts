import type { PrismaClient } from '@prisma/client'
import type { CatalogPort, CatalogName, CatalogEntry } from '../../../domain/ports/catalog.port.js'

export class DatabaseCatalogAdapter implements CatalogPort {
  constructor(private readonly prisma: PrismaClient) {}

  async getValues(catalog: CatalogName): Promise<ReadonlyArray<CatalogEntry>> {
    return this.prisma.catalogValue.findMany({
      where: { catalog },
      orderBy: { sortOrder: 'asc' },
      select: { key: true, i18nKey: true, sortOrder: true },
    })
  }
}
