import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { CategoriesPageComponent } from './categories-page.component'
import { CategoryService } from '../../application/category.service'
import type { CategoryTreeNode } from '../../domain/category'

const CAT: CategoryTreeNode = {
  id: 'cat-1',
  name: 'Technique',
  type: 'technique',
  archived: false,
  children: [],
}

describe('CategoriesPageComponent', () => {
  let comp: CategoriesPageComponent
  let mockSvc: { getAll: jest.Mock; archive: jest.Mock }
  let mockRouter: { navigate: jest.Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT]),
      archive: jest.fn<() => Promise<CategoryTreeNode>>().mockResolvedValue(CAT),
    }
    mockRouter = { navigate: jest.fn().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new CategoriesPageComponent())
  })

  describe('ngOnInit', () => {
    it('calls getAll and sets the tree', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.tree().length).toBe(1)
      expect(comp.tree()[0].id).toBe('cat-1')
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })
  })

  describe('createCategory', () => {
    it('navigates to /categories/new', () => {
      comp.createCategory()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories', 'new'])
    })
  })

  describe('onEdit', () => {
    it('navigates to /categories/:id/edit', () => {
      comp.onEdit(CAT)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/categories', 'cat-1', 'edit'])
    })
  })

  describe('onArchive', () => {
    it('calls archive with the category id', async () => {
      mockSvc.getAll.mockResolvedValue([])
      await comp.onArchive('cat-1')
      expect(mockSvc.archive).toHaveBeenCalledWith('cat-1')
    })

    it('reloads the tree after archiving', async () => {
      mockSvc.getAll.mockResolvedValue([])
      await comp.onArchive('cat-1')
      expect(mockSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })
})
