import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, ActivatedRoute } from '@angular/router'
import { CategoryEditPageComponent } from './category-edit-page.component'
import { CategoryService } from '../../application/category.service'
import type { Category, CategoryTreeNode } from '../../domain/category'

const CAT_NODE: CategoryTreeNode = {
  id: 'cat-1',
  name: 'Technique',
  type: 'exercise',
  parentId: null,
  archived: false,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  exerciseCount: 0,
  children: [],
}

const UPDATED: Category = { ...CAT_NODE }

function makeRoute(id: string) {
  return { snapshot: { paramMap: { get: jest.fn().mockReturnValue(id) } } }
}

describe('CategoryEditPageComponent', () => {
  let comp: CategoryEditPageComponent
  let mockSvc: {
    getAll: jest.Mock<() => Promise<CategoryTreeNode[]>>
    update: jest.Mock<() => Promise<Category>>
  }
  let mockRouter: { navigate: jest.Mock<() => Promise<boolean>> }

  function setup(routeId: string) {
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: makeRoute(routeId) },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new CategoryEditPageComponent())
  }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT_NODE]),
      update: jest.fn<() => Promise<Category>>().mockResolvedValue(UPDATED),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
  })

  describe('ngOnInit', () => {
    it('loads all categories and finds the one matching the route id', async () => {
      comp = setup('cat-1')
      await comp.ngOnInit()
      expect(comp.category()).toEqual(CAT_NODE)
    })

    it('sets category to null when id is not found', async () => {
      comp = setup('no-such-id')
      await comp.ngOnInit()
      expect(comp.category()).toBeNull()
    })

    it('sets loading to false after completion', async () => {
      comp = setup('cat-1')
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })
  })

  describe('onSave', () => {
    const SAVE_DATA = { name: 'Updated', type: 'exercise' as const, parentId: null }

    beforeEach(async () => {
      comp = setup('cat-1')
      await comp.ngOnInit()
    })

    it('calls svc.update with the category id and data', async () => {
      await comp.onSave(SAVE_DATA)
      expect(mockSvc.update).toHaveBeenCalledWith('cat-1', SAVE_DATA)
    })

    it('navigates to /categories after updating', async () => {
      await comp.onSave(SAVE_DATA)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories'])
    })

    it('does NOT call update when category is null', async () => {
      comp.category.set(null)
      await comp.onSave(SAVE_DATA)
      expect(mockSvc.update).not.toHaveBeenCalled()
    })
  })

  describe('back', () => {
    it('navigates to /categories', () => {
      comp = setup('cat-1')
      comp.back()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories'])
    })
  })
})
