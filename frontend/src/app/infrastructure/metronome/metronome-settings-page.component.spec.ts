import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { MetronomeSettingsPageComponent } from './metronome-settings-page.component'
import { UserSettingsService } from '../../application/user-settings.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { UserSettings } from '../../domain/user-settings'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PRESET_A: MetronomePreset = {
  id: 'mp-a',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [],
  rampEnabled: false,
  rampMode: null,
  rampOffsetBpm: null,
  startBpm: null,
  maxBpm: null,
  rampTrigger: null,
  rampInterval: null,
  rampIncrementBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

const PRESET_B: MetronomePreset = { ...PRESET_A, id: 'mp-b', name: 'Preset B' }

const SETTINGS: UserSettings = {
  id: 'settings-1',
  level: 'beginner',
  weeklyGoalCount: 3,
  defaultBpmProgressionStep: 5,
  weakPointExecutionCount: 5,
  masteryThreshold: 0.85,
  importBackupRetention: 5,
  defaultOptimalTemplateId: null,
  keybindings: null,
  guitarProDisplay: null,
  defaultMetronomePresetId: 'mp-a',
  metronomeVolume: 70,
  metronomeMuted: false,
  instructionsGatePreference: 'respect_exercise',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('MetronomeSettingsPageComponent', () => {
  let mockUserSettingsSvc: {
    get: Mock<() => Promise<UserSettings>>
    updateMetronomeSettings: Mock<() => Promise<UserSettings>>
  }
  let mockMetronomePresetSvc: { getAll: Mock<() => Promise<MetronomePreset[]>> }
  let mockMessageService: { add: Mock }

  function setup(): MetronomeSettingsPageComponent {
    TestBed.configureTestingModule({
      providers: [
        { provide: UserSettingsService, useValue: mockUserSettingsSvc },
        { provide: MetronomePresetService, useValue: mockMetronomePresetSvc },
        { provide: MessageService, useValue: mockMessageService },
        { provide: TranslateService, useValue: { instant: vi.fn((k: string) => k) } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new MetronomeSettingsPageComponent())
  }

  beforeEach(() => {
    mockUserSettingsSvc = {
      get: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
      updateMetronomeSettings: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
    }
    mockMetronomePresetSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue([PRESET_A, PRESET_B]),
    }
    mockMessageService = { add: vi.fn() }
  })

  it('loads settings and presets, seeding draft/original from the response', async () => {
    const comp = setup()
    await comp.ngOnInit()

    expect(comp.loading()).toBe(false)
    expect(comp.presets()).toEqual([PRESET_A, PRESET_B])
    expect(comp.draft()).toEqual({
      defaultMetronomePresetId: 'mp-a',
      metronomeVolume: 70,
      metronomeMuted: false,
    })
    expect(comp.original()).toEqual(comp.draft())
    expect(comp.dirty()).toBe(false)
  })

  it('falls back to defaults when settings predate the metronome fields', async () => {
    mockUserSettingsSvc.get.mockResolvedValue({
      ...SETTINGS,
      defaultMetronomePresetId: null,
      metronomeVolume: undefined as unknown as number,
      metronomeMuted: undefined as unknown as boolean,
    })
    const comp = setup()
    await comp.ngOnInit()

    expect(comp.draft()).toEqual({
      defaultMetronomePresetId: null,
      metronomeVolume: 70,
      metronomeMuted: false,
    })
  })

  it('presetOptions() maps presets to {label, value} pairs', async () => {
    const comp = setup()
    await comp.ngOnInit()

    expect(comp.presetOptions()).toEqual([
      { label: 'Click básico', value: 'mp-a' },
      { label: 'Preset B', value: 'mp-b' },
    ])
  })

  describe('dirty tracking', () => {
    it('becomes dirty when the draft changes, and clean again once reverted', async () => {
      const comp = setup()
      await comp.ngOnInit()

      comp.onDraftChange({ metronomeVolume: 50 })
      expect(comp.dirty()).toBe(true)

      comp.onDraftChange({ metronomeVolume: 70 })
      expect(comp.dirty()).toBe(false)
    })

    it('onMutedChange marks the draft dirty', async () => {
      const comp = setup()
      await comp.ngOnInit()

      comp.onMutedChange(true)
      expect(comp.draft().metronomeMuted).toBe(true)
      expect(comp.dirty()).toBe(true)
    })
  })

  describe('onMutedToggleRowClick', () => {
    it('toggles muted when the click is outside the switch itself', async () => {
      const comp = setup()
      await comp.ngOnInit()

      const event = { target: document.createElement('span') } as unknown as MouseEvent
      comp.onMutedToggleRowClick(event)

      expect(comp.draft().metronomeMuted).toBe(true)
    })

    it('does nothing when the click landed on the switch itself (avoids double-toggle)', async () => {
      const comp = setup()
      await comp.ngOnInit()

      const switchEl = document.createElement('p-toggleswitch')
      const inner = document.createElement('span')
      switchEl.appendChild(inner)
      const event = { target: inner } as unknown as MouseEvent

      comp.onMutedToggleRowClick(event)

      expect(comp.draft().metronomeMuted).toBe(false)
    })
  })

  describe('save', () => {
    it('calls updateMetronomeSettings with the current draft and resyncs original', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.onDraftChange({ metronomeVolume: 40, metronomeMuted: true })
      mockUserSettingsSvc.updateMetronomeSettings.mockResolvedValue({
        ...SETTINGS,
        metronomeVolume: 40,
        metronomeMuted: true,
      })

      await comp.save()

      expect(mockUserSettingsSvc.updateMetronomeSettings).toHaveBeenCalledWith({
        defaultMetronomePresetId: 'mp-a',
        metronomeVolume: 40,
        metronomeMuted: true,
      })
      expect(comp.original()).toEqual(comp.draft())
      expect(comp.dirty()).toBe(false)
      expect(mockMessageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      )
    })

    it('shows an error toast and keeps saving() false afterward when the request fails', async () => {
      const comp = setup()
      await comp.ngOnInit()
      mockUserSettingsSvc.updateMetronomeSettings.mockRejectedValue(new Error('network'))

      await comp.save()

      expect(mockMessageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error' }),
      )
      expect(comp.saving()).toBe(false)
    })
  })
})
