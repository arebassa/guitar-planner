import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from '../infrastructure/entrypoints/app.js'
import { registerSettingsRoutes } from '../infrastructure/entrypoints/routes/settings.routes.js'
import { DatabaseSettingsAdapter } from '../infrastructure/adapters/settings/database-settings.adapter.js'
import { GetSettings } from '../application/usecases/GetSettings.js'
import { UpdateSettings } from '../application/usecases/UpdateSettings.js'

let prisma: PrismaClient | null = null
try {
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  await prisma.$connect()
} catch {
  prisma = null
}

describe('Settings routes (integration)', () => {
  if (!prisma) {
    it.skip('skipped — no database', () => {})
    return
  }

  const p = prisma

  beforeAll(async () => {
    await p.userSettings.deleteMany()
  })

  afterAll(async () => {
    await p.userSettings.deleteMany()
    await p.$disconnect()
  })

  async function buildApp() {
    const repo = new DatabaseSettingsAdapter(p)
    const app = await createApp()
    registerSettingsRoutes(app, {
      get: new GetSettings(repo),
      update: new UpdateSettings(repo),
    })
    return app
  }

  it('GET /settings creates default settings with guitarProDisplay null', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/settings' })
    expect(res.statusCode).toBe(200)
    expect(res.json().guitarProDisplay).toBeNull()
  })

  it('PATCH /settings sets guitarProDisplay from scratch, merged with defaults', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: { guitarProDisplay: { zoom: 125 } },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().guitarProDisplay).toEqual({
      size: 'comfortable',
      zoom: 125,
      showChordDiagrams: true,
      heatmapColorScheme: 'singleAccent',
      heatmapLabelMode: 'none',
      heatmapRootSource: 'auto',
      heatmapManualRoot: 'C',
    })
  })

  it('PATCH /settings merges partial guitarProDisplay updates without dropping other fields', async () => {
    const app = await buildApp()
    await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: { guitarProDisplay: { size: 'compact', heatmapColorScheme: 'cyanRed' } },
    })

    const res = await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: { guitarProDisplay: { zoom: 150 } },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().guitarProDisplay).toEqual({
      size: 'compact',
      zoom: 150,
      showChordDiagrams: true,
      heatmapColorScheme: 'cyanRed',
      heatmapLabelMode: 'none',
      heatmapRootSource: 'auto',
      heatmapManualRoot: 'C',
    })
  })

  it('PATCH /settings merges heatmapLabelMode/heatmapRootSource/heatmapManualRoot independently', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: {
        guitarProDisplay: {
          heatmapLabelMode: 'interval',
          heatmapRootSource: 'manual',
          heatmapManualRoot: 'F#',
        },
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().guitarProDisplay).toEqual({
      size: 'compact',
      zoom: 150,
      showChordDiagrams: true,
      heatmapColorScheme: 'cyanRed',
      heatmapLabelMode: 'interval',
      heatmapRootSource: 'manual',
      heatmapManualRoot: 'F#',
    })
  })

  it('PATCH /settings updating keybindings does not affect guitarProDisplay', async () => {
    const app = await buildApp()
    await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: { guitarProDisplay: { showChordDiagrams: false } },
    })

    const res = await app.inject({
      method: 'PATCH',
      url: '/settings',
      payload: { keybindings: { skip: 'x' } },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().guitarProDisplay.showChordDiagrams).toBe(false)
    expect(res.json().keybindings.skip).toBe('x')
  })
})
