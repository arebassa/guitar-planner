import { vi, type Mock } from 'vitest'
import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { SettingsPageComponent } from './settings-page.component'
import { UserSettingsService } from '../../application/user-settings.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { DEFAULT_KEYBINDINGS } from '../../domain/user-settings'
import type { UserSettings } from '../../domain/user-settings'
import type { MetronomePreset } from '../../domain/metronome-preset'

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
  defaultMetronomePresetId: null,
  metronomeVolume: 70,
  metronomeMuted: false,
  instructionsGatePreference: 'respect_exercise',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

const PRESETS: MetronomePreset[] = [
  {
    id: 'preset-1',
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
  },
]

describe('SettingsPageComponent', () => {
  let mockUserSettingsSvc: {
    get: Mock<() => Promise<UserSettings>>
    updateSettingsPage: Mock<() => Promise<UserSettings>>
  }
  let mockMetronomePresetSvc: { getAll: Mock<() => Promise<MetronomePreset[]>> }
  let mockRouter: { navigate: Mock }
  let mockMessageService: { add: Mock }

  function setup(): SettingsPageComponent {
    TestBed.configureTestingModule({
      providers: [
        { provide: UserSettingsService, useValue: mockUserSettingsSvc },
        { provide: MetronomePresetService, useValue: mockMetronomePresetSvc },
        { provide: Router, useValue: mockRouter },
        { provide: MessageService, useValue: mockMessageService },
        { provide: TranslateService, useValue: { instant: vi.fn((k: string) => k) } },
        { provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new SettingsPageComponent())
  }

  beforeEach(() => {
    mockUserSettingsSvc = {
      get: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
      updateSettingsPage: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
    }
    mockMetronomePresetSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue(PRESETS),
    }
    mockRouter = { navigate: vi.fn() }
    mockMessageService = { add: vi.fn() }
  })

  describe('ngOnInit', () => {
    it('seeds keybindings draft/original from the response', async () => {
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
      expect(comp.draft()).toEqual(DEFAULT_KEYBINDINGS)
    })

    it('seeds instructionsGateDraft/Original from the response', async () => {
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.instructionsGateDraft()).toBe('respect_exercise')
      expect(comp.instructionsGateOriginal()).toBe('respect_exercise')
      expect(comp.dirty()).toBe(false)
    })

    it('defaults instructionsGateDraft to respect_exercise when settings predate the field', async () => {
      mockUserSettingsSvc.get.mockResolvedValue({
        ...SETTINGS,
        instructionsGatePreference: undefined as unknown as 'respect_exercise',
      })
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.instructionsGateDraft()).toBe('respect_exercise')
    })
  })

  describe('dirty — single shared state for both sections', () => {
    it('is false immediately after load', async () => {
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.dirty()).toBe(false)
    })

    it('is true when only the Instructions Gate draft changes', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.instructionsGateDraft.set('always')
      expect(comp.dirty()).toBe(true)
    })

    it('is true when only a keybinding changes', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.draft.update((d) => ({ ...d, skip: 'x' }))
      expect(comp.dirty()).toBe(true)
    })
  })

  // Regression guard: p-selectbutton defaults allowEmpty to true, meaning
  // clicking the already-active option deselects it to null — confirmed
  // live via a real browser, where that null then reached the backend and
  // failed (the column is non-nullable). [allowEmpty]="false" in the
  // template prevents the deselect at the UI layer; this test guards the
  // signal-level contract the template binding depends on: nothing in this
  // component should ever coerce instructionsGateDraft to null itself.
  describe('instructionsGateDraft never becomes null', () => {
    it('stays a valid InstructionsGatePreference after ngOnInit even if the backend omits the field', async () => {
      mockUserSettingsSvc.get.mockResolvedValue({
        ...SETTINGS,
        instructionsGatePreference: null as unknown as 'respect_exercise',
      })
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.instructionsGateDraft()).not.toBeNull()
      expect(comp.instructionsGateDraft()).toBe('respect_exercise')
    })
  })

  describe('save — one combined action for the whole page', () => {
    it('calls updateSettingsPage with both the keybindings draft and the Instructions Gate draft', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.instructionsGateDraft.set('never')
      comp.draft.update((d) => ({ ...d, skip: 'x' }))

      await comp.save()

      expect(mockUserSettingsSvc.updateSettingsPage).toHaveBeenCalledWith({
        keybindings: { ...DEFAULT_KEYBINDINGS, skip: 'x' },
        instructionsGatePreference: 'never',
        defaultMetronomePresetId: null,
        metronomeVolume: 70,
        metronomeMuted: false,
      })
    })

    it('resets dirty for both sections and shows a single success toast', async () => {
      mockUserSettingsSvc.updateSettingsPage.mockResolvedValue({
        ...SETTINGS,
        keybindings: { ...DEFAULT_KEYBINDINGS, skip: 'x' },
        instructionsGatePreference: 'always',
      })
      const comp = setup()
      await comp.ngOnInit()
      comp.instructionsGateDraft.set('always')
      comp.draft.update((d) => ({ ...d, skip: 'x' }))

      await comp.save()

      expect(comp.instructionsGateOriginal()).toBe('always')
      expect(comp.original()).toEqual({ ...DEFAULT_KEYBINDINGS, skip: 'x' })
      expect(comp.dirty()).toBe(false)
      expect(comp.saving()).toBe(false)
      expect(mockMessageService.add).toHaveBeenCalledTimes(1)
      expect(mockMessageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      )
    })

    it('shows a single error toast and keeps both drafts unsaved on failure', async () => {
      mockUserSettingsSvc.updateSettingsPage.mockRejectedValue(new Error('fail'))
      const comp = setup()
      await comp.ngOnInit()
      comp.instructionsGateDraft.set('always')
      comp.draft.update((d) => ({ ...d, skip: 'x' }))

      await comp.save()

      expect(comp.instructionsGateOriginal()).toBe('respect_exercise')
      expect(comp.original()).toEqual(DEFAULT_KEYBINDINGS)
      expect(comp.saving()).toBe(false)
      expect(mockMessageService.add).toHaveBeenCalledTimes(1)
      expect(mockMessageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error' }),
      )
    })
  })

  describe('Metrónomo section (issue #530)', () => {
    it('loads presets and seeds the metronome draft/original from the response', async () => {
      const comp = setup()
      await comp.ngOnInit()

      expect(mockMetronomePresetSvc.getAll).toHaveBeenCalled()
      expect(comp.presets()).toEqual(PRESETS)
      expect(comp.presetOptions()).toEqual([{ label: 'Click básico', value: 'preset-1' }])
      expect(comp.metronomeDraft()).toEqual({
        defaultMetronomePresetId: null,
        metronomeVolume: 70,
        metronomeMuted: false,
      })
      expect(comp.dirty()).toBe(false)
    })

    it('defaults metronome fields when settings predate them', async () => {
      mockUserSettingsSvc.get.mockResolvedValue({
        ...SETTINGS,
        defaultMetronomePresetId: undefined as unknown as null,
        metronomeVolume: undefined as unknown as number,
        metronomeMuted: undefined as unknown as boolean,
      })
      const comp = setup()
      await comp.ngOnInit()
      expect(comp.metronomeDraft()).toEqual({
        defaultMetronomePresetId: null,
        metronomeVolume: 70,
        metronomeMuted: false,
      })
    })

    it('marks the page dirty when only the metronome draft changes', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.onMetronomeDraftChange({ defaultMetronomePresetId: 'preset-1' })
      expect(comp.dirty()).toBe(true)
    })

    it('onMetronomeMutedToggleRowClick flips muted unless the click landed on the switch itself', async () => {
      const comp = setup()
      await comp.ngOnInit()

      comp.onMetronomeMutedToggleRowClick({
        target: document.createElement('span'),
      } as unknown as MouseEvent)
      expect(comp.metronomeDraft().metronomeMuted).toBe(true)

      const toggleEl = document.createElement('p-toggleswitch')
      comp.onMetronomeMutedToggleRowClick({ target: toggleEl } as unknown as MouseEvent)
      expect(comp.metronomeDraft().metronomeMuted).toBe(true) // unchanged — the switch handles its own toggle
    })

    it('goToMetronomePresets navigates to /library/metronome-presets', async () => {
      const comp = setup()
      await comp.ngOnInit()
      comp.goToMetronomePresets()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/metronome-presets'])
    })

    it('save() sends the metronome draft together with keybindings/Instructions Gate, and resets its own dirty state', async () => {
      mockUserSettingsSvc.updateSettingsPage.mockResolvedValue({
        ...SETTINGS,
        defaultMetronomePresetId: 'preset-1',
        metronomeVolume: 40,
        metronomeMuted: true,
      })
      const comp = setup()
      await comp.ngOnInit()
      comp.onMetronomeDraftChange({
        defaultMetronomePresetId: 'preset-1',
        metronomeVolume: 40,
        metronomeMuted: true,
      })

      await comp.save()

      expect(mockUserSettingsSvc.updateSettingsPage).toHaveBeenCalledWith({
        keybindings: DEFAULT_KEYBINDINGS,
        instructionsGatePreference: 'respect_exercise',
        defaultMetronomePresetId: 'preset-1',
        metronomeVolume: 40,
        metronomeMuted: true,
      })
      expect(comp.metronomeOriginal()).toEqual({
        defaultMetronomePresetId: 'preset-1',
        metronomeVolume: 40,
        metronomeMuted: true,
      })
      expect(comp.dirty()).toBe(false)
    })
  })
})
