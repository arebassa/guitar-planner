import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { MetronomePresetFormPageComponent } from './metronome-preset-form-page.component'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PRESET: MetronomePreset = {
  id: 'mp-1',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [
    { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
    { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
    { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
    { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
  ],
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

function makeRoute(id: string | null, viewOnly = false) {
  return { snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) }, data: { viewOnly } } }
}

describe('MetronomePresetFormPageComponent', () => {
  let comp: MetronomePresetFormPageComponent
  let mockSvc: {
    getAll: Mock<() => Promise<MetronomePreset[]>>
    getById: Mock<() => Promise<MetronomePreset>>
    create: Mock<() => Promise<MetronomePreset>>
    update: Mock<() => Promise<MetronomePreset>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockMsgSvc: { add: Mock }

  function setup(routeId: string | null, viewOnly = false) {
    TestBed.configureTestingModule({
      providers: [
        { provide: MetronomePresetService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(routeId, viewOnly) },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(k: string) => string>((k) => k) },
        },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new MetronomePresetFormPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn(),
      getById: vi.fn<() => Promise<MetronomePreset>>().mockResolvedValue(PRESET),
      create: vi.fn<() => Promise<MetronomePreset>>().mockResolvedValue(PRESET),
      update: vi.fn<() => Promise<MetronomePreset>>().mockResolvedValue(PRESET),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockMsgSvc = { add: vi.fn() }
  })

  describe('ngOnInit — create mode (no id)', () => {
    it('does NOT call getById', async () => {
      comp = setup(null)
      await comp.ngOnInit()
      expect(mockSvc.getById).not.toHaveBeenCalled()
    })

    it('stays in create mode (isEditMode false)', async () => {
      comp = setup(null)
      await comp.ngOnInit()
      expect(comp.isEditMode()).toBe(false)
    })
  })

  describe('ngOnInit — edit mode (with id)', () => {
    beforeEach(() => {
      comp = setup('mp-1')
    })

    it('calls getById with the route id', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getById).toHaveBeenCalledWith('mp-1')
    })

    it('sets preset and populates the form, including derived basic controls', async () => {
      await comp.ngOnInit()
      expect(comp.preset()).toEqual(PRESET)
      expect(comp.form.controls.name.value).toBe('Click básico')
      expect(comp.form.controls.basicEveryPulse.value).toBe(true)
      expect(comp.form.controls.basicSound.value).toBe('click')
      expect(comp.form.controls.basicAccentFirst.value).toBe(true)
    })

    it('sets isEditMode to true', async () => {
      await comp.ngOnInit()
      expect(comp.isEditMode()).toBe(true)
    })

    it('shows loadError when getById fails', async () => {
      mockSvc.getById.mockRejectedValue(new Error('not found'))
      await comp.ngOnInit()
      expect(comp.loadError()).toBe(true)
    })
  })

  describe('ngOnInit — view-only mode', () => {
    it('disables the form', async () => {
      comp = setup('mp-1', true)
      await comp.ngOnInit()
      expect(comp.form.disabled).toBe(true)
    })
  })

  describe('onSave — create', () => {
    beforeEach(() => {
      comp = setup(null)
    })

    it('calls service.create when preset is null', async () => {
      comp.form.controls.name.setValue('New preset')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).toHaveBeenCalled()
      expect(mockSvc.update).not.toHaveBeenCalled()
    })

    it('navigates to /library/metronome-presets after creating', async () => {
      comp.form.controls.name.setValue('New preset')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/metronome-presets'])
    })

    it('does NOT call service when form is invalid (no name)', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('shows error toast when create fails', async () => {
      mockSvc.create.mockRejectedValue(new Error('error'))
      comp.form.controls.name.setValue('New preset')
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onSave — update', () => {
    beforeEach(async () => {
      comp = setup('mp-1')
      await comp.ngOnInit()
    })

    it('calls service.update with preset id', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockSvc.update).toHaveBeenCalledWith('mp-1', expect.any(Object))
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('navigates after updating', async () => {
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/library/metronome-presets'])
    })
  })

  describe('ramp validation', () => {
    beforeEach(async () => {
      comp = setup(null)
      await comp.ngOnInit()
      comp.form.controls.name.setValue('Ramp preset')
    })

    it('rampValid() is true while rampEnabled is false', () => {
      expect(comp.rampValid()).toBe(true)
    })

    it('blocks onSave and surfaces a validation item when ramp is enabled but incomplete', async () => {
      comp.form.controls.rampEnabled.setValue(true)
      comp.form.controls.rampMode.setValue('ceiling')
      comp.form.controls.rampOffsetBpm.setValue(null)
      comp.isTouched.set(true)

      expect(comp.rampValid()).toBe(false)
      expect(comp.pendingValidations()).toContainEqual(
        expect.objectContaining({ key: 'validation.metronome_preset.ramp_offset_required' }),
      )

      await comp.onSave()
      expect(mockSvc.create).not.toHaveBeenCalled()
    })

    it('allows onSave once all required ramp fields are filled', async () => {
      comp.form.controls.rampEnabled.setValue(true)
      comp.form.controls.rampMode.setValue('ceiling')
      comp.form.controls.rampOffsetBpm.setValue(20)
      comp.form.controls.rampInterval.setValue(4)
      comp.form.controls.rampIncrementBpm.setValue(2)
      comp.isTouched.set(true)

      expect(comp.rampValid()).toBe(true)
      expect(comp.pendingValidations()).toHaveLength(0)

      await comp.onSave()
      expect(mockSvc.create).toHaveBeenCalled()
    })

    it('flags an inverted manual ramp (startBpm >= maxBpm)', () => {
      comp.form.controls.rampEnabled.setValue(true)
      comp.form.controls.rampMode.setValue('manual')
      comp.form.controls.startBpm.setValue(120)
      comp.form.controls.maxBpm.setValue(100)
      comp.form.controls.rampInterval.setValue(4)
      comp.form.controls.rampIncrementBpm.setValue(2)
      comp.isTouched.set(true)

      expect(comp.rampValid()).toBe(false)
      expect(comp.pendingValidations()).toContainEqual(
        expect.objectContaining({ key: 'validation.metronome_preset.ramp_manual_required' }),
      )
    })
  })
})
