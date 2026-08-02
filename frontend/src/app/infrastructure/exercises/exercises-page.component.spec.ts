import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ExercisesPageComponent } from './exercises-page.component'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { EXERCISE_TYPES } from '../../domain/exercise-type'
import type { Exercise } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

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

describe('ExercisesPageComponent', () => {
  let comp: ExercisesPageComponent
  let mockExSvc: {
    getAll: Mock<() => Promise<Exercise[]>>
    archive: Mock<() => Promise<Exercise>>
    duplicate: Mock<() => Promise<Exercise>>
    delete: Mock<() => Promise<void>>
  }
  let mockCatSvc: { getAll: Mock<() => Promise<CategoryTreeNode[]>> }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirm: { confirm: Mock }
  let mockMessage: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string, params?: Record<string, unknown>) => string> }

  beforeEach(() => {
    localStorage.clear()
    mockExSvc = {
      getAll: vi.fn<() => Promise<Exercise[]>>().mockResolvedValue([EX]),
      archive: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EX),
      duplicate: vi.fn<() => Promise<Exercise>>().mockResolvedValue(EX),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockCatSvc = {
      getAll: vi.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT_NODE]),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirm = { confirm: vi.fn() }
    mockMessage = { add: vi.fn() }
    mockTranslate = {
      instant: vi.fn<(k: string, params?: Record<string, unknown>) => string>((k) => k),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: ExerciseService, useValue: mockExSvc },
        { provide: CategoryService, useValue: mockCatSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirm },
        { provide: MessageService, useValue: mockMessage },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new ExercisesPageComponent())
  })

  // Regression guard: exerciseTypes is a hand-maintained filter list, not
  // derived from EXERCISE_TYPES — 'looper' was added to every other
  // type-select surface (issue #395) but missed here, so the sidebar filter
  // silently had no way to filter by it. This test fails the moment a new
  // type is registered without also being added to this list.
  it('offers a filter chip for every registered ExerciseType', () => {
    const covered = new Set(comp.exerciseTypes.map((t) => t.value))
    for (const type of EXERCISE_TYPES) {
      expect(covered.has(type)).toBe(true)
    }
  })

  describe('ngOnInit', () => {
    it('calls getAll with no filters to load all exercises', async () => {
      await comp.ngOnInit()
      expect(mockExSvc.getAll).toHaveBeenCalledWith({})
    })

    it('populates allExercises signal', async () => {
      await comp.ngOnInit()
      expect(comp.allExercises().length).toBe(1)
      expect(comp.allExercises()[0].id).toBe('ex-1')
    })

    it('loads category tree', async () => {
      await comp.ngOnInit()
      expect(mockCatSvc.getAll).toHaveBeenCalled()
      expect(comp.categoryTree().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('adds error toast when getAll fails', async () => {
      mockExSvc.getAll.mockRejectedValueOnce(new Error('network'))
      await comp.ngOnInit()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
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

  describe('confirmArchive', () => {
    it('does nothing when the exercise id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmArchive('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls confirmationService.confirm with the exercise name', async () => {
      await comp.ngOnInit()
      comp.confirmArchive('ex-1')
      expect(mockConfirm.confirm).toHaveBeenCalled()
      const call = mockConfirm.confirm.mock.calls[0][0] as { message: string }
      expect(typeof call.message).toBe('string')
    })

    it('calls archive and reloads on accept', async () => {
      await comp.ngOnInit()
      mockExSvc.getAll.mockClear()
      comp.confirmArchive('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockExSvc.archive).toHaveBeenCalledWith('ex-1')
      expect(mockExSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('adds an error toast when archive fails', async () => {
      await comp.ngOnInit()
      mockExSvc.archive.mockRejectedValueOnce(new Error('fail'))
      comp.confirmArchive('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('does nothing when the exercise id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmDelete('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls delete and reloads on accept', async () => {
      await comp.ngOnInit()
      mockExSvc.getAll.mockClear()
      comp.confirmDelete('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockExSvc.delete).toHaveBeenCalledWith('ex-1')
      expect(mockExSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('shows the specific blocked message on a 409 error', async () => {
      await comp.ngOnInit()
      mockExSvc.delete.mockRejectedValueOnce(
        new HttpErrorResponse({
          status: 409,
          error: { error: 'in use', codes: ['has_practice_history'] },
        }),
      )
      comp.confirmDelete('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'exercise.delete_blocked' }),
      )
    })

    it('shows the pinned-in-template reason when that code is returned', async () => {
      await comp.ngOnInit()
      mockExSvc.delete.mockRejectedValueOnce(
        new HttpErrorResponse({
          status: 409,
          error: { error: 'in use', codes: ['pinned_in_template'] },
        }),
      )
      comp.confirmDelete('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockTranslate.instant).toHaveBeenCalledWith(
        'exercise.delete_blocked_reason.pinned_in_template',
      )
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'exercise.delete_blocked' }),
      )
    })

    it('shows the generic error message on a non-409 error', async () => {
      await comp.ngOnInit()
      mockExSvc.delete.mockRejectedValueOnce(new Error('network error'))
      comp.confirmDelete('ex-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'exercise.delete_error' }),
      )
    })
  })

  describe('onDuplicate', () => {
    it('calls duplicate with the id and reloads', async () => {
      await comp.ngOnInit()
      mockExSvc.getAll.mockClear()
      await comp.onDuplicate('ex-1')
      expect(mockExSvc.duplicate).toHaveBeenCalledWith('ex-1')
      expect(mockExSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('exerciseTitleIcon', () => {
    it('returns null when the exercise is not a favorite', () => {
      expect(comp.exerciseTitleIcon({ ...EX, favorite: false })).toBeNull()
    })

    it('returns a filled star icon with the warning color when favorite', () => {
      expect(comp.exerciseTitleIcon({ ...EX, favorite: true })).toEqual({
        icon: 'pi pi-star-fill',
        color: 'var(--warning-color)',
      })
    })
  })

  describe('exerciseMetaChips', () => {
    it('includes the type as a secondary chip and difficulty as filled stars, no empty ones', () => {
      const chips = comp.exerciseMetaChips({ ...EX, type: 'free', difficulty: 3 })
      expect(chips).toEqual([
        { label: 'exercise.type_free', severity: 'secondary' },
        { label: '★★★' },
      ])
    })
  })

  describe('exerciseActions', () => {
    it('includes view/edit/duplicate/archive/delete for a non-archived exercise', () => {
      const actions = comp.exerciseActions({ ...EX, archived: false })
      expect(actions.map((a) => a.icon)).toEqual([
        'pi pi-eye',
        'pi pi-pencil',
        'pi pi-copy',
        'pi pi-inbox',
        'pi pi-trash',
      ])
    })

    it('omits the archive action for an already-archived exercise', () => {
      const actions = comp.exerciseActions({ ...EX, archived: true })
      expect(actions.map((a) => a.icon)).toEqual([
        'pi pi-eye',
        'pi pi-pencil',
        'pi pi-copy',
        'pi pi-trash',
      ])
    })

    it('the view action sets selectedExercise, same as clicking the row/card itself', () => {
      const ex = { ...EX, id: 'ex-2' }
      const actions = comp.exerciseActions(ex)
      actions[0].onClick()
      expect(comp.selectedExercise()).toBe(ex)
    })

    it('archive and delete actions use danger severity', () => {
      const actions = comp.exerciseActions({ ...EX, archived: false })
      const archive = actions.find((a) => a.icon === 'pi pi-inbox')
      const del = actions.find((a) => a.icon === 'pi pi-trash')
      expect(archive?.severity).toBe('danger')
      expect(del?.severity).toBe('danger')
    })
  })

  describe('onCategoryToggleExpand', () => {
    it('adds id to categoryExpanded when not present', () => {
      comp.onCategoryToggleExpand('cat-1')
      expect(comp.categoryExpanded().has('cat-1')).toBe(true)
    })

    it('removes id when already present', () => {
      comp.onCategoryToggleExpand('cat-1')
      comp.onCategoryToggleExpand('cat-1')
      expect(comp.categoryExpanded().has('cat-1')).toBe(false)
    })
  })

  describe('selectedCategoryName', () => {
    it('is null when no category is selected', () => {
      expect(comp.selectedCategoryName()).toBeNull()
    })

    it('returns the name of the selected top-level category', () => {
      comp.categoryTree.set([CAT_NODE])
      comp.selectedCategoryId.set('cat-1')
      expect(comp.selectedCategoryName()).toBe('Técnica')
    })

    it('finds the selected category name inside nested children', () => {
      const child: CategoryTreeNode = {
        id: 'child-1',
        name: 'Escalas',
        type: 'exercise',
        archived: false,
        exerciseCount: 0,
        children: [],
        parentId: 'parent-1',
        createdAt: '',
        updatedAt: '',
      }
      const parent: CategoryTreeNode = {
        id: 'parent-1',
        name: 'Técnica',
        type: 'exercise',
        archived: false,
        exerciseCount: 0,
        children: [child],
        parentId: null,
        createdAt: '',
        updatedAt: '',
      }
      comp.categoryTree.set([parent])
      comp.selectedCategoryId.set('child-1')
      expect(comp.selectedCategoryName()).toBe('Escalas')
    })
  })

  describe('onDifficultyToggle', () => {
    it('adds difficulty to set', () => {
      comp.onDifficultyToggle(3)
      expect(comp.selectedDifficulties().has(3)).toBe(true)
    })

    it('removes difficulty when already present', () => {
      comp.onDifficultyToggle(3)
      comp.onDifficultyToggle(3)
      expect(comp.selectedDifficulties().has(3)).toBe(false)
    })
  })

  describe('onTypeToggle', () => {
    it('adds type to set', () => {
      comp.onTypeToggle('free')
      expect(comp.selectedTypes().has('free')).toBe(true)
    })

    it('removes type when already present', () => {
      comp.onTypeToggle('free')
      comp.onTypeToggle('free')
      expect(comp.selectedTypes().has('free')).toBe(false)
    })
  })

  describe('onPriorityToggle', () => {
    it('adds priority to set', () => {
      comp.onPriorityToggle('high')
      expect(comp.selectedPriorities().has('high')).toBe(true)
    })

    it('handles null priority', () => {
      comp.onPriorityToggle(null)
      expect(comp.selectedPriorities().has(null)).toBe(true)
    })
  })

  describe('clearFilters', () => {
    it('resets all filter signals', () => {
      comp.selectedCategoryId.set('cat-1')
      comp.onDifficultyToggle(3)
      comp.onTypeToggle('free')
      comp.onPriorityToggle('high')
      comp.showArchived.set(true)
      comp.showFavorites.set(true)
      comp.searchQuery.set('test')

      comp.clearFilters()

      expect(comp.selectedCategoryId()).toBeNull()
      expect(comp.selectedDifficulties().size).toBe(0)
      expect(comp.selectedTypes().size).toBe(0)
      expect(comp.selectedPriorities().size).toBe(0)
      expect(comp.showArchived()).toBe(false)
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

    it('is true when showArchived is true', () => {
      comp.showArchived.set(true)
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('filteredExercises', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all non-archived exercises by default', () => {
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('filters out archived exercises when showArchived is false', () => {
      const archived = { ...EX, id: 'ex-2', archived: true }
      comp.allExercises.set([EX, archived])
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('includes archived exercises when showArchived is true', () => {
      const archived = { ...EX, id: 'ex-2', archived: true }
      comp.allExercises.set([EX, archived])
      comp.showArchived.set(true)
      expect(comp.filteredExercises().length).toBe(2)
    })

    it('filters by difficulty', () => {
      comp.onDifficultyToggle(5)
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('filters by type', () => {
      comp.onTypeToggle('strumming')
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('filters by search query', () => {
      comp.searchQuery.set('xyz-not-found')
      expect(comp.filteredExercises().length).toBe(0)
    })

    it('returns exercise when name matches search', () => {
      comp.searchQuery.set('scal')
      expect(comp.filteredExercises().length).toBe(1)
    })

    it('filters by favorites', () => {
      comp.showFavorites.set(true)
      expect(comp.filteredExercises().length).toBe(0)
    })
  })

  describe('selectedCategoryIds', () => {
    it('returns empty set when no category selected', () => {
      expect(comp.selectedCategoryIds().size).toBe(0)
    })

    it('includes selected category and its descendants', async () => {
      const child: CategoryTreeNode = {
        id: 'child-1',
        name: 'Child',
        type: 'exercise',
        archived: false,
        exerciseCount: 0,
        children: [],
        parentId: null,
        createdAt: '',
        updatedAt: '',
      }
      const parent: CategoryTreeNode = {
        id: 'parent-1',
        name: 'Parent',
        type: 'exercise',
        archived: false,
        exerciseCount: 0,
        children: [child],
        parentId: null,
        createdAt: '',
        updatedAt: '',
      }
      comp.categoryTree.set([parent])
      comp.selectedCategoryId.set('parent-1')
      const ids = comp.selectedCategoryIds()
      expect(ids.has('parent-1')).toBe(true)
      expect(ids.has('child-1')).toBe(true)
    })
  })
})
