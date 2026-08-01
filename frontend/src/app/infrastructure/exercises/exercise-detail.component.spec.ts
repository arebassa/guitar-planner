import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ExerciseDetailComponent } from './exercise-detail.component'
import { VariationService } from '../../application/variation.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import type { Exercise } from '../../domain/exercise'
import type { Variation } from '../../domain/variation'
import type { MetronomePreset } from '../../domain/metronome-preset'

const EX: Exercise = {
  id: 'ex-1',
  name: 'Scales',
  successCriteria: null,
  difficulty: 3,
  bpm: null,
  instructions: null,
  manualPriority: null,
  maintenanceFrequency: null,
  fixedDuration: false,
  minDurationMinutes: null,
  maxDurationMinutes: null,
  targetDurationMinutes: null,
  bpmProgressionStep: null,
  favorite: false,
  archived: false,
  temporaryBlockUntil: null,
  type: 'free',
  payload: { version: 1 },
  url: null,
  categories: [],
  title: null,
  artistComposer: null,
  section: null,
  pieceStatusKey: null,
  currentBpm: null,
  targetBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  physicalIntensity: 0,
  isWarmup: false,
  instructionsGateRecommended: false,
  metronomePresetId: null,
}

const VAR: Variation = {
  id: 'var-1',
  exerciseId: 'ex-1',
  name: 'Slow version',
  description: null,
  difficulty: null,
  bpm: null,
  key: null,
  pattern: null,
  fingering: null,
  state: 'accepted',
  notes: null,
  payload: {},
  archived: false,
  metronomePresetId: null,
  resolvedDifficulty: 3,
  resolvedBpm: null,
  resolvedMetronomePresetId: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('ExerciseDetailComponent', () => {
  let comp: ExerciseDetailComponent
  let mockVariationSvc: {
    getAll: Mock<() => Promise<Variation[]>>
    archive: Mock<() => Promise<Variation>>
    delete: Mock<() => Promise<void>>
  }
  let mockMetronomePresetSvc: { getAll: Mock<() => Promise<MetronomePreset[]>> }
  let mockRegistry: { resolve: Mock }
  let mockConfirm: { confirm: Mock }
  let mockMessage: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string, params?: Record<string, unknown>) => string> }

  beforeEach(() => {
    mockVariationSvc = {
      getAll: vi.fn<() => Promise<Variation[]>>().mockResolvedValue([VAR]),
      archive: vi.fn<() => Promise<Variation>>().mockResolvedValue({ ...VAR, archived: true }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockMetronomePresetSvc = {
      getAll: vi.fn<() => Promise<MetronomePreset[]>>().mockResolvedValue([]),
    }
    mockRegistry = { resolve: vi.fn(() => undefined) }
    mockConfirm = { confirm: vi.fn() }
    mockMessage = { add: vi.fn() }
    mockTranslate = {
      instant: vi.fn<(k: string, params?: Record<string, unknown>) => string>((k) => k),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: VariationService, useValue: mockVariationSvc },
        { provide: MetronomePresetService, useValue: mockMetronomePresetSvc },
        { provide: ExerciseTypeRegistryService, useValue: mockRegistry },
        { provide: ConfirmationService, useValue: mockConfirm },
        { provide: MessageService, useValue: mockMessage },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new ExerciseDetailComponent())
    comp.exercise = EX
  })

  describe('confirmArchive', () => {
    it('does nothing when the variation id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmArchive('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls archive and reloads on accept', async () => {
      await comp.ngOnInit()
      mockVariationSvc.getAll.mockClear()
      comp.confirmArchive('var-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockVariationSvc.archive).toHaveBeenCalledWith('ex-1', 'var-1')
      expect(mockVariationSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('adds an error toast when archive fails', async () => {
      await comp.ngOnInit()
      mockVariationSvc.archive.mockRejectedValueOnce(new Error('fail'))
      comp.confirmArchive('var-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('does nothing when the variation id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmDelete('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls delete and reloads on accept', async () => {
      await comp.ngOnInit()
      mockVariationSvc.getAll.mockClear()
      comp.confirmDelete('var-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockVariationSvc.delete).toHaveBeenCalledWith('ex-1', 'var-1')
      expect(mockVariationSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('shows the specific blocked message on a 409 error', async () => {
      await comp.ngOnInit()
      mockVariationSvc.delete.mockRejectedValueOnce(
        new HttpErrorResponse({ status: 409, error: { error: 'has history' } }),
      )
      comp.confirmDelete('var-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'variation.delete_blocked' }),
      )
    })

    it('shows the generic error message on a non-409 error', async () => {
      await comp.ngOnInit()
      mockVariationSvc.delete.mockRejectedValueOnce(new Error('network error'))
      comp.confirmDelete('var-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'variation.delete_error' }),
      )
    })
  })
})
