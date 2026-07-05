import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { FreeExerciseFormComponent } from './free-exercise-form.component'
import { ExerciseService } from '../../../application/exercise.service'
import { VariationService } from '../../../application/variation.service'
import { AttachmentService } from '../../../application/attachment.service'
import type { Exercise } from '../../../domain/exercise'

const EXERCISE: Exercise = {
  id: 'ex-1',
  name: 'Scales',
  successCriteria: { version: 1, type: 'free', content: null },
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
  physicalIntensity: 0,
  isWarmup: false,
  type: 'free',
  payload: { version: 1 },
  url: null,
  categories: [{ id: 'cat-1', name: 'Technique', type: 'exercise' }],
  title: null,
  artistComposer: null,
  section: null,
  repertoireStatusKey: null,
  currentBpm: null,
  targetBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeRoute(id: string | null) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(id) } } }
}

/** Fills the form with minimum valid values so that form.invalid = false */
function fillValidForm(comp: FreeExerciseFormComponent): void {
  comp.form.controls.name.setValue('Test exercise')
  comp.form.controls.difficulty.setValue(3)
  comp.form.controls.categoryIds.setValue([{ key: 'cat-1', label: 'Technique' }])
}

describe('FreeExerciseFormComponent', () => {
  let comp: FreeExerciseFormComponent
  let mockExerciseSvc: {
    create: jest.Mock<() => Promise<Exercise>>
    update: jest.Mock<() => Promise<Exercise>>
    getOne: jest.Mock<() => Promise<Exercise>>
  }
  let mockVariationSvc: { getAll: jest.Mock<() => Promise<never[]>> }
  let mockAttachmentSvc: { upload: jest.Mock<() => Promise<void>> }
  let mockRouter: { navigate: jest.Mock<() => Promise<boolean>> }
  let mockMsgSvc: { add: jest.Mock }

  beforeEach(() => {
    mockExerciseSvc = {
      create: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      update: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
      getOne: jest.fn<() => Promise<Exercise>>().mockResolvedValue(EXERCISE),
    }
    mockVariationSvc = {
      getAll: jest.fn<() => Promise<never[]>>().mockResolvedValue([]),
    }
    mockAttachmentSvc = {
      upload: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockMsgSvc = { add: jest.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: mockExerciseSvc },
        { provide: VariationService, useValue: mockVariationSvc },
        { provide: AttachmentService, useValue: mockAttachmentSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(null) },
        { provide: ConfirmationService, useValue: { confirm: jest.fn() } },
        { provide: MessageService, useValue: mockMsgSvc },
        {
          provide: TranslateService,
          useValue: { instant: jest.fn<(k: string) => string>((k) => k) },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new FreeExerciseFormComponent())
  })

  describe('onSave — create mode', () => {
    it('calls exerciseService.create with the form values', async () => {
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Test exercise', type: 'free', difficulty: 3 }),
      )
    })

    it('includes successCriteria in the payload sent to create', async () => {
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({
          successCriteria: { version: 1, type: 'free', content: null },
        }),
      )
    })

    it('navigates to /exercises after successful create', async () => {
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('does NOT call create when form is invalid (missing name)', async () => {
      comp.form.controls.difficulty.setValue(3)
      comp.form.controls.categoryIds.setValue([{ key: 'cat-1', label: 'Technique' }])
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.create).not.toHaveBeenCalled()
    })

    it('does NOT call create when form is invalid (missing difficulty)', async () => {
      comp.form.controls.name.setValue('Test exercise')
      comp.form.controls.categoryIds.setValue([{ key: 'cat-1', label: 'Technique' }])
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.create).not.toHaveBeenCalled()
    })

    it('does NOT call create when form is invalid (no categories)', async () => {
      comp.form.controls.name.setValue('Test exercise')
      comp.form.controls.difficulty.setValue(3)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.create).not.toHaveBeenCalled()
    })

    it('shows error toast when create fails', async () => {
      mockExerciseSvc.create.mockRejectedValue(new Error('backend error'))
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })

    it('does NOT navigate when create fails', async () => {
      mockExerciseSvc.create.mockRejectedValue(new Error('backend error'))
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).not.toHaveBeenCalled()
    })
  })

  describe('onSave — edit mode', () => {
    beforeEach(async () => {
      comp.exerciseInput = EXERCISE
      await comp.ngOnInit()
    })

    it('calls exerciseService.update with the exercise id', async () => {
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockExerciseSvc.update).toHaveBeenCalledWith('ex-1', expect.any(Object))
      expect(mockExerciseSvc.create).not.toHaveBeenCalled()
    })

    it('navigates to /exercises after successful update', async () => {
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/exercises'])
    })

    it('shows error toast when update fails', async () => {
      mockExerciseSvc.update.mockRejectedValue(new Error('backend error'))
      fillValidForm(comp)
      comp.isTouched.set(true)
      await comp.onSave()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })
})
