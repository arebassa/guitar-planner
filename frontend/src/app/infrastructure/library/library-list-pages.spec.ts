import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TranslateService } from '@ngx-translate/core'
import { LibraryBooksPageComponent } from './library-books-page.component'
import { LibraryScalesPageComponent } from './library-scales-page.component'
import { LibraryScaleTypesPageComponent } from './library-scale-types-page.component'
import { LibraryChecklistTemplatesPageComponent } from './library-checklist-templates-page.component'
import { LibrarySweepDrillsPageComponent } from './library-sweep-drills-page.component'
import { LibraryFretboardDrillsPageComponent } from './library-fretboard-drills-page.component'
import { LibraryDegreesDrillsPageComponent } from './library-degrees-drills-page.component'
import { LibrarySpiderwalkDrillsPageComponent } from './library-spiderwalk-drills-page.component'
import { BookService } from '../../application/book.service'
import { CategoryService } from '../../application/category.service'
import { ScaleService } from '../../application/scale.service'
import { ScaleTypeService } from '../../application/scale-type.service'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import { SweepDrillService } from '../../application/sweep-drill.service'
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { SpiderwalkDrillService } from '../../application/spiderwalk-drill.service'
import type { Book } from '../../domain/book'
import type { CategoryTreeNode } from '../../domain/category'
import type { Scale, ScaleTypeWithCount } from '../../domain/scale'
import type { ChecklistTemplate } from '../../domain/checklist-template'
import type { SweepDrill } from '../../domain/sweep-drill'
import type { FretboardDrill } from '../../domain/fretboard-drill'
import type { DegreesDrill } from '../../domain/degrees-drill'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'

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
  timer: { mode: 'beat_pulse', bpm: 80 },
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

const SPIDERWALK: SpiderwalkDrill = {
  id: 'sw-1',
  name: 'Chromatic 1-4',
  steps: [
    { finger: 1, fret: 1, string: 6, technique: 'free_picking' },
    { finger: 2, fret: 2, string: 5, technique: 'hammer_on' },
  ],
  createdAt: '2026-07-16T00:00:00.000Z',
}

