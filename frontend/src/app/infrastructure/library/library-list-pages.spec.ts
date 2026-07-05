import { jest } from '@jest/globals'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryBooksPageComponent } from './library-books-page.component'
import { LibraryScalesPageComponent } from './library-scales-page.component'
import { LibraryScaleTypesPageComponent } from './library-scale-types-page.component'
import { LibraryChecklistTemplatesPageComponent } from './library-checklist-templates-page.component'
import { LibrarySweepDrillsPageComponent } from './library-sweep-drills-page.component'
import { LibraryFretboardDrillsPageComponent } from './library-fretboard-drills-page.component'
import { LibraryDegreesDrillsPageComponent } from './library-degrees-drills-page.component'
import { BookService } from '../../application/book.service'
import { CategoryService } from '../../application/category.service'
import { ScaleService } from '../../application/scale.service'
import { ScaleTypeService } from '../../application/scale-type.service'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import { SweepDrillService } from '../../application/sweep-drill.service'
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import type { Book } from '../../domain/book'
import type { CategoryTreeNode } from '../../domain/category'
import type { Scale, ScaleTypeWithCount } from '../../domain/scale'
import type { ChecklistTemplate } from '../../domain/checklist-template'
import type { SweepDrill } from '../../domain/sweep-drill'
import type { FretboardDrill } from '../../domain/fretboard-drill'
import type { DegreesDrill } from '../../domain/degrees-drill'

