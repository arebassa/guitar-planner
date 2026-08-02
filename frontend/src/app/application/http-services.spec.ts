import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ActivePracticeService } from './active-practice.service'
import { AttachmentService } from './attachment.service'
import { BookReferenceService } from './book-reference.service'
import { BookService } from './book.service'
import { CatalogService } from './catalog.service'
import { CategoryService } from './category.service'
import { ChecklistTemplateService } from './checklist-template.service'
import { ChordFingeringService } from './chord-fingering.service'
import { ChordProgressionService } from './chord-progression.service'
import { ChordService } from './chord.service'
import { DashboardService } from './dashboard.service'
import { DegreesDrillService } from './degrees-drill.service'
import { ExerciseService } from './exercise.service'
import { FretboardDrillService } from './fretboard-drill.service'
import { PracticeService } from './practice.service'
import { ScaleService } from './scale.service'
import { ScaleTypeService } from './scale-type.service'
import { StrummingPatternService } from './strumming-pattern.service'
import { SweepDrillService } from './sweep-drill.service'
import { TemplateService } from './template.service'
import { TipService } from './tip.service'
import { UserSettingsService } from './user-settings.service'
import { VariationService } from './variation.service'

describe('application HTTP services', () => {
  let http: HttpTestingController

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    http = TestBed.inject(HttpTestingController)
  })

  afterEach(() => http.verify())

  function flush<T>(
    promise: Promise<T>,
    method: string,
    url: string,
    body: object | unknown[] | string | number | boolean | null = {},
  ) {
    const req = http.expectOne(url)
    expect(req.request.method).toBe(method)
    req.flush(body)
    return promise
  }

  it('keeps the active practice in memory', () => {
    const service = TestBed.inject(ActivePracticeService)
    const practice = { id: 'practice-1' }

    service.start(practice as never)
    expect(service.practice()).toBe(practice)

    service.end()
    expect(service.practice()).toBeNull()
  })

  it('calls exercise endpoints with filters and mutation bodies', async () => {
    const service = TestBed.inject(ExerciseService)
    await flush(
      service.getAll({ categoryId: 'cat-1', archived: false, favorite: true }),
      'GET',
      '/exercises?categoryId=cat-1&archived=false&favorite=true',
      [],
    )
    await flush(service.getOne('exercise-1'), 'GET', '/exercises/exercise-1')
    await flush(
      service.create({ name: 'Alt picking', difficulty: 2, categoryIds: [] }),
      'POST',
      '/exercises',
    )
    await flush(
      service.update('exercise-1', { name: 'New name' }),
      'PATCH',
      '/exercises/exercise-1',
    )
    await flush(service.archive('exercise-1'), 'POST', '/exercises/exercise-1/archive')
    await flush(service.duplicate('exercise-1'), 'POST', '/exercises/exercise-1/duplicate')
  })

  it('calls practice endpoints for generation, execution, scheduling and cleanup', async () => {
    const service = TestBed.inject(PracticeService)

    await flush(
      service.generate('template-1', 3),
      'POST',
      '/templates/template-1/practices?count=3',
      [],
    )
    await flush(service.getPending(), 'GET', '/practices', [])
    await flush(
      service.getHistory(2, 15),
      'GET',
      '/practices?status=completed,partially_completed&page=2&pageSize=15',
    )
    await flush(service.getById('practice-1'), 'GET', '/practices/practice-1')
    await flush(service.discard('practice-1'), 'DELETE', '/practices/practice-1', null)
    await flush(service.regenerate('practice-1'), 'POST', '/practices/practice-1/regenerate')
    await flush(service.start('practice-1'), 'POST', '/practices/practice-1/start')
    await flush(service.pause('practice-1'), 'POST', '/practices/practice-1/pause', null)
    await flush(service.resume('practice-1'), 'POST', '/practices/practice-1/resume', null)
    await flush(
      service.execute('practice-1', 'pex-1', { rating: 4, notes: 'solid' }),
      'POST',
      '/practices/practice-1/planned-exercises/pex-1/execute',
    )
    await flush(
      service.skip('practice-1', 'pex-1'),
      'POST',
      '/practices/practice-1/planned-exercises/pex-1/skip',
    )
    await flush(
      service.complete('practice-1', { overallRating: 4 }),
      'POST',
      '/practices/practice-1/complete',
    )
    await flush(
      service.endRest('practice-1', true),
      'POST',
      '/practices/practice-1/rest/end?skipped=true',
      null,
    )
    await flush(service.getByDate('2026-07-05'), 'GET', '/practices?date=2026-07-05', [])
    await flush(service.getUnscheduled(), 'GET', '/practices?scheduledDate=none', [])
    await flush(service.getLabels(), 'GET', '/practices/labels', [])
    await flush(
      service.schedule('practice-1', '2026-07-06', 'morning'),
      'PATCH',
      '/practices/practice-1',
    )
    await flush(
      service.bulkGenerate([{ date: '2026-07-06', templateId: 'template-1', label: 'morning' }]),
      'POST',
      '/practices/bulk-generate',
      [],
    )
    await flush(
      service.countPendingByRange('2026-07-01', '2026-07-31', [1, 3, 5]),
      'GET',
      '/practices/pending/count?from=2026-07-01&to=2026-07-31&weekdays=1%2C3%2C5',
      { count: 2 },
    )
    await flush(
      service.discardPendingByRange('2026-07-01', '2026-07-31', [2]),
      'DELETE',
      '/practices/pending?from=2026-07-01&to=2026-07-31&weekdays=2',
      null,
    )
  })

  it('calls template, category, tip, dashboard and settings endpoints', async () => {
    await flush(TestBed.inject(TemplateService).getAll(true), 'GET', '/templates?archived=true', [])
    await flush(
      TestBed.inject(TemplateService).getOne('template-1'),
      'GET',
      '/templates/template-1',
    )
    await flush(
      TestBed.inject(TemplateService).create({
        name: 'Daily',
        totalDurationMinutes: 30,
        blocks: [],
      }),
      'POST',
      '/templates',
    )
    await flush(
      TestBed.inject(TemplateService).update('template-1', { name: 'Daily 2' }),
      'PATCH',
      '/templates/template-1',
    )
    await flush(
      TestBed.inject(TemplateService).archive('template-1'),
      'POST',
      '/templates/template-1/archive',
    )
    await flush(
      TestBed.inject(TemplateService).duplicate('template-1'),
      'POST',
      '/templates/template-1/duplicate',
    )
    await flush(
      TestBed.inject(TemplateService).getBlockWarnings('template-1'),
      'GET',
      '/templates/template-1/block-warnings',
      [],
    )

    await flush(
      TestBed.inject(CategoryService).getAll(true),
      'GET',
      '/categories?includeArchived=true',
      [],
    )
    await flush(
      TestBed.inject(CategoryService).create({
        name: 'Technique',
        type: 'exercise',
        parentId: null,
      }),
      'POST',
      '/categories',
    )
    await flush(
      TestBed.inject(CategoryService).update('cat-1', { name: 'Songs' }),
      'PATCH',
      '/categories/cat-1',
    )
    await flush(
      TestBed.inject(CategoryService).archive('cat-1'),
      'POST',
      '/categories/cat-1/archive',
    )

    await flush(TestBed.inject(TipService).getAll(), 'GET', '/tips', [])
    await flush(
      TestBed.inject(TipService).getNext('practice_start', 'cat-1'),
      'GET',
      '/tips/next?context=practice_start&categoryId=cat-1',
    )
    await flush(TestBed.inject(TipService).create({ content: 'Relax' }), 'POST', '/tips')
    await flush(
      TestBed.inject(TipService).update('tip-1', { active: false }),
      'PATCH',
      '/tips/tip-1',
    )
    await flush(TestBed.inject(TipService).delete('tip-1'), 'DELETE', '/tips/tip-1', null)

    await flush(TestBed.inject(DashboardService).get(), 'GET', '/dashboard')
    await flush(TestBed.inject(UserSettingsService).get(), 'GET', '/settings')
    await flush(
      TestBed.inject(UserSettingsService).updateSettingsPage({
        keybindings: { register: 'Enter' },
        instructionsGatePreference: 'respect_exercise',
        defaultMetronomePresetId: null,
        metronomeVolume: 70,
        metronomeMuted: false,
      }),
      'PATCH',
      '/settings',
    )
  })

  it('calls library entity endpoints', async () => {
    await flush(TestBed.inject(ChordService).search('C#'), 'GET', '/library/chords?q=C%23', [])
    await flush(
      TestBed.inject(ChordService).create({ name: 'Cmaj7', root: 'C', quality: 'maj7' }),
      'POST',
      '/library/chords',
    )
    await flush(
      TestBed.inject(ChordService).update('chord-1', { name: 'C7' }),
      'PUT',
      '/library/chords/chord-1',
    )
    await flush(TestBed.inject(ChordService).getById('chord-1'), 'GET', '/library/chords/chord-1')
    await flush(
      TestBed.inject(ChordService).delete('chord-1'),
      'DELETE',
      '/library/chords/chord-1',
      null,
    )
    await flush(TestBed.inject(ChordService).getTags(), 'GET', '/library/chords/tags', [])

    await flush(
      TestBed.inject(ChordProgressionService).getAll(),
      'GET',
      '/library/chord-progressions',
      [],
    )
    await flush(
      TestBed.inject(ChordProgressionService).getById('prog-1'),
      'GET',
      '/library/chord-progressions/prog-1',
    )
    await flush(
      TestBed.inject(ChordProgressionService).create({ name: 'I V vi IV', chords: [] }),
      'POST',
      '/library/chord-progressions',
    )
    await flush(
      TestBed.inject(ChordProgressionService).update('prog-1', { key: 'C' }),
      'PUT',
      '/library/chord-progressions/prog-1',
    )
    await flush(
      TestBed.inject(ChordProgressionService).delete('prog-1'),
      'DELETE',
      '/library/chord-progressions/prog-1',
      null,
    )

    await flush(
      TestBed.inject(ScaleService).getAll({ q: 'major', root: ['C'], scaleTypeId: ['type-1'] }),
      'GET',
      '/library/scales?q=major&root=C&scaleTypeId=type-1',
      [],
    )
    await flush(TestBed.inject(ScaleService).getById('scale-1'), 'GET', '/library/scales/scale-1')
    await flush(
      TestBed.inject(ScaleService).create({ root: 'C', scaleTypeId: 'type-1' }),
      'POST',
      '/library/scales',
    )
    await flush(
      TestBed.inject(ScaleService).update('scale-1', { root: 'D' }),
      'PATCH',
      '/library/scales/scale-1',
    )
    await flush(
      TestBed.inject(ScaleService).delete('scale-1'),
      'DELETE',
      '/library/scales/scale-1',
      { affectedExercises: 0 },
    )
    await flush(
      TestBed.inject(ScaleService).addFingering('scale-1', {
        label: 'Box 1',
        order: 1,
        startFret: 3,
        positions: [],
      }),
      'POST',
      '/library/scales/scale-1/fingerings',
    )
    await flush(
      TestBed.inject(ScaleService).updateFingering('scale-1', 'fingering-1', { label: 'Box 2' }),
      'PATCH',
      '/library/scales/scale-1/fingerings/fingering-1',
    )
    await flush(
      TestBed.inject(ScaleService).deleteFingering('scale-1', 'fingering-1'),
      'DELETE',
      '/library/scales/scale-1/fingerings/fingering-1',
      null,
    )
    await flush(
      TestBed.inject(ScaleService).reorderFingerings('scale-1', ['a', 'b']),
      'PATCH',
      '/library/scales/scale-1/fingerings/reorder',
      null,
    )

    await flush(
      TestBed.inject(ScaleTypeService).getAll({ q: 'pent' }),
      'GET',
      '/library/scale-types?q=pent',
      [],
    )
    await flush(
      TestBed.inject(ScaleTypeService).getById('type-1'),
      'GET',
      '/library/scale-types/type-1',
    )
    await flush(
      TestBed.inject(ScaleTypeService).create({ name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] }),
      'POST',
      '/library/scale-types',
    )
    await flush(
      TestBed.inject(ScaleTypeService).update('type-1', { name: 'Minor' }),
      'PATCH',
      '/library/scale-types/type-1',
    )
    await flush(
      TestBed.inject(ScaleTypeService).delete('type-1'),
      'DELETE',
      '/library/scale-types/type-1',
      { affectedScales: 0 },
    )
  })

  it('calls drill, book, attachment and variation endpoints', async () => {
    await flush(
      TestBed.inject(SweepDrillService).getAll('sweep'),
      'GET',
      '/library/sweep-drills?q=sweep',
      [],
    )
    await flush(
      TestBed.inject(SweepDrillService).getById('sweep-1'),
      'GET',
      '/library/sweep-drills/sweep-1',
    )
    await flush(
      TestBed.inject(SweepDrillService).create({
        name: 'Sweep',
        allowedNotes: ['C'],
        strings: [1, 2, 3],
        fretFrom: 1,
        fretTo: 12,
        timer: { mode: 'none' },
        noteCount: null,
      } as never),
      'POST',
      '/library/sweep-drills',
    )
    await flush(
      TestBed.inject(SweepDrillService).update('sweep-1', { name: 'Sweep 2' }),
      'PUT',
      '/library/sweep-drills/sweep-1',
    )
    await flush(
      TestBed.inject(SweepDrillService).delete('sweep-1'),
      'DELETE',
      '/library/sweep-drills/sweep-1',
      { affectedExercises: 0 },
    )

    await flush(
      TestBed.inject(DegreesDrillService).getAll('triads'),
      'GET',
      '/library/degrees-drills?q=triads',
      [],
    )
    await flush(
      TestBed.inject(DegreesDrillService).getById('degrees-1'),
      'GET',
      '/library/degrees-drills/degrees-1',
    )
    await flush(
      TestBed.inject(DegreesDrillService).create({
        name: 'Triads',
        scaleId: 'scale-1',
        selectedDegrees: [1, 4],
        sequenceLength: 4,
        advanceMode: 'manual',
        beatsPerChord: 4,
      } as never),
      'POST',
      '/library/degrees-drills',
    )
    await flush(
      TestBed.inject(DegreesDrillService).update('degrees-1', { name: 'Triads 2' }),
      'PUT',
      '/library/degrees-drills/degrees-1',
    )
    await flush(
      TestBed.inject(DegreesDrillService).delete('degrees-1'),
      'DELETE',
      '/library/degrees-drills/degrees-1',
      { affectedExercises: 0 },
    )

    await flush(
      TestBed.inject(FretboardDrillService).getAll('notes'),
      'GET',
      '/library/fretboard-drills?q=notes',
      [],
    )
    await flush(
      TestBed.inject(FretboardDrillService).getById('fretboard-1'),
      'GET',
      '/library/fretboard-drills/fretboard-1',
    )
    await flush(
      TestBed.inject(FretboardDrillService).getOne('fretboard-1'),
      'GET',
      '/library/fretboard-drills/fretboard-1',
    )
    await flush(
      TestBed.inject(FretboardDrillService).create({
        name: 'Notes',
        fretFrom: 1,
        fretTo: 12,
        strings: [1],
        allowedNotes: ['C'],
        noteCount: null,
        timer: { mode: 'none' },
        answerMode: 'note',
        onWrongAnswer: 'retry',
      } as never),
      'POST',
      '/library/fretboard-drills',
    )
    await flush(
      TestBed.inject(FretboardDrillService).update('fretboard-1', { name: 'Notes 2' }),
      'PATCH',
      '/library/fretboard-drills/fretboard-1',
    )
    await flush(
      TestBed.inject(FretboardDrillService).delete('fretboard-1'),
      'DELETE',
      '/library/fretboard-drills/fretboard-1',
      { affectedExercises: 0 },
    )

    await flush(
      TestBed.inject(StrummingPatternService).getAll(),
      'GET',
      '/library/strumming-patterns',
      [],
    )
    await flush(
      TestBed.inject(StrummingPatternService).getById('pattern-1'),
      'GET',
      '/library/strumming-patterns/pattern-1',
    )
    await flush(
      TestBed.inject(StrummingPatternService).create({
        name: 'Downs',
        timeSignature: '4/4',
        subdivision: 'eighth',
        bars: 1,
        generationMode: 'manual',
        pattern: [],
      }),
      'POST',
      '/library/strumming-patterns',
    )
    await flush(
      TestBed.inject(StrummingPatternService).update('pattern-1', { name: 'Updowns' }),
      'PUT',
      '/library/strumming-patterns/pattern-1',
    )
    await flush(
      TestBed.inject(StrummingPatternService).delete('pattern-1'),
      'DELETE',
      '/library/strumming-patterns/pattern-1',
      null,
    )

    await flush(
      TestBed.inject(BookService).getAll('method', ['cat-1', 'cat-2']),
      'GET',
      '/library/books?q=method&categoryIds=cat-1%2Ccat-2',
      [],
    )
    await flush(TestBed.inject(BookService).getById('book-1'), 'GET', '/library/books/book-1')
    await flush(TestBed.inject(BookService).create({ title: 'Book' }), 'POST', '/library/books')
    await flush(
      TestBed.inject(BookService).update('book-1', { title: 'Book 2' }),
      'PATCH',
      '/library/books/book-1',
    )
    await flush(TestBed.inject(BookService).delete('book-1'), 'DELETE', '/library/books/book-1', {
      referencingExercises: 0,
    })

    await flush(
      TestBed.inject(BookReferenceService).getByExercise('exercise-1'),
      'GET',
      '/exercises/exercise-1/book-references',
      [],
    )
    await flush(
      TestBed.inject(BookReferenceService).getByBook('book-1'),
      'GET',
      '/library/books/book-1/exercises',
      [],
    )
    await flush(
      TestBed.inject(BookReferenceService).create('exercise-1', { bookId: 'book-1' }),
      'POST',
      '/exercises/exercise-1/book-references',
    )
    await flush(
      TestBed.inject(BookReferenceService).update('exercise-1', 'ref-1', { pages: '12' }),
      'PATCH',
      '/exercises/exercise-1/book-references/ref-1',
    )
    await flush(
      TestBed.inject(BookReferenceService).delete('exercise-1', 'ref-1'),
      'DELETE',
      '/exercises/exercise-1/book-references/ref-1',
      null,
    )

    await flush(
      TestBed.inject(AttachmentService).getAll('exercise-1'),
      'GET',
      '/exercises/exercise-1/attachments',
      [],
    )
    await flush(
      TestBed.inject(AttachmentService).upload('exercise-1', new File(['tab'], 'tab.pdf')),
      'POST',
      '/exercises/exercise-1/attachments',
    )
    await flush(
      TestBed.inject(AttachmentService).delete('exercise-1', 'attachment-1'),
      'DELETE',
      '/exercises/exercise-1/attachments/attachment-1',
      null,
    )

    await flush(
      TestBed.inject(VariationService).getAll('exercise-1', true),
      'GET',
      '/exercises/exercise-1/variations?archived=true',
      [],
    )
    await flush(
      TestBed.inject(VariationService).create('exercise-1', { name: 'A' }),
      'POST',
      '/exercises/exercise-1/variations',
    )
    await flush(
      TestBed.inject(VariationService).update('exercise-1', 'variation-1', { name: 'B' }),
      'PATCH',
      '/exercises/exercise-1/variations/variation-1',
    )
    await flush(
      TestBed.inject(VariationService).archive('exercise-1', 'variation-1'),
      'POST',
      '/exercises/exercise-1/variations/variation-1/archive',
    )
  })

  it('calls catalog, checklist and chord fingering endpoints', async () => {
    await flush(
      TestBed.inject(CatalogService).getValues('repertoire-status'),
      'GET',
      '/catalogs/repertoire-status',
      [],
    )

    await flush(
      TestBed.inject(ChecklistTemplateService).getAll({ q: 'warmup', tag: 'hands' }),
      'GET',
      '/library/checklist-templates?q=warmup&tag=hands',
      [],
    )
    await flush(
      TestBed.inject(ChecklistTemplateService).getOne('checklist-1'),
      'GET',
      '/library/checklist-templates/checklist-1',
    )
    await flush(
      TestBed.inject(ChecklistTemplateService).getTags(),
      'GET',
      '/library/checklist-templates/tags',
      [],
    )
    await flush(
      TestBed.inject(ChecklistTemplateService).create({ name: 'Routine', items: ['Tune'] }),
      'POST',
      '/library/checklist-templates',
    )
    await flush(
      TestBed.inject(ChecklistTemplateService).update('checklist-1', { tags: ['warmup'] }),
      'PUT',
      '/library/checklist-templates/checklist-1',
    )
    await flush(
      TestBed.inject(ChecklistTemplateService).delete('checklist-1'),
      'DELETE',
      '/library/checklist-templates/checklist-1',
      null,
    )
  })

  it('calls chord fingering endpoints through fetch', async () => {
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    })
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([]),
    } as never)
    const service = TestBed.inject(ChordFingeringService)

    await expect(service.getAll('chord-1')).resolves.toEqual([])
    expect(fetchMock).toHaveBeenLastCalledWith('/library/chords/chord-1/fingerings')

    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ id: 'fingering-1' }),
    } as never)
    await service.create('chord-1', { label: 'Open', fingeringData: { strings: [] } } as never)
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/library/chords/chord-1/fingerings',
      expect.objectContaining({ method: 'POST' }),
    )

    await service.update('chord-1', 'fingering-1', { label: 'Barre' })
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/library/chords/chord-1/fingerings/fingering-1',
      expect.objectContaining({ method: 'PATCH' }),
    )

    fetchMock.mockResolvedValue({ ok: true } as never)
    await service.delete('chord-1', 'fingering-1')
    expect(fetchMock).toHaveBeenLastCalledWith('/library/chords/chord-1/fingerings/fingering-1', {
      method: 'DELETE',
    })
  })
})
