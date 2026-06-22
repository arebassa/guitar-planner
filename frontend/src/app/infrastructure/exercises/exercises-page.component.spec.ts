import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ExercisesPageComponent } from './exercises-page.component'
import { ExerciseService } from '../../application/exercise.service'
import type { Exercise } from '../../domain/exercise'

const EX: Exercise = {
  id: 'ex-1',
  name: 'Scales',
  successCriteria: null,
  difficulty: 3,
  bpm: null,
  notes: null,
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
  repertoireStatusKey: null,
  currentBpm: null,
  targetBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('ExercisesPageComponent', () => {
  let comp: ExercisesPageComponent
  let mockSvc: { getAll: jest.Mock; archive: jest.Mock; duplicate: jest.Mock }
  let mockRouter: { navigate: jest.Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<Exercise[]>>().mockResolvedValue([EX]),
      archive: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
      duplicate: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: jest.fn().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new ExercisesPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads exercises with archived=false by default', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalledWith({ archived: false, favorite: undefined })
    })

    it('populates exercises signal', async () => {
      await comp.ngOnInit()
      expect(comp.exercises().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })
  })

  describe('onTypeSelected', () => {
    it('navigates to /exercises/new/:type', () => {
      comp.onTypeSelected('free')
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/exercises', 'new', 'free'])
    })
  })

  describe('onEdit', () => {
    it('navigates to /exercises/:id/edit', () => {
      comp.onEdit(EX)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/exercises', 'ex-1', 'edit'])
    })
  })

  describe('onArchive', () => {
    it('calls exerciseSvc.archive with the id', async () => {
      await comp.ngOnInit()
      await comp.onArchive('ex-1')
      expect(mockSvc.archive).toHaveBeenCalledWith('ex-1')
    })

    it('reloads exercises after archiving', async () => {
      await comp.ngOnInit()
      mockSvc.getAll.mockClear()
      await comp.onArchive('ex-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('onDuplicate', () => {
    it('calls exerciseSvc.duplicate with the id', async () => {
      await comp.ngOnInit()
      await comp.onDuplicate('ex-1')
      expect(mockSvc.duplicate).toHaveBeenCalledWith('ex-1')
    })

    it('reloads exercises after duplicating', async () => {
      await comp.ngOnInit()
      mockSvc.getAll.mockClear()
      await comp.onDuplicate('ex-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('toggleArchived', () => {
    it('reloads with archived=undefined when showArchived is true', async () => {
      comp.showArchivedVal = true
      comp.toggleArchived()
      await Promise.resolve() // flush microtasks
      expect(mockSvc.getAll).toHaveBeenCalledWith({ archived: undefined, favorite: undefined })
    })

    it('reloads with archived=false when showArchived is false', async () => {
      comp.showArchivedVal = false
      comp.toggleArchived()
      await Promise.resolve()
      expect(mockSvc.getAll).toHaveBeenCalledWith({ archived: false, favorite: undefined })
    })
  })

  describe('toggleFavorites', () => {
    it('reloads with favorite=true when showFavorites is true', async () => {
      comp.showFavoritesVal = true
      comp.toggleFavorites()
      await Promise.resolve()
      expect(mockSvc.getAll).toHaveBeenCalledWith({ archived: false, favorite: true })
    })

    it('reloads with favorite=undefined when showFavorites is false', async () => {
      comp.showFavoritesVal = false
      comp.toggleFavorites()
      await Promise.resolve()
      expect(mockSvc.getAll).toHaveBeenCalledWith({ archived: false, favorite: undefined })
    })
  })
})
