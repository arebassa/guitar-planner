import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { ExerciseEditPageComponent } from './exercise-edit-page.component'
import { ExerciseService } from '../../application/exercise.service'
import type { Exercise } from '../../domain/exercise'

const EX: Exercise = {
  id: 'ex-1',
  name: 'Fingerpicking',
  successCriteria: null,
  difficulty: 2,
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
  instructionsGateRecommended: false,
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
}

function makeRoute(id: string) {
  return { snapshot: { paramMap: { get: vi.fn().mockReturnValue(id) } } }
}

describe('ExerciseEditPageComponent', () => {
  let comp: ExerciseEditPageComponent
  let mockSvc: { getOne: Mock<() => Promise<Exercise>> }

  function setup(routeId: string) {
    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: mockSvc },
        { provide: ActivatedRoute, useValue: makeRoute(routeId) },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new ExerciseEditPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getOne: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EX),
    }
  })

  describe('ngOnInit — exercise found', () => {
    it('calls exerciseSvc.getOne with the route id', async () => {
      comp = setup('ex-1')
      await comp.ngOnInit()
      expect(mockSvc.getOne).toHaveBeenCalledWith('ex-1')
    })

    it('sets the exercise signal', async () => {
      comp = setup('ex-1')
      await comp.ngOnInit()
      expect(comp.exercise()).toEqual(EX)
    })

    it('sets knownType to true for known types', async () => {
      comp = setup('ex-1')
      await comp.ngOnInit()
      expect(comp.knownType()).toBe(true)
    })

    it('sets loading to false after load', async () => {
      comp = setup('ex-1')
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('sets knownType to false for unknown types', async () => {
      mockSvc.getOne.mockResolvedValue({ ...EX, type: 'unknown_type' })
      comp = setup('ex-1')
      await comp.ngOnInit()
      expect(comp.knownType()).toBe(false)
    })
  })

  describe('ngOnInit — exercise not found', () => {
    it('leaves exercise as null when service throws', async () => {
      mockSvc.getOne.mockRejectedValue(new Error('not found'))
      comp = setup('bad-id')
      await comp.ngOnInit()
      expect(comp.exercise()).toBeNull()
    })

    it('sets loading to false even on error', async () => {
      mockSvc.getOne.mockRejectedValue(new Error('not found'))
      comp = setup('bad-id')
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })
  })
})
