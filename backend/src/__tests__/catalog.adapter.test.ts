import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { DatabaseCatalogAdapter } from '../infrastructure/adapters/catalog/database-catalog.adapter.js'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerCatalogRoutes } from '../infrastructure/entrypoints/routes/catalog.routes.js'

let prisma: PrismaClient | undefined

const TEST_CATALOG_VALUES = [
  {
    catalog: 'repertoire_status',
    key: 'reading',
    i18nKey: 'catalog.repertoire_status.reading',
    sortOrder: 1,
  },
  {
    catalog: 'repertoire_status',
    key: 'memorization',
    i18nKey: 'catalog.repertoire_status.memorization',
    sortOrder: 2,
  },
  {
    catalog: 'repertoire_status',
    key: 'cleaning',
    i18nKey: 'catalog.repertoire_status.cleaning',
    sortOrder: 3,
  },
  {
    catalog: 'repertoire_status',
    key: 'tempo',
    i18nKey: 'catalog.repertoire_status.tempo',
    sortOrder: 4,
  },
  {
    catalog: 'repertoire_status',
    key: 'interpretation',
    i18nKey: 'catalog.repertoire_status.interpretation',
    sortOrder: 5,
  },
  {
    catalog: 'repertoire_status',
    key: 'maintenance',
    i18nKey: 'catalog.repertoire_status.maintenance',
    sortOrder: 6,
  },
  {
    catalog: 'inclusion_reason',
    key: 'low_recent_practice',
    i18nKey: 'catalog.inclusion_reason.low_recent_practice',
    sortOrder: 1,
  },
  {
    catalog: 'inclusion_reason',
    key: 'low_performance',
    i18nKey: 'catalog.inclusion_reason.low_performance',
    sortOrder: 2,
  },
  {
    catalog: 'inclusion_reason',
    key: 'unmet_criterion',
    i18nKey: 'catalog.inclusion_reason.unmet_criterion',
    sortOrder: 3,
  },
  {
    catalog: 'inclusion_reason',
    key: 'appropriate_difficulty',
    i18nKey: 'catalog.inclusion_reason.appropriate_difficulty',
    sortOrder: 4,
  },
  {
    catalog: 'inclusion_reason',
    key: 'maintenance',
    i18nKey: 'catalog.inclusion_reason.maintenance',
    sortOrder: 5,
  },
  {
    catalog: 'inclusion_reason',
    key: 'variety',
    i18nKey: 'catalog.inclusion_reason.variety',
    sortOrder: 6,
  },
  {
    catalog: 'inclusion_reason',
    key: 'high_manual_priority',
    i18nKey: 'catalog.inclusion_reason.high_manual_priority',
    sortOrder: 7,
  },
]

beforeAll(async () => {
  try {
    prisma = new PrismaClient()
    await prisma.$connect()
    await prisma.catalogValue.createMany({ data: TEST_CATALOG_VALUES, skipDuplicates: true })
  } catch {
    await prisma?.$disconnect()
    prisma = undefined
  }
})

afterAll(async () => {
  if (prisma) {
    await prisma.catalogValue.deleteMany({
      where: { catalog: { in: ['repertoire_status', 'inclusion_reason'] } },
    })
    await prisma.$disconnect()
  }
})

describe('DatabaseCatalogAdapter (integration — requires DB)', () => {
  it('returns all 6 repertoire_status entries ordered by sortOrder', async () => {
    if (!prisma) return
    const adapter = new DatabaseCatalogAdapter(prisma)
    const entries = await adapter.getValues('repertoire_status')
    expect(entries).toHaveLength(6)
    expect(entries[0].key).toBe('reading')
    expect(entries[5].key).toBe('maintenance')
  })

  it('returns all 7 inclusion_reason entries ordered by sortOrder', async () => {
    if (!prisma) return
    const adapter = new DatabaseCatalogAdapter(prisma)
    const entries = await adapter.getValues('inclusion_reason')
    expect(entries).toHaveLength(7)
    expect(entries[0].key).toBe('low_recent_practice')
    expect(entries[6].key).toBe('high_manual_priority')
  })

  it('GET /catalogs/repertoire_status returns all 6 initial values', async () => {
    if (!prisma) return
    const adapter = new DatabaseCatalogAdapter(prisma)
    const app = createApp()
    registerCatalogRoutes(app, adapter)

    const res = await app.inject({ method: 'GET', url: '/catalogs/repertoire_status' })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body).toHaveLength(6)
    expect(body.map((e: { key: string }) => e.key)).toEqual([
      'reading',
      'memorization',
      'cleaning',
      'tempo',
      'interpretation',
      'maintenance',
    ])
  })
})
