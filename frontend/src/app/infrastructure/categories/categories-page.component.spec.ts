import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { CategoriesPageComponent } from './categories-page.component'
import { CategoryService } from '../../application/category.service'
import type { CategoryTreeNode } from '../../domain/category'

const CAT: CategoryTreeNode = {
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

describe('CategoriesPageComponent', () => {
  let comp: CategoriesPageComponent
  let mockSvc: {
    getAll: Mock<() => Promise<CategoryTreeNode[]>>
    archive: Mock<() => Promise<CategoryTreeNode>>
    delete: Mock<() => Promise<void>>
  }
  let mockRouter: { navigate: Mock<() => Promise<boolean>> }
  let mockConfirm: { confirm: Mock }
  let mockMessage: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string, params?: Record<string, unknown>) => string> }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT]),
      archive: vi.fn<() => Promise<CategoryTreeNode>>().mockResolvedValue(CAT),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirm = { confirm: vi.fn() }
    mockMessage = { add: vi.fn() }
    mockTranslate = {
      instant: vi.fn<(k: string, params?: Record<string, unknown>) => string>((k) => k),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirm },
        { provide: MessageService, useValue: mockMessage },
        { provide: TranslateService, useValue: mockTranslate },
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

    it('adds error toast when getAll fails', async () => {
      mockSvc.getAll.mockRejectedValue(new Error('fail'))
      await comp.ngOnInit()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
      expect(comp.loading()).toBe(false)
    })
  })

  describe('onToggleExpand', () => {
    it('adds id to expanded set when not present', () => {
      comp.onToggleExpand('cat-1')
      expect(comp.expanded().has('cat-1')).toBe(true)
    })

    it('removes id from expanded set when already present', () => {
      comp.onToggleExpand('cat-1')
      comp.onToggleExpand('cat-1')
      expect(comp.expanded().has('cat-1')).toBe(false)
    })
  })

  describe('onArchive', () => {
    it('calls confirmationService.confirm with the node name', () => {
      comp.onArchive(CAT)
      expect(mockConfirm.confirm).toHaveBeenCalled()
      const call = mockConfirm.confirm.mock.calls[0][0] as { message: string }
      expect(typeof call.message).toBe('string')
    })

    it('calls archive and reloads on accept', async () => {
      mockSvc.getAll.mockResolvedValue([])
      comp.onArchive(CAT)
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.archive).toHaveBeenCalledWith('cat-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })

    it('adds error toast when archive fails', async () => {
      mockSvc.archive.mockRejectedValue(new Error('fail'))
      comp.onArchive(CAT)
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onDelete', () => {
    it('calls confirmationService.confirm with the node name', () => {
      comp.onDelete(CAT)
      expect(mockConfirm.confirm).toHaveBeenCalled()
      const call = mockConfirm.confirm.mock.calls[0][0] as { message: string }
      expect(typeof call.message).toBe('string')
    })

    it('calls delete and reloads on accept', async () => {
      mockSvc.getAll.mockResolvedValue([])
      comp.onDelete(CAT)
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.delete).toHaveBeenCalledWith('cat-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('shows the joined reasons message when blocked with multiple codes', async () => {
      mockSvc.delete.mockRejectedValueOnce(
        new HttpErrorResponse({
          status: 409,
          error: { error: 'in use', codes: ['has_tagged_exercises', 'has_blocks'] },
        }),
      )
      comp.onDelete(CAT)
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'category.delete_blocked' }),
      )
    })

    it('shows the generic error message when the error has no codes', async () => {
      mockSvc.delete.mockRejectedValueOnce(new Error('network error'))
      comp.onDelete(CAT)
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'category.delete_error' }),
      )
    })
  })

  describe('filteredTree', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all nodes when no filter is active', () => {
      expect(comp.filteredTree().length).toBe(1)
    })

    it('filters by type', () => {
      comp.selectedType.set('tip')
      expect(comp.filteredTree().length).toBe(0)
    })

    it('filters by search query', () => {
      comp.searchQuery.set('xyz-not-found')
      expect(comp.filteredTree().length).toBe(0)
    })

    it('returns node when name matches search', () => {
      comp.searchQuery.set('ech')
      expect(comp.filteredTree().length).toBe(1)
    })
  })
})
