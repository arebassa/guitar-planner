import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryStrummingPatternsPageComponent } from './library-strumming-patterns-page.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PATTERN: StrummingPattern = {
  id: 'sp-1',
  name: 'Rock 1',
  timeSignature: '4/4',
  subdivision: 'sixteenth',
  bars: 2,
  generationMode: 'fixed',
  pattern: [],
  randomConstraints: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('LibraryStrummingPatternsPageComponent', () => {
  let comp: LibraryStrummingPatternsPageComponent
  let mockSvc: {
    getAll: jest.Mock<() => Promise<StrummingPattern[]>>
    delete: jest.Mock<() => Promise<void>>
    create: jest.Mock<() => Promise<StrummingPattern>>
  }
  let mockRouter: { navigate: jest.Mock<() => Promise<boolean>> }
  let mockConfirmSvc: { confirm: jest.Mock }
  let mockMsgSvc: { add: jest.Mock }
  let mockTranslate: { instant: jest.Mock<(k: string) => string> }

  beforeEach(() => {
    mockSvc = {
      getAll: jest.fn<() => Promise<StrummingPattern[]>>().mockResolvedValue([PATTERN]),
      delete: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
      create: jest
        .fn<() => Promise<StrummingPattern>>()
        .mockResolvedValue({ ...PATTERN, id: 'sp-2', name: 'Copia de Rock 1' }),
    }
    mockRouter = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    mockConfirmSvc = { confirm: jest.fn() }
    mockMsgSvc = { add: jest.fn() }
    mockTranslate = { instant: jest.fn<(k: string) => string>((k) => k) }

    TestBed.configureTestingModule({
      providers: [
        { provide: StrummingPatternService, useValue: mockSvc },
        { provide: Router, useValue: mockRouter },
        { provide: ConfirmationService, useValue: mockConfirmSvc },
        { provide: MessageService, useValue: mockMsgSvc },
        { provide: TranslateService, useValue: mockTranslate },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new LibraryStrummingPatternsPageComponent())
  })

  describe('ngOnInit', () => {
    it('loads all patterns from service', async () => {
      await comp.ngOnInit()
      expect(mockSvc.getAll).toHaveBeenCalled()
      expect(comp.allPatterns().length).toBe(1)
    })

    it('sets loading to false after load', async () => {
      await comp.ngOnInit()
      expect(comp.loading()).toBe(false)
    })

    it('shows error toast when getAll fails', async () => {
      mockSvc.getAll.mockRejectedValue(new Error('network'))
      await comp.ngOnInit()
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('onTimeSignatureToggle', () => {
    it('adds value to set', () => {
      comp.onTimeSignatureToggle('3/4')
      expect(comp.selectedTimeSignatures().has('3/4')).toBe(true)
    })

    it('removes value when already present', () => {
      comp.onTimeSignatureToggle('3/4')
      comp.onTimeSignatureToggle('3/4')
      expect(comp.selectedTimeSignatures().has('3/4')).toBe(false)
    })
  })

  describe('onSubdivisionToggle', () => {
    it('adds value to set', () => {
      comp.onSubdivisionToggle('eighth')
      expect(comp.selectedSubdivisions().has('eighth')).toBe(true)
    })

    it('removes value when already present', () => {
      comp.onSubdivisionToggle('eighth')
      comp.onSubdivisionToggle('eighth')
      expect(comp.selectedSubdivisions().has('eighth')).toBe(false)
    })
  })

  describe('onBarsToggle', () => {
    it('adds value to set', () => {
      comp.onBarsToggle(4)
      expect(comp.selectedBars().has(4)).toBe(true)
    })

    it('removes value when already present', () => {
      comp.onBarsToggle(4)
      comp.onBarsToggle(4)
      expect(comp.selectedBars().has(4)).toBe(false)
    })
  })

  describe('clearFilters', () => {
    it('resets all filter signals and search', () => {
      comp.onTimeSignatureToggle('4/4')
      comp.onSubdivisionToggle('sixteenth')
      comp.onBarsToggle(2)
      comp.searchQuery.set('test')

      comp.clearFilters()

      expect(comp.selectedTimeSignatures().size).toBe(0)
      expect(comp.selectedSubdivisions().size).toBe(0)
      expect(comp.selectedBars().size).toBe(0)
      expect(comp.searchQuery()).toBe('')
    })
  })

  describe('hasActiveFilters', () => {
    it('is false when no filters are active', () => {
      expect(comp.hasActiveFilters()).toBe(false)
    })

    it('is true when a time signature is selected', () => {
      comp.onTimeSignatureToggle('4/4')
      expect(comp.hasActiveFilters()).toBe(true)
    })

    it('is true when a subdivision is selected', () => {
      comp.onSubdivisionToggle('eighth')
      expect(comp.hasActiveFilters()).toBe(true)
    })

    it('is true when bars are selected', () => {
      comp.onBarsToggle(1)
      expect(comp.hasActiveFilters()).toBe(true)
    })
  })

  describe('filteredPatterns', () => {
    beforeEach(async () => {
      await comp.ngOnInit()
    })

    it('returns all patterns by default', () => {
      expect(comp.filteredPatterns().length).toBe(1)
    })

    it('filters by time signature', () => {
      comp.onTimeSignatureToggle('3/4')
      expect(comp.filteredPatterns().length).toBe(0)
    })

    it('includes patterns matching time signature', () => {
      comp.onTimeSignatureToggle('4/4')
      expect(comp.filteredPatterns().length).toBe(1)
    })

    it('filters by subdivision', () => {
      comp.onSubdivisionToggle('eighth')
      expect(comp.filteredPatterns().length).toBe(0)
    })

    it('includes patterns matching subdivision', () => {
      comp.onSubdivisionToggle('sixteenth')
      expect(comp.filteredPatterns().length).toBe(1)
    })

    it('filters by bars', () => {
      comp.onBarsToggle(4)
      expect(comp.filteredPatterns().length).toBe(0)
    })

    it('includes patterns matching bars', () => {
      comp.onBarsToggle(2)
      expect(comp.filteredPatterns().length).toBe(1)
    })

    it('filters by search query', () => {
      comp.searchQuery.set('xyz-not-found')
      expect(comp.filteredPatterns().length).toBe(0)
    })

    it('returns pattern when name matches search', () => {
      comp.searchQuery.set('rock')
      expect(comp.filteredPatterns().length).toBe(1)
    })

    it('applies AND logic across filters', () => {
      comp.onTimeSignatureToggle('4/4')
      comp.onSubdivisionToggle('eighth')
      expect(comp.filteredPatterns().length).toBe(0)
    })
  })

  describe('onDuplicate', () => {
    it('calls create with prefixed name', async () => {
      await comp.onDuplicate(PATTERN)
      expect(mockSvc.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: expect.stringContaining('Rock 1') }),
      )
    })

    it('reloads patterns after duplicate', async () => {
      mockSvc.getAll.mockClear()
      await comp.onDuplicate(PATTERN)
      expect(mockSvc.getAll).toHaveBeenCalled()
    })

    it('navigates to edit form of the copy', async () => {
      await comp.onDuplicate(PATTERN)
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        '/library/strumming-patterns',
        'sp-2',
        'edit',
      ])
    })

    it('shows error toast when create fails', async () => {
      mockSvc.create.mockRejectedValue(new Error('fail'))
      await comp.onDuplicate(PATTERN)
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })

  describe('confirmDelete', () => {
    it('delegates to confirmationService.confirm', () => {
      comp.confirmDelete(PATTERN)
      expect(mockConfirmSvc.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ accept: expect.any(Function) }),
      )
    })

    it('calls service.delete on accept', async () => {
      mockSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockSvc.delete).toHaveBeenCalledWith('sp-1')
    })

    it('reloads patterns after deletion', async () => {
      mockSvc.getAll.mockResolvedValue([])
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockSvc.getAll).toHaveBeenCalled()
    })

    it('shows error toast when delete fails', async () => {
      mockSvc.delete.mockRejectedValue(new Error('delete error'))
      let acceptPromise: Promise<void>
      mockConfirmSvc.confirm.mockImplementation(({ accept }: any) => {
        acceptPromise = accept()
      })
      comp.confirmDelete(PATTERN)
      await acceptPromise!
      expect(mockMsgSvc.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    })
  })
})
