import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { CategoryNewPageComponent } from './category-new-page.component'
import { CategoryService } from '../../application/category.service'
import type { Category, CategoryTreeNode } from '../../domain/category'

const TREE_NODE: CategoryTreeNode = {
  id: 'root-1',
  name: 'Root',
  type: 'exercise',
  parentId: null,
  archived: false,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  exerciseCount: 0,
  children: [],
}

const CREATED: Category = {
  id: 'cat-new',
  name: 'New Cat',
  type: 'exercise',
  archived: false,
  parentId: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('CategoryNewPageComponent', () => {
  let comp: CategoryNewPageComponent
  let mockSvc: {
    getAll: jest.Mock<() => Promise<CategoryTreeNode[]>>
    create: jest.Mock<() => Promise<Category>>
  }
  let mockRouter: { navigate: jest.Mock<() => Promise<boolean>> }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([TREE_NODE]),
      create: jest.fn<() => Promise<Category>>().mockResolvedValue(CREATED),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new CategoryNewPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads categories for the parent selector', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.flatCategories().length).toBe(1)
    })
  })

  describe('onSave', () => {
    const SAVE_DATA = { name: 'New Cat', type: 'exercise' as const, parentId: null }

    it('calls svc.create with the provided data', async () => {
      await comp.onSave(SAVE_DATA)
      expect(mockSvc.create).toHaveBeenCalledWith(SAVE_DATA)
    })

    it('navigates to /categories after creating', async () => {
      await comp.onSave(SAVE_DATA)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories'])
    })
  })

  describe('back', () => {
    it('navigates to /categories', () => {
      comp.back()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories'])
    })
  })
})
