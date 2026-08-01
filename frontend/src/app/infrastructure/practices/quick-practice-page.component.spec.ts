import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { QuickPracticePageComponent } from './quick-practice-page.component'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { PracticeService } from '../../application/practice.service'
import { EXERCISE_TYPES } from '../../domain/exercise-type'
import type { Exercise } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'
import type { Practice } from '../../domain/practice'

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
}

const CAT_NODE: CategoryTreeNode = {
  id: 'cat-1',
  name: 'Técnica',
  type: 'exercise',
  archived: false,
  exerciseCount: 0,
  children: [],
  parentId: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('QuickPracticePageComponent', () => {
  let comp: QuickPracticePageComponent
  let mockExSvc: { getAll: Mock<() => Promise<Exercise[]>> }
  let mockCatSvc: { getAll: Mock<() => Promise<CategoryTreeNode[]>> }
  let mockPracticeSvc: { startQuick: Mock<() => Promise<Practice>> }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockMessage: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string) => string> }

  beforeEach(() => {
    localStorage.clear()
    mockExSvc = {
      getAll: vi.fn<() => Promise<Exercise[]>>().mockResolvedValue([EX]),
    }
    mockCatSvc = {
      getAll: vi.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT_NODE]),
    }
    mockPracticeSvc = {
      startQuick: vi.fn<() => Promise<Practice>>().mockResolvedValue({
        id: 'practice-1',
      } as Practice),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockMessage = { add: vi.fn() }
    mockTranslate = { instant: vi.fn<(k: string) => string>((k) => k) }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: mockExSvc },
        { provide: CategoryService, useValue: mockCatSvc },
        { provide: PracticeService, useValue: mockPracticeSvc },
        { provide: Router, useValue: mockRouter },
        { provide: MessageService, useValue: mockMessage },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new QuickPracticePageComponent())
  })

  // Regression guard: exerciseTypes is a hand-maintained filter list, same
  // convention as exercises-page.component.ts.
  it('offers a filter chip for every registered ExerciseType', () => {
    const covered = new Set(comp.exerciseTypes.map((t) => t.value))
    for (const type of EXERCISE_TYPES) {
      expect(covered.has(type)).toBe(true)
    }
  })

  describe('ngOnInit', () => {
    it('calls getAll with no filters and loads the category tree', async () => {
      await comp.ngOnInit()
      expect(mockExSvc.getAll).toHaveBeenCalledWith({})
      expect(comp.allExercises().length).toBe(1)
      expect(comp.categoryTree().length).toBe(1)
      expect(comp.loading()).toBe(false)
    })

    it('adds an error toast when getAll fails', async () => {
      mockExSvc.getAll.mockRejectedValueOnce(new Error('network'))
      await comp.ngOnInit()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
      expect(comp.loading()).toBe(false)
    })
  })

  describe('exerciseActions', () => {
    it('returns Ver (secondary) then Play (success), in that order', () => {
      const actions = comp.exerciseActions(EX)
      expect(actions.map((a) => a.icon)).toEqual(['pi pi-eye', 'pi pi-play'])
      expect(actions[1].severity).toBe('success')
    })

    it('the Ver action sets selectedExercise, same as clicking the row/card itself', () => {
      const ex = { ...EX, id: 'ex-2' }
      const actions = comp.exerciseActions(ex)
      actions[0].onClick()
      expect(comp.selectedExercise()).toBe(ex)
    })

    it('the Play action opens the duration dialog for that exercise', () => {
      const ex = { ...EX, id: 'ex-2' }
      const actions = comp.exerciseActions(ex)
      actions[1].onClick()
      expect(comp.exerciseForDuration()).toBe(ex)
      expect(comp.showDurationDialog()).toBe(true)
    })
  })

  describe('onDurationConfirmed', () => {
    it('starts a Quick Practice and navigates to its execution page', async () => {
      comp.exerciseForDuration.set(EX)
      await comp.onDurationConfirmed({ mode: 'timed', seconds: 300, preStartCountdownSeconds: 0 })
      expect(mockPracticeSvc.startQuick).toHaveBeenCalledWith(EX.id, {
        mode: 'timed',
        seconds: 300,
        preStartCountdownSeconds: 0,
      })
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/practices', 'practice-1', 'execute'])
      expect(comp.exerciseForDuration()).toBeNull()
    })

    it('does nothing when there is no exercise pending', async () => {
      comp.exerciseForDuration.set(null)
      await comp.onDurationConfirmed({ mode: 'timed', seconds: 300, preStartCountdownSeconds: 0 })
      expect(mockPracticeSvc.startQuick).not.toHaveBeenCalled()
    })

    it('shows an error toast when startQuick fails', async () => {
      mockPracticeSvc.startQuick.mockRejectedValueOnce(new Error('fail'))
      comp.exerciseForDuration.set(EX)
      await comp.onDurationConfirmed({ mode: 'timed', seconds: 300, preStartCountdownSeconds: 0 })
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('clearFilters', () => {
    it('resets all filter signals plus the search query', () => {
      comp.selectedCategoryId.set('cat-1')
      comp.onDifficultyToggle(3)
      comp.onTypeToggle('free')
      comp.showFavorites.set(true)
      comp.searchQuery.set('test')

      comp.clearFilters()

      expect(comp.selectedCategoryId()).toBeNull()
      expect(comp.selectedDifficulties().size).toBe(0)
      expect(comp.selectedTypes().size).toBe(0)
      expect(comp.showFavorites()).toBe(false)
      expect(comp.searchQuery()).toBe('')
    })
  })

  describe('hasActiveFilters', () => {
    it('is false when no filters are active', () => {
      expect(comp.hasActiveFilters()).toBe(false)
    })

    it('is true when a category is selected', () => {
      comp.selectedCategoryId.set('cat-1')
      expect(comp.hasActiveFilters()).toBe(true)
    })

    it('is true when showFavorites is true', () => {
      comp.showFavorites.set(true)
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('filteredExercises', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all non-archived, non-blocked exercises by default', () => {
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('always excludes archived exercises — no toggle to reveal them', () => {
      const archived = { ...EX, id: 'ex-2', archived: true }
      comp.allExercises.set([EX, archived])
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('excludes temporarily-blocked exercises', () => {
      const blocked = { ...EX, id: 'ex-2', temporaryBlockUntil: '2999-01-01T00:00:00Z' }
      comp.allExercises.set([EX, blocked])
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('filters by category, including descendants', () => {
      const child: CategoryTreeNode = { ...CAT_NODE, id: 'child-1', parentId: 'cat-1' }
      const parent: CategoryTreeNode = { ...CAT_NODE, children: [child] }
      comp.categoryTree.set([parent])
      const matching = {
        ...EX,
        id: 'ex-2',
        categories: [{ id: 'child-1', name: 'Child', type: 'exercise' as const }],
      }
      comp.allExercises.set([EX, matching])
      comp.selectedCategoryId.set('cat-1')
      expect(comp.filteredExercises().map((e) => e.id)).toEqual(['ex-2'])
    })

    it('filters by difficulty', () => {
      comp.onDifficultyToggle(5)
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('filters by type', () => {
      comp.onTypeToggle('strumming')
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('filters by favorites', () => {
      comp.showFavorites.set(true)
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('filters by search query', () => {
      comp.searchQuery.set('xyz-not-found')
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('combines filters with AND logic', () => {
      comp.onDifficultyToggle(3)
      comp.showFavorites.set(true)
      expect(comp.filteredExercises().length).toBe(0)
    })
  })

  describe('onCategoryToggleExpand / onDifficultyToggle / onTypeToggle', () => {
    it('toggle their respective sets on and off', () => {
      comp.onCategoryToggleExpand('cat-1')
      expect(comp.categoryExpanded().has('cat-1')).toBe(true)
      comp.onCategoryToggleExpand('cat-1')
      expect(comp.categoryExpanded().has('cat-1')).toBe(false)

      comp.onDifficultyToggle(3)
      expect(comp.selectedDifficulties().has(3)).toBe(true)
      comp.onDifficultyToggle(3)
      expect(comp.selectedDifficulties().has(3)).toBe(false)

      comp.onTypeToggle('free')
      expect(comp.selectedTypes().has('free')).toBe(true)
      comp.onTypeToggle('free')
      expect(comp.selectedTypes().has('free')).toBe(false)
    })
  })

  describe('selectedCategoryName', () => {
    it('is null when no category is selected', () => {
      expect(comp.selectedCategoryName()).toBeNull()
    })

    it('finds the selected category name inside nested children', () => {
      const child: CategoryTreeNode = { ...CAT_NODE, id: 'child-1', name: 'Escalas' }
      const parent: CategoryTreeNode = { ...CAT_NODE, children: [child] }
      comp.categoryTree.set([parent])
      comp.selectedCategoryId.set('child-1')
      expect(comp.selectedCategoryName()).toBe('Escalas')
    })
  })
})
