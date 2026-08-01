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

  describe('Metronome settings (issue #453, ADR-0064)', () => {
    it('GET /settings creates default settings with metronomeVolume 70 and metronomeMuted false', async () => {
      const app = await buildApp()
      const res = await app.inject({ method: 'GET', url: '/settings' })
      expect(res.statusCode).toBe(200)
      expect(res.json().metronomeVolume).toBe(70)
      expect(res.json().metronomeMuted).toBe(false)
    })

    it('GET /settings seeds defaultMetronomePresetId from the "Click básico" preset when one exists', async () => {
      const preset = await p.metronomePreset.create({
        data: {
          name: 'Click básico',
          mode: 'basic',
          timeSignature: '4/4',
          beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
        },
      })
      try {
        await p.userSettings.deleteMany()
        const app = await buildApp()
        const res = await app.inject({ method: 'GET', url: '/settings' })
        expect(res.statusCode).toBe(200)
        expect(res.json().defaultMetronomePresetId).toBe(preset.id)
      } finally {
        await p.userSettings.deleteMany()
        await p.metronomePreset.delete({ where: { id: preset.id } })
      }
    })

    it('PATCH /settings sets defaultMetronomePresetId, metronomeVolume and metronomeMuted together', async () => {
      const preset = await p.metronomePreset.create({
        data: {
          name: 'E2E metronome settings preset',
          mode: 'basic',
          timeSignature: '4/4',
          beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
        },
      })
      try {
        const app = await buildApp()
        const res = await app.inject({
          method: 'PATCH',
          url: '/settings',
          payload: {
            defaultMetronomePresetId: preset.id,
            metronomeVolume: 35,
            metronomeMuted: true,
          },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().defaultMetronomePresetId).toBe(preset.id)
        expect(res.json().metronomeVolume).toBe(35)
        expect(res.json().metronomeMuted).toBe(true)
      } finally {
        await p.userSettings.updateMany({ data: { defaultMetronomePresetId: null } })
        await p.metronomePreset.delete({ where: { id: preset.id } })
      }
    })

    it('PATCH /settings can set defaultMetronomePresetId back to null', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { defaultMetronomePresetId: null, metronomeVolume: 50, metronomeMuted: false },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().defaultMetronomePresetId).toBeNull()
    })

    it('PATCH /settings updating keybindings does not affect the metronome fields', async () => {
      const app = await buildApp()
      await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { metronomeVolume: 42, metronomeMuted: true },
      })

      const res = await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { keybindings: { skip: 'y' } },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().metronomeVolume).toBe(42)
      expect(res.json().metronomeMuted).toBe(true)
    })
  })

  describe('Instructions Gate preference (issue #499, ADR-0068)', () => {
    it('GET /settings creates default settings with instructionsGatePreference respect_exercise', async () => {
      const app = await buildApp()
      const res = await app.inject({ method: 'GET', url: '/settings' })
      expect(res.statusCode).toBe(200)
      expect(res.json().instructionsGatePreference).toBe('respect_exercise')
    })

    it('PATCH /settings sets instructionsGatePreference to always', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { instructionsGatePreference: 'always' },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().instructionsGatePreference).toBe('always')
    })

    it('PATCH /settings sets instructionsGatePreference to never', async () => {
      const app = await buildApp()
      const res = await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { instructionsGatePreference: 'never' },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().instructionsGatePreference).toBe('never')
    })

    it('PATCH /settings updating keybindings does not affect instructionsGatePreference', async () => {
      const app = await buildApp()
      await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { instructionsGatePreference: 'always' },
      })

      const res = await app.inject({
        method: 'PATCH',
        url: '/settings',
        payload: { keybindings: { skip: 'z' } },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().instructionsGatePreference).toBe('always')
    })
  })
})
