import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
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
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const TPL_2: PracticeTemplate = { ...TPL, id: 'tpl-2', name: 'Evening Wind-down' }

describe('TemplatesPageComponent', () => {
  let comp: TemplatesPageComponent
  let mockSvc: {
    getAll: Mock
    duplicate: Mock
    archive: Mock
  }
  let mockRouter: { navigate: Mock }

  beforeEach(() => {
    mockSvc = {
      getAll: vi.fn<() => Promise<PracticeTemplate[]>>().mockResolvedValue([TPL]),
      duplicate: vi.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
      archive: vi.fn<() => Promise<PracticeTemplate>>().mockResolvedValue(TPL),
    }
    mockRouter = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }

    TestBed.configureTestingModule({
      providers: [
        { provide: TemplateService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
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

  describe('onArchive', () => {
    it('calls archive and refreshes the list', async () => {
      await comp.onArchive('tpl-1')
      expect(mockSvc.archive).toHaveBeenCalledWith('tpl-1')
      expect(mockSvc.getAll).toHaveBeenCalled()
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
  })
})