const CAT: CategoryTreeNode = {
  id: 'cat-1',
  name: 'Books',
  type: 'exercise',
  parentId: null,
  archived: false,
  exerciseCount: 0,
  children: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const BOOK: Book = {
  id: 'book-1',
  title: 'Modern Method',
  author: 'Leavitt',
  publisher: null,
  year: 1966,
  edition: null,
  isbn: null,
  url: null,
  notes: null,
  coverImagePath: null,
  coverUrl: null,
  categoryIds: ['cat-1'],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const SCALE_TYPE: ScaleTypeWithCount = {
  id: 'type-1',
  name: 'Major',
  intervals: [0, 2, 4, 5, 7, 9, 11],
  scaleCount: 0,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'type-1',
  scaleType: SCALE_TYPE,
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const CHECKLIST: ChecklistTemplate = {
  id: 'check-1',
  name: 'Warmup checklist',
  description: '<p>Hands</p>',
  tags: ['warmup', 'hands'],
  items: ['Tune', 'Stretch'],
}

const SWEEP: SweepDrill = {
  id: 'sweep-1',
  name: 'Open sweep',
  allowedNotes: ['C'],
  strings: [1, 2],
  fretFrom: 1,
  fretTo: 12,
  timer: { mode: 'countdown', seconds: 60 },
  noteCount: null,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const FRETBOARD: FretboardDrill = {
  id: 'fretboard-1',
  name: 'Natural notes',
  fretFrom: 1,
  fretTo: 12,
  strings: [1, 2, 3],
  allowedNotes: ['C', 'D'],
  noteCount: 20,
  timer: { mode: 'metronome', bpm: 80 },
  answerMode: { mode: 'pool_only' },
  onWrongAnswer: 'manual_advance',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const DEGREES: DegreesDrill = {
  id: 'degrees-1',
  name: 'Triads',
  scaleId: 'scale-1',
  selectedDegrees: [0, 3, 4],
  sequenceLength: 4,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

describe('library list pages', () => {
  let router: { navigate: jest.Mock<() => Promise<boolean>> }
  let message: { add: jest.Mock }
  let confirm: { confirm: jest.Mock }
  let bookService: {
    getAll: jest.Mock<() => Promise<Book[]>>
    delete: jest.Mock<() => Promise<{ referencingExercises: number }>>
  }
  let categoryService: { getAll: jest.Mock<() => Promise<CategoryTreeNode[]>> }
  let scaleService: {
    getAll: jest.Mock<() => Promise<Scale[]>>
    delete: jest.Mock<() => Promise<{ affectedExercises: number }>>
  }
  let scaleTypeService: {
    getAll: jest.Mock<() => Promise<ScaleTypeWithCount[]>>
    delete: jest.Mock<() => Promise<{ affectedScales: number }>>
  }
  let checklistService: {
    getAll: jest.Mock<() => Promise<ChecklistTemplate[]>>
    getTags: jest.Mock<() => Promise<string[]>>
    delete: jest.Mock<() => Promise<void>>
  }
  let sweepService: {
    getAll: jest.Mock<() => Promise<SweepDrill[]>>
    delete: jest.Mock<() => Promise<{ affectedExercises: number }>>
  }
  let fretboardService: {
    getAll: jest.Mock<() => Promise<FretboardDrill[]>>
    delete: jest.Mock<() => Promise<{ affectedExercises: number }>>
  }
  let degreesService: {
    getAll: jest.Mock<() => Promise<DegreesDrill[]>>
    delete: jest.Mock<() => Promise<{ affectedExercises: number }>>
  }

  beforeEach(() => {
    router = { navigate: jest.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    message = { add: jest.fn() }
    confirm = { confirm: jest.fn() }
    bookService = {
      getAll: jest.fn<() => Promise<Book[]>>().mockResolvedValue([BOOK]),
      delete: jest.fn<() => Promise<{ referencingExercises: number }>>().mockResolvedValue({
        referencingExercises: 0,
      }),
    }
    categoryService = {
      getAll: jest.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT]),
    }
    scaleService = {
      getAll: jest.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]),
      delete: jest.fn<() => Promise<{ affectedExercises: number }>>().mockResolvedValue({
        affectedExercises: 2,
      }),
    }
    scaleTypeService = {
      getAll: jest.fn<() => Promise<ScaleTypeWithCount[]>>().mockResolvedValue([SCALE_TYPE]),
      delete: jest.fn<() => Promise<{ affectedScales: number }>>().mockResolvedValue({
        affectedScales: 0,
      }),
    }
    checklistService = {
      getAll: jest.fn<() => Promise<ChecklistTemplate[]>>().mockResolvedValue([CHECKLIST]),
      getTags: jest.fn<() => Promise<string[]>>().mockResolvedValue(['warmup', 'hands']),
      delete: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    sweepService = {
      getAll: jest.fn<() => Promise<SweepDrill[]>>().mockResolvedValue([SWEEP]),
      delete: jest.fn<() => Promise<{ affectedExercises: number }>>().mockResolvedValue({
        affectedExercises: 0,
      }),
    }
    fretboardService = {
      getAll: jest.fn<() => Promise<FretboardDrill[]>>().mockResolvedValue([FRETBOARD]),
      delete: jest.fn<() => Promise<{ affectedExercises: number }>>().mockResolvedValue({
        affectedExercises: 1,
      }),
    }
    degreesService = {
      getAll: jest.fn<() => Promise<DegreesDrill[]>>().mockResolvedValue([DEGREES]),
      delete: jest.fn<() => Promise<{ affectedExercises: number }>>().mockResolvedValue({
        affectedExercises: 0,
      }),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: MessageService, useValue: message },
        { provide: ConfirmationService, useValue: confirm },
        {
          provide: TranslateService,
          useValue: { instant: jest.fn<(key: string) => string>((key) => key) },
        },
        { provide: BookService, useValue: bookService },
        { provide: CategoryService, useValue: categoryService },
        { provide: ScaleService, useValue: scaleService },
        { provide: ScaleTypeService, useValue: scaleTypeService },
        { provide: ChecklistTemplateService, useValue: checklistService },
        { provide: SweepDrillService, useValue: sweepService },
        { provide: FretboardDrillService, useValue: fretboardService },
        { provide: DegreesDrillService, useValue: degreesService },
      ],
    })
  })

  function createComponent<T>(ctor: new () => T): T {
    const env = TestBed.inject(EnvironmentInjector)
    return runInInjectionContext(env, () => new ctor())
  }

  async function acceptLastConfirmation(): Promise<void> {
    const cfg = confirm.confirm.mock.calls.at(-1)?.[0] as { accept: () => Promise<void> }
    await cfg.accept()
  }

  it('loads books, categories and filters by query/category', async () => {
    const comp = createComponent(LibraryBooksPageComponent)

    await comp.ngOnInit()
    comp.selectCategory('cat-1')
    comp.toggleCategoryExpand('cat-1')

    expect(bookService.getAll).toHaveBeenCalledWith(undefined, undefined)
    expect(bookService.getAll).toHaveBeenCalledWith(undefined, ['cat-1'])
    expect(comp.books()).toEqual([BOOK])
    expect(comp.categoryTree()).toEqual([CAT])
    expect(comp.bookMeta(BOOK)).toBe('Leavitt · 1966')
    expect(comp.bookCategoryNames(BOOK)).toEqual(['Books'])
    expect(comp.categoryExpanded().has('cat-1')).toBe(true)
    expect(comp.hasActiveFilters()).toBe(true)

    comp.clearFilters()
    expect(comp.selectedCategoryId()).toBeNull()
  })

  it('navigates to book details and deletes books after confirmation', async () => {
    const comp = createComponent(LibraryBooksPageComponent)
    comp.viewDetail(BOOK)
    comp.confirmDelete(BOOK)

    await acceptLastConfirmation()

    expect(router.navigate).toHaveBeenCalledWith(['/library/books', 'book-1'])
    expect(bookService.delete).toHaveBeenCalledWith('book-1')
    expect(bookService.getAll).toHaveBeenCalled()
  })

  it('loads scales and sends selected filters to the service', async () => {
    const comp = createComponent(LibraryScalesPageComponent)

    await comp.ngOnInit()
    comp.searchQuery = 'major'
    comp.toggleRoot('C')
    comp.toggleType('type-1')

    expect(scaleTypeService.getAll).toHaveBeenCalled()
    expect(scaleService.getAll).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'major', root: ['C'], scaleTypeId: ['type-1'] }),
    )
    expect(comp.hasFilters()).toBe(true)
    expect(comp.scales()).toEqual([SCALE])
  })

  it('deletes scales and shows affected-exercise warning', async () => {
    const comp = createComponent(LibraryScalesPageComponent)
    comp.confirmDelete(SCALE)

    await acceptLastConfirmation()

    expect(scaleService.delete).toHaveBeenCalledWith('scale-1')
    expect(message.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }))
  })

  it('loads scale types and blocks delete when scales depend on them', async () => {
    const comp = createComponent(LibraryScaleTypesPageComponent)

    await comp.ngOnInit()
    expect(comp.scaleTypes()).toEqual([SCALE_TYPE])
    expect(comp.intervalLabels([0, 4, 7])).toEqual(['1', '3', '5'])

    comp.confirmDelete({ ...SCALE_TYPE, scaleCount: 2 })
    expect(confirm.confirm).not.toHaveBeenCalled()

    comp.confirmDelete(SCALE_TYPE)
    await acceptLastConfirmation()
    expect(scaleTypeService.delete).toHaveBeenCalledWith('type-1')
  })

  it('loads checklist templates and filters by name and tags', async () => {
    const comp = createComponent(LibraryChecklistTemplatesPageComponent)

    await comp.ngOnInit()
    comp.searchQuery.set('warmup')
    comp.toggleTag('hands')

    expect(checklistService.getAll).toHaveBeenCalled()
    expect(checklistService.getTags).toHaveBeenCalled()
    expect(comp.filteredTemplates()).toEqual([CHECKLIST])
    expect(comp.hasActiveFilters()).toBe(true)
    expect(comp.stripHtml('<p>Hello <strong>world</strong></p>')).toBe('Hello world')

    comp.clearFilters()
    expect(comp.selectedTags().size).toBe(0)
  })

  it('deletes checklist templates after confirmation', async () => {
    const comp = createComponent(LibraryChecklistTemplatesPageComponent)

    comp.confirmDelete(CHECKLIST)
    await acceptLastConfirmation()

    expect(checklistService.delete).toHaveBeenCalledWith('check-1')
    expect(checklistService.getAll).toHaveBeenCalled()
  })

  it('loads and filters sweep drills by timer mode', async () => {
    const comp = createComponent(LibrarySweepDrillsPageComponent)

    await comp.ngOnInit()
    comp.searchQuery.set('open')
    comp.toggleTimerMode('countdown')

    expect(comp.filteredDrills()).toEqual([SWEEP])
    expect(comp.hasActiveFilters()).toBe(true)
    expect(comp.fretRangeLabel(SWEEP)).toBe('1–12')
    expect(comp.stringsLabel(SWEEP)).toContain('2')
    expect(comp.noteCountLabel(SWEEP)).toBe('library.sweep_drill.open_session')

    comp.editDrill(SWEEP)
    expect(router.navigate).toHaveBeenCalledWith(['/library/sweep-drills', 'sweep-1', 'edit'])
  })

  it('deletes sweep drills after confirmation', async () => {
    const comp = createComponent(LibrarySweepDrillsPageComponent)
    comp.confirmDelete(SWEEP)

    await acceptLastConfirmation()

    expect(sweepService.delete).toHaveBeenCalledWith('sweep-1')
    expect(sweepService.getAll).toHaveBeenCalled()
  })

  it('loads and filters fretboard drills by search and timer mode', async () => {
    const comp = createComponent(LibraryFretboardDrillsPageComponent)

    await comp.ngOnInit()
    comp.onSearch('natural')
    comp.toggleTimerMode('metronome')

    expect(comp.filteredDrills()).toEqual([FRETBOARD])
    expect(comp.hasActiveFilters()).toBe(true)
    expect(comp.fretRangeLabel(FRETBOARD)).toBe('1–12')
    expect(comp.stringsLabel(FRETBOARD)).toContain('3')

    comp.editDrill(FRETBOARD)
    expect(router.navigate).toHaveBeenCalledWith([
      '/library/fretboard-drills',
      'fretboard-1',
      'edit',
    ])
  })

  it('deletes fretboard drills and shows affected-exercise warning', async () => {
    const comp = createComponent(LibraryFretboardDrillsPageComponent)
    comp.confirmDelete(FRETBOARD)

    await acceptLastConfirmation()

    expect(fretboardService.delete).toHaveBeenCalledWith('fretboard-1')
    expect(message.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }))
  })

  it('loads and filters degree drills while resolving scale names', async () => {
    const comp = createComponent(LibraryDegreesDrillsPageComponent)

    comp.ngOnInit()
    await Promise.resolve()
    comp.searchQuery.set('triads')
    comp.toggleAdvanceMode('manual')

    expect(degreesService.getAll).toHaveBeenCalled()
    expect(scaleService.getAll).toHaveBeenCalled()
    expect(comp.filteredDrills()).toEqual([DEGREES])
    expect(comp.scaleNameById().get('scale-1')).toBe('C Major')

    comp.editDrill(DEGREES)
    expect(router.navigate).toHaveBeenCalledWith(['/library/degrees-drills', 'degrees-1', 'edit'])
  })

  it('deletes degree drills after confirmation', async () => {
    const comp = createComponent(LibraryDegreesDrillsPageComponent)
    comp.confirmDelete(DEGREES)

    await acceptLastConfirmation()

    expect(degreesService.delete).toHaveBeenCalledWith('degrees-1')
  })
})
