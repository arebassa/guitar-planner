import { describe, it, expect } from 'vitest'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerCatalogRoutes } from '../infrastructure/entrypoints/routes/catalog.routes.js'
import type { CatalogPort, CatalogEntry } from '../domain/ports/catalog.port.js'

const repertoireStatusEntries: CatalogEntry[] = [
  { key: 'reading',        i18nKey: 'catalog.repertoire_status.reading',        sortOrder: 1 },
  { key: 'memorization',   i18nKey: 'catalog.repertoire_status.memorization',   sortOrder: 2 },
  { key: 'cleaning',       i18nKey: 'catalog.repertoire_status.cleaning',       sortOrder: 3 },
  { key: 'tempo',          i18nKey: 'catalog.repertoire_status.tempo',          sortOrder: 4 },
  { key: 'interpretation', i18nKey: 'catalog.repertoire_status.interpretation', sortOrder: 5 },
  { key: 'maintenance',    i18nKey: 'catalog.repertoire_status.maintenance',    sortOrder: 6 },
]

function makeMockCatalog(entries: CatalogEntry[]): CatalogPort {
  return { getValues: async () => entries }
}

describe('GET /catalogs/:name', () => {
  it('returns 200 with all entries for a valid catalog name', async () => {
    const app = createApp()
    registerCatalogRoutes(app, makeMockCatalog(repertoireStatusEntries))

    const res = await app.inject({ method: 'GET', url: '/catalogs/repertoire_status' })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toHaveLength(6)
    expect(res.json()[0]).toEqual(repertoireStatusEntries[0])
  })

  it('returns 404 for an unknown catalog name', async () => {
    const app = createApp()
    registerCatalogRoutes(app, makeMockCatalog([]))

    const res = await app.inject({ method: 'GET', url: '/catalogs/unknown_catalog' })

    expect(res.statusCode).toBe(404)
  })
})
