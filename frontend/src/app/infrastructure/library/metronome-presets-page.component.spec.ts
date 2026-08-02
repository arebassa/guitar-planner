import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { MetronomePresetsPageComponent } from './metronome-presets-page.component'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PRESET: MetronomePreset = {
  id: 'mp-1',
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

describe('MetronomePresetsPageComponent', () => {
  let comp: MetronomePresetsPageComponent
  let mockSvc: {
    getAll: Mock<() => Promise<MetronomePreset[]>>
    delete: Mock<() => Promise<void>>
    create: Mock<() => Promise<MetronomePreset>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: Mock }
  let mockMsgSvc: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string, p?: { name?: string }) => string> }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue([PRESET]),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      create: vi
        .fn<() => Promise<MetronomePreset>>()
        .mockResolvedValue({ ...PRESET, id: 'mp-2', name: 'Copia de Click básico' }),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: vi.fn() }
    mockMsgSvc = { add: vi.fn() }
    mockTranslate = {
      instant: vi.fn<(k: string, p?: { name?: string }) => string>((k, p) => p?.name ?? k),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: MetronomePresetService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new MetronomePresetsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads all presets from service', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.allPresets().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('shows error toast when getAll fails', async () => {
      mockSvc.getAll.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onTimeSignatureToggle / onModeToggle', () => {
    it('toggles time signature membership', () => {
      comp.onTimeSignatureToggle('3/4')
      expect(comp.selectedTimeSignatures().has('3/4')).toBe(true)
      comp.onTimeSignatureToggle('3/4')
      expect(comp.selectedTimeSignatures().has('3/4')).toBe(false)
    })

    it('toggles mode membership', () => {
      comp.onModeToggle('basic')
      expect(comp.selectedModes().has('basic')).toBe(true)
      comp.onModeToggle('basic')
      expect(comp.selectedModes().has('basic')).toBe(false)
    })
  })

  describe('onRampToggleRowClick', () => {
    it('toggles rampOnly when click target is outside the switch', () => {
      const target = document.createElement('span')
      comp.onRampToggleRowClick({ target } as unknown as MouseEvent)
      expect(comp.rampOnly()).toBe(true)
    })

    it('does not toggle when click target is inside p-toggleswitch', () => {
      const toggleSwitch = document.createElement('p-toggleswitch')
      const inner = document.createElement('span')
      toggleSwitch.appendChild(inner)
      comp.onRampToggleRowClick({ target: inner } as unknown as MouseEvent)
      expect(comp.rampOnly()).toBe(false)
    })
  })

  describe('clearFilters', () => {
    it('resets all filter signals and search', () => {
      comp.onTimeSignatureToggle('4/4')
      comp.onModeToggle('basic')
      comp.rampOnly.set(true)
      comp.searchQuery.set('test')

      comp.clearFilters()

      expect(comp.selectedTimeSignatures().size).toBe(0)
      expect(comp.selectedModes().size).toBe(0)
      expect(comp.rampOnly()).toBe(false)
      expect(comp.searchQuery()).toBe('')
    })
  })

  describe('hasActiveFilters', () => {
    it('is false when no filters are active', () => {
      expect(comp.hasActiveFilters()).toBe(false)
    })

    it('is true when a time signature is selected', () => {
      comp.onTimeSignatureToggle('4/4')
      expect(comp.hasActiveFilters()).toBe(true)
    })

    it('is true when rampOnly is set', () => {
      comp.rampOnly.set(true)
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('filteredPresets', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all presets by default', () => {
      expect(comp.filteredPresets().length).toBe(1)
    })

    it('filters by time signature', () => {
      comp.onTimeSignatureToggle('3/4')
      expect(comp.filteredPresets().length).toBe(0)
    })

    it('filters by mode', () => {
      comp.onModeToggle('advanced')
      expect(comp.filteredPresets().length).toBe(0)
    })

    it('filters by rampOnly', () => {
      comp.rampOnly.set(true)
      expect(comp.filteredPresets().length).toBe(0)
    })

    it('filters by search query', () => {
      comp.searchQuery.set('xyz-not-found')
      expect(comp.filteredPresets().length).toBe(0)
    })
  })

  describe('onDuplicate', () => {
    it('calls create with prefixed name', async () => {
      await comp.onDuplicate(PRESET)
      expect(mockSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: expect.stringContaining('Click básico') }),
      )
    })

    it('navigates to edit form of the copy', async () => {
      await comp.onDuplicate(PRESET)
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        '/library/metronome-presets',
        'mp-2',
        'edit',
      ])
    })

    it('shows error toast when create fails', async () => {
      mockSvc.create.mockRejectedValue(new Error('fail'))
      await comp.onDuplicate(PRESET)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(PRESET)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls service.delete on accept', async () => {
      mockSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PRESET)
      await acceptPromise!
      expect(mockSvc.delete).toHaveBeenCalledWith('mp-1')
    })

    it('shows error toast when delete fails', async () => {
      mockSvc.delete.mockRejectedValue(new Error('delete error'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PRESET)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('presetMetaChips', () => {
    it('includes time signature and mode chips', () => {
      const chips = comp.presetMetaChips(PRESET)
      expect(chips).toContainEqual({ label: '4/4', severity: 'secondary' })
      expect(chips).toContainEqual({ label: 'metronome_preset.mode.basic' })
    })

    it('adds a ramp chip when rampEnabled is true', () => {
      const chips = comp.presetMetaChips({ ...PRESET, rampEnabled: true })
      expect(chips).toContainEqual({ label: 'metronome_preset.filter.ramp_only' })
    })

    it('omits the ramp chip when rampEnabled is false', () => {
      const chips = comp.presetMetaChips(PRESET)
      expect(chips).not.toContainEqual({ label: 'metronome_preset.filter.ramp_only' })
    })
  })
})
