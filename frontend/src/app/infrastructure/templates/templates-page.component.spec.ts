import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TemplatesPageComponent } from './templates-page.component'
import { TemplateService } from '../../application/template.service'
import type { PracticeTemplate } from '../../domain/template'

const TPL: PracticeTemplate = {
  id: 'tpl-1',
  name: 'Morning Routine',
  description: null,
  totalDurationMinutes: 30,
  blocks: [],
  archived: false,
  restBetweenExercises: false,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  longRestDurationSeconds: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const TPL_2: PracticeTemplate = { ...TPL, id: 'tpl-2', name: 'Evening Wind-down' }

const block = (id: string): PracticeTemplate['blocks'][number] => ({
  id,
  templateId: 'tpl-3',
  mode: 'category',
  categoryId: 'cat-1',
  categoryName: 'Scales',
  exerciseId: null,
  exerciseName: null,
  durationMode: 'percent',
  durationPercent: 100,
  durationSeconds: null,
  minExercises: 1,
  maxExercises: 1,
  inheritSubcategories: false,
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
})

const TPL_3: PracticeTemplate = {
  ...TPL,
  id: 'tpl-3',
  name: 'Long Session',
  totalDurationMinutes: 90,
  blocks: [
    block('b1'),
    block('b2'),
    block('b3'),
    block('b4'),
    block('b5'),
    block('b6'),
    block('b7'),
  ],
}

describe('TemplatesPageComponent', () => {
  let comp: TemplatesPageComponent
  let mockSvc: {
    getAll: Mock
    duplicate: Mock
    archive: Mock
    delete: Mock
  }
  let mockRouter: { navigate: Mock }
  let mockConfirm: { confirm: Mock }
  let mockMessage: { add: Mock }
  let mockTranslate: { instant: Mock<(k: string, params?: Record<string, unknown>) => string> }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn<() => Promise<PracticeTemplate[]>>().mockResolvedValue([TPL]),
      duplicate: vi.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
      archive: vi.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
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
        { provide: TemplateService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirm },
        { provide: MessageService, useValue: mockMessage },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new TemplatesPageComponent())
  })

  describe('ngOnInit', () => {
    it('calls getAll(false) and populates templates', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalledWith(false)
      expect(comp.templates().length).toBe(1)
    })
  })

  describe('createTemplate', () => {
    it('navigates to the new-template route', () => {
      comp.createTemplate()
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/templates/new'])
    })
  })

  describe('onEdit', () => {
    it('navigates to the edit route for the template', () => {
      comp.onEdit(TPL)
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/templates', 'tpl-1', 'edit'])
    })
  })

  describe('onDuplicate', () => {
    it('calls duplicate and refreshes the list', async () => {
      await comp.onDuplicate('tpl-1')
      expect(mockSvc.duplicate).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
    })
  })

  describe('confirmArchive', () => {
    it('does nothing when the template id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmArchive('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls archive and refreshes the list on accept', async () => {
      await comp.ngOnInit()
      mockSvc.getAll.mockClear()
      comp.confirmArchive('tpl-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.archive).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('adds an error toast when archive fails', async () => {
      await comp.ngOnInit()
      mockSvc.archive.mockRejectedValueOnce(new Error('fail'))
      comp.confirmArchive('tpl-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('does nothing when the template id is not found', async () => {
      await comp.ngOnInit()
      comp.confirmDelete('missing')
      expect(mockConfirm.confirm).not.toHaveBeenCalled()
    })

    it('calls delete and refreshes the list on accept', async () => {
      await comp.ngOnInit()
      mockSvc.getAll.mockClear()
      comp.confirmDelete('tpl-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockSvc.delete).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(mockMessage.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })

    it('shows the specific blocked message on a 409 error', async () => {
      await comp.ngOnInit()
      mockSvc.delete.mockRejectedValueOnce(
        new HttpErrorResponse({ status: 409, error: { error: 'has practices' } }),
      )
      comp.confirmDelete('tpl-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'template.delete_blocked' }),
      )
    })

    it('shows the generic error message on a non-409 error', async () => {
      await comp.ngOnInit()
      mockSvc.delete.mockRejectedValueOnce(new Error('network error'))
      comp.confirmDelete('tpl-1')
      const { accept } = mockConfirm.confirm.mock.calls[0][0] as { accept: () => Promise<void> }
      await accept()
      expect(mockMessage.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'template.delete_error' }),
      )
    })
  })

  describe('toggleArchived', () => {
    it('reloads templates with the new archived state', async () => {
      comp.showArchivedVal = true
      await comp.toggleArchived()
      expect(mockSvc.getAll).toHaveBeenCalledWith(true)
    })
  })

  describe('filteredTemplates', () => {
    it('returns every template when the search query is empty', async () => {
      mockSvc.getAll.mockResolvedValue([TPL, TPL_2])
      await comp.ngOnInit()
      expect(comp.filteredTemplates().map((t) => t.id)).toEqual(['tpl-1', 'tpl-2'])
    })

    it('filters by name, case-insensitively', async () => {
      mockSvc.getAll.mockResolvedValue([TPL, TPL_2])
      await comp.ngOnInit()
      comp.searchQuery.set('evening')
      expect(comp.filteredTemplates().map((t) => t.id)).toEqual(['tpl-2'])
    })

    it('returns no templates when the query matches nothing', async () => {
      mockSvc.getAll.mockResolvedValue([TPL, TPL_2])
      await comp.ngOnInit()
      comp.searchQuery.set('nonexistent')
      expect(comp.filteredTemplates()).toEqual([])
    })
  })

  describe('emptyMessageKey', () => {
    it('is the plain empty key with no search query', () => {
      expect(comp.emptyMessageKey()).toBe('template.empty')
    })

    it('switches to the filtered-empty key once a search query is set', () => {
      comp.searchQuery.set('anything')
      expect(comp.emptyMessageKey()).toBe('template.empty_filtered')
    })

    it('switches to the filtered-empty key once a duration filter is active', () => {
      comp.onDurationBucketToggle('short')
      expect(comp.emptyMessageKey()).toBe('template.empty_filtered')
    })
  })

  describe('viewMode', () => {
    it('defaults to table', () => {
      expect(comp.viewMode()).toBe('table')
    })

    it('toggles between table and grid', () => {
      comp.toggleViewMode()
      expect(comp.viewMode()).toBe('grid')
      comp.toggleViewMode()
      expect(comp.viewMode()).toBe('table')
    })
  })

  describe('duration and block filters', () => {
    beforeEach(async () => {
      mockSvc.getAll.mockResolvedValue([TPL, TPL_2, TPL_3])
      await comp.ngOnInit()
    })

    it('filters by a duration bucket', () => {
      comp.onDurationBucketToggle('long')
      expect(comp.filteredTemplates().map((t) => t.id)).toEqual(['tpl-3'])
    })

    it('filters by a block-count bucket', () => {
      comp.onBlockBucketToggle('many')
      expect(comp.filteredTemplates().map((t) => t.id)).toEqual(['tpl-3'])
    })

    it('combines multiple buckets within the same dimension with OR', () => {
      comp.onDurationBucketToggle('medium')
      comp.onDurationBucketToggle('long')
      expect(
        comp
          .filteredTemplates()
          .map((t) => t.id)
          .sort(),
      ).toEqual(['tpl-1', 'tpl-2', 'tpl-3'].sort())
    })

    it('combines duration and block filters across dimensions with AND', () => {
      comp.onDurationBucketToggle('medium')
      comp.onBlockBucketToggle('many')
      expect(comp.filteredTemplates()).toEqual([])
    })

    it('reports hasActiveFilters and clears them', () => {
      expect(comp.hasActiveFilters()).toBe(false)
      comp.onBlockBucketToggle('many')
      expect(comp.hasActiveFilters()).toBe(true)
      comp.clearFilters()
      expect(comp.hasActiveFilters()).toBe(false)
      expect(comp.filteredTemplates().length).toBe(3)
    })
  })
})