describe('library list pages', () => {
  let router: { navigate: Mock<() => Promise<boolean>> }
  let message: { add: Mock }
  let confirm: { confirm: Mock }
  let bookService: {
    getAll: Mock<() => Promise<Book[]>>
    create: Mock<() => Promise<Book>>
    delete: Mock<() => Promise<void>>
  }
  let categoryService: { getAll: Mock<() => Promise<CategoryTreeNode[]>> }
  let scaleService: {
    getAll: Mock<() => Promise<Scale[]>>
    create: Mock<() => Promise<Scale>>
    addFingering: Mock<() => Promise<unknown>>
    delete: Mock<() => Promise<void>>
  }
  let scaleTypeService: {
    getAll: Mock<() => Promise<ScaleTypeWithCount[]>>
    delete: Mock<() => Promise<{ affectedScales: number }>>
  }
  let checklistService: {
    getAll: Mock<() => Promise<ChecklistTemplate[]>>
    getTags: Mock<() => Promise<string[]>>
    create: Mock<() => Promise<ChecklistTemplate>>
    delete: Mock<() => Promise<void>>
  }
  let sweepService: {
    getAll: Mock<() => Promise<SweepDrill[]>>
    delete: Mock<() => Promise<void>>
  }
  let fretboardService: {
    getAll: Mock<() => Promise<FretboardDrill[]>>
    delete: Mock<() => Promise<void>>
  }
  let degreesService: {
    getAll: Mock<() => Promise<DegreesDrill[]>>
    delete: Mock<() => Promise<void>>
  }
  let spiderwalkService: {
    getAll: Mock<() => Promise<SpiderwalkDrill[]>>
    create: Mock<() => Promise<SpiderwalkDrill>>
    delete: Mock<() => Promise<void>>
  }

  beforeEach(() => {
    router = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    message = { add: vi.fn() }
    confirm = { confirm: vi.fn() }
    bookService = {
      getAll: vi.fn<() => Promise<Book[]>>().mockResolvedValue([BOOK]),
      create: vi.fn<() => Promise<Book>>().mockResolvedValue({ ...BOOK, id: 'book-copy' }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    categoryService = {
      getAll: vi.fn<() => Promise<CategoryTreeNode[]>>().mockResolvedValue([CAT]),
    }
    scaleService = {
      getAll: vi.fn<() => Promise<Scale[]>>().mockResolvedValue([SCALE]),
      create: vi.fn<() => Promise<Scale>>().mockResolvedValue({ ...SCALE, id: 'scale-copy' }),
      addFingering: vi.fn<() => Promise<unknown>>().mockResolvedValue({}),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    scaleTypeService = {
      getAll: vi.fn<() => Promise<ScaleTypeWithCount[]>>().mockResolvedValue([SCALE_TYPE]),
      delete: vi.fn<() => Promise<{ affectedScales: number }>>().mockResolvedValue({
        affectedScales: 0,
      }),
    }
    checklistService = {
      getAll: vi.fn<() => Promise<ChecklistTemplate[]>>().mockResolvedValue([CHECKLIST]),
      getTags: vi.fn<() => Promise<string[]>>().mockResolvedValue(['warmup', 'hands']),
      create: vi
        .fn<() => Promise<ChecklistTemplate>>()
        .mockResolvedValue({ ...CHECKLIST, id: 'check-copy' }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    sweepService = {
      getAll: vi.fn<() => Promise<SweepDrill[]>>().mockResolvedValue([SWEEP]),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    fretboardService = {
      getAll: vi.fn<() => Promise<FretboardDrill[]>>().mockResolvedValue([FRETBOARD]),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    degreesService = {
      getAll: vi.fn<() => Promise<DegreesDrill[]>>().mockResolvedValue([DEGREES]),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }
    spiderwalkService = {
      getAll: vi.fn<() => Promise<SpiderwalkDrill[]>>().mockResolvedValue([SPIDERWALK]),
      create: vi
        .fn<() => Promise<SpiderwalkDrill>>()
        .mockResolvedValue({ ...SPIDERWALK, id: 'sw-copy' }),
      delete: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    }

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: MessageService, useValue: message },
        { provide: ConfirmationService, useValue: confirm },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(key: string) => string>((key) => key) },
        },
        { provide: BookService, useValue: bookService },
        { provide: CategoryService, useValue: categoryService },
        { provide: ScaleService, useValue: scaleService },
        { provide: ScaleTypeService, useValue: scaleTypeService },
        { provide: ChecklistTemplateService, useValue: checklistService },
        { provide: SweepDrillService, useValue: sweepService },
        { provide: FretboardDrillService, useValue: fretboardService },
        { provide: DegreesDrillService, useValue: degreesService },
        { provide: SpiderwalkDrillService, useValue: spiderwalkService },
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

  it('shows a blocked-delete error when a book is referenced by exercises', async () => {
    bookService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 3 } }),
    )
    const comp = createComponent(LibraryBooksPageComponent)
    comp.confirmDelete(BOOK)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'library.book.delete_blocked' }),
    )
  })

  it('duplicates books and opens the copy for editing', async () => {
    const comp = createComponent(LibraryBooksPageComponent)

    await comp.duplicateBook(BOOK)

    expect(bookService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'library.book.duplicate_prefix Modern Method',
        categoryIds: ['cat-1'],
      }),
    )
    expect(router.navigate).toHaveBeenCalledWith(['/library/books', 'book-copy', 'edit'])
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

  it('deletes scales after confirmation', async () => {
    const comp = createComponent(LibraryScalesPageComponent)
    comp.confirmDelete(SCALE)

    await acceptLastConfirmation()

    expect(scaleService.delete).toHaveBeenCalledWith('scale-1')
  })

  it('duplicates scales onto the next unused root of the same type', async () => {
    const comp = createComponent(LibraryScalesPageComponent)

    await comp.duplicateScale(SCALE)

    // SCALE.root is 'C', so the next available root for the same scale type is 'C#'.
    expect(scaleService.getAll).toHaveBeenCalledWith({ scaleTypeId: ['type-1'] })
    expect(scaleService.create).toHaveBeenCalledWith({ root: 'C#', scaleTypeId: 'type-1' })
    expect(scaleService.addFingering).not.toHaveBeenCalled()
    expect(router.navigate).toHaveBeenCalledWith(['/library/scales', 'scale-copy', 'edit'])
  })

  it('shows an error when every root is already used for the scale type', async () => {
    const comp = createComponent(LibraryScalesPageComponent)
    const allRoots = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
    scaleService.getAll.mockResolvedValueOnce(
      allRoots.map((root) => ({ ...SCALE, root })) as unknown as Scale[],
    )

    await comp.duplicateScale(SCALE)

    expect(scaleService.create).not.toHaveBeenCalled()
    expect(message.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('shows a blocked-delete error when a scale is referenced by exercises', async () => {
    scaleService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 2 } }),
    )
    const comp = createComponent(LibraryScalesPageComponent)
    comp.confirmDelete(SCALE)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'library.scale.delete_blocked' }),
    )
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

  it('views and duplicates checklist templates', async () => {
    const comp = createComponent(LibraryChecklistTemplatesPageComponent)

    comp.viewTemplate(CHECKLIST)
    await comp.duplicateTemplate(CHECKLIST)

    expect(router.navigate).toHaveBeenCalledWith(['/library/checklist-templates', 'check-1'])
    expect(checklistService.create).toHaveBeenCalledWith({
      name: 'library.checklist_template.duplicate_prefix Warmup checklist',
      description: '<p>Hands</p>',
      tags: ['warmup', 'hands'],
      items: ['Tune', 'Stretch'],
    })
    expect(router.navigate).toHaveBeenCalledWith([
      '/library/checklist-templates',
      'check-copy',
      'edit',
    ])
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

  it('shows a blocked-delete error when a sweep drill is referenced by exercises', async () => {
    sweepService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 1 } }),
    )
    const comp = createComponent(LibrarySweepDrillsPageComponent)
    comp.confirmDelete(SWEEP)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'library.sweep_drill.delete_blocked' }),
    )
  })

  it('loads and filters fretboard drills by search and timer mode', async () => {
    const comp = createComponent(LibraryFretboardDrillsPageComponent)

    await comp.ngOnInit()
    comp.onSearch('natural')
    comp.toggleTimerMode('beat_pulse')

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

  it('deletes fretboard drills after confirmation', async () => {
    const comp = createComponent(LibraryFretboardDrillsPageComponent)
    comp.confirmDelete(FRETBOARD)

    await acceptLastConfirmation()

    expect(fretboardService.delete).toHaveBeenCalledWith('fretboard-1')
  })

  it('shows a blocked-delete error when a fretboard drill is referenced by exercises', async () => {
    fretboardService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 1 } }),
    )
    const comp = createComponent(LibraryFretboardDrillsPageComponent)
    comp.confirmDelete(FRETBOARD)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'library.fretboard_drill.delete_blocked',
      }),
    )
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

  it('shows a blocked-delete error when a degrees drill is referenced by exercises', async () => {
    degreesService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 1 } }),
    )
    const comp = createComponent(LibraryDegreesDrillsPageComponent)
    comp.confirmDelete(DEGREES)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'library.degrees_drill.delete_blocked',
      }),
    )
  })

  it('loads and filters spiderwalk drills by fret range and string count', async () => {
    const comp = createComponent(LibrarySpiderwalkDrillsPageComponent)

    comp.ngOnInit()
    await Promise.resolve()

    expect(comp.filteredDrills()).toEqual([SPIDERWALK])
    expect(comp.fretRangeLabel(SPIDERWALK)).toBe('1–2')
    expect(comp.stringCountLabel(SPIDERWALK)).toContain('2')
    expect(comp.stepCountLabel(SPIDERWALK)).toContain('2')

    comp.toggleFretBucket('mid')
    expect(comp.hasActiveFilters()).toBe(true)
    expect(comp.filteredDrills()).toEqual([])

    comp.toggleFretBucket('mid')
    comp.toggleStringBucket('34')
    expect(comp.filteredDrills()).toEqual([])

    comp.clearFilters()
    expect(comp.hasActiveFilters()).toBe(false)
    expect(comp.filteredDrills()).toEqual([SPIDERWALK])
  })

  it('navigates to view/edit spiderwalk drills', async () => {
    const comp = createComponent(LibrarySpiderwalkDrillsPageComponent)

    comp.viewDrill(SPIDERWALK)
    comp.editDrill(SPIDERWALK)

    expect(router.navigate).toHaveBeenCalledWith(['/library/spiderwalk-drills', 'sw-1'])
    expect(router.navigate).toHaveBeenCalledWith(['/library/spiderwalk-drills', 'sw-1', 'edit'])
  })

  it('duplicates spiderwalk drills and opens the copy for editing', async () => {
    const comp = createComponent(LibrarySpiderwalkDrillsPageComponent)

    await comp.duplicateDrill(SPIDERWALK)

    expect(spiderwalkService.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'library.spiderwalk_drill.duplicate_prefix Chromatic 1-4' }),
    )
    expect(router.navigate).toHaveBeenCalledWith(['/library/spiderwalk-drills', 'sw-copy', 'edit'])
  })

  it('deletes spiderwalk drills after confirmation', async () => {
    const comp = createComponent(LibrarySpiderwalkDrillsPageComponent)
    comp.confirmDelete(SPIDERWALK)

    await acceptLastConfirmation()

    expect(spiderwalkService.delete).toHaveBeenCalledWith('sw-1')
  })

  it('shows a blocked-delete error when a spiderwalk drill is referenced by exercises', async () => {
    spiderwalkService.delete.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 409, error: { error: 'in use', affectedExercises: 1 } }),
    )
    const comp = createComponent(LibrarySpiderwalkDrillsPageComponent)
    comp.confirmDelete(SPIDERWALK)

    await acceptLastConfirmation()

    expect(message.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'library.spiderwalk_drill.delete_blocked',
      }),
    )
  })
})
