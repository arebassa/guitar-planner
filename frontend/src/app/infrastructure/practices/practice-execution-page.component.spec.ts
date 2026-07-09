import { vi, type Mock } from 'vitest'
import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { PracticeExecutionPageComponent } from './practice-execution-page.component'
import { PracticeService } from '../../application/practice.service'
import { BookReferenceService } from '../../application/book-reference.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { SweepDrillService } from '../../application/sweep-drill.service'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { ScaleService } from '../../application/scale.service'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { Practice, PlannedExercise } from '../../domain/practice'
import type { BookReference } from '../../domain/book-reference'
import type { SweepDrill } from '../../domain/sweep-drill'
import type { DegreesDrill } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import type { UserSettings } from '../../domain/user-settings'

const PLANNED_BASE: PlannedExercise = {
  id: 'pe-1',
  practiceId: 'practice-1',
  exerciseId: 'exercise-1',
  exerciseInstructions: null,
  variationId: null,
  state: 'pending',
  inclusionReasonKey: 'manual',
  order: 1,
  plannedDurationSeconds: 120,
  snapshotExerciseName: 'Chromatic warmup',
  snapshotDifficulty: 3,
  snapshotBpm: 90,
  snapshotCategoryName: 'Technique',
  snapshotSuccessCriteria: { version: 1, type: 'free' },
  snapshotVariationName: null,
  snapshotVariationBpm: null,
  snapshotVariationDifficulty: null,
  snapshotExerciseType: 'free',
  snapshotPayload: { version: 1 },
  execution: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const practice = (plannedExercises: PlannedExercise[] = [PLANNED_BASE]): Practice => ({
  id: 'practice-1',
  templateId: 'template-1',
  state: 'in_progress',
  type: 'generated',
  totalDurationMinutes: 30,
  overallRating: null,
  notes: null,
  plannedExercises,
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  startedAt: '2026-07-05T10:00:00.000Z',
  completedAt: null,
  createdAt: '2026-07-05T10:00:00.000Z',
  updatedAt: '2026-07-05T10:00:00.000Z',
})

const planned = (overrides: Partial<PlannedExercise>): PlannedExercise => ({
  ...PLANNED_BASE,
  ...overrides,
})

const SETTINGS: Partial<UserSettings> = {
  keybindings: {
    increment: 'i',
    reset: 'r',
    fail: 'f',
    register: 'Enter',
    skip: 's',
    nextNote: 'n',
  },
}

const BOOK_REF: BookReference = {
  id: 'ref-1',
  exerciseId: 'exercise-1',
  bookId: 'book-1',
  bookTitle: 'Method',
  pages: '12',
  notes: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const SWEEP_DRILL: SweepDrill = {
  id: 'sweep-1',
  name: 'Sweep',
  allowedNotes: ['C'],
  strings: [1, 2],
  fretFrom: 1,
  fretTo: 12,
  timer: { mode: 'free' },
  noteCount: null,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const DEGREES_DRILL: DegreesDrill = {
  id: 'degrees-1',
  name: 'Degrees',
  scaleId: 'scale-1',
  selectedDegrees: [0, 4],
  sequenceLength: 4,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'type-1',
  scaleType: {
    id: 'type-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-07-05T00:00:00.000Z',
    updatedAt: '2026-07-05T00:00:00.000Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

const STRUMMING_PATTERN: StrummingPattern = {
  id: 'pattern-1',
  name: 'Downs',
  timeSignature: '4/4',
  subdivision: 'eighth',
  bars: 1,
  generationMode: 'fixed',
  pattern: [{ beat: 0, stroke: 'down' }],
  randomConstraints: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

async function nextTick(): Promise<void> {
  ;(TestBed as unknown as { flushEffects?: () => void }).flushEffects?.()
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

describe('PracticeExecutionPageComponent', () => {
  let comp: PracticeExecutionPageComponent
  let practiceSvc: {
    getById: Mock<() => Promise<Practice>>
    pause: Mock<() => Promise<void>>
    resume: Mock<() => Promise<void>>
    execute: Mock<() => Promise<Practice>>
    skip: Mock<() => Promise<Practice>>
    endRest: Mock<() => Promise<void>>
    complete: Mock<() => Promise<Practice>>
  }
  let bookRefSvc: { getByExercise: Mock<() => Promise<BookReference[]>> }
  let settingsSvc: { get: Mock<() => Promise<Partial<UserSettings>>> }
  let sweepSvc: { getById: Mock<() => Promise<SweepDrill>> }
  let degreesSvc: { getById: Mock<() => Promise<DegreesDrill>> }
  let scaleSvc: { getById: Mock<() => Promise<Scale>> }
  let strummingSvc: { getById: Mock<() => Promise<StrummingPattern>> }
  let router: { navigate: Mock<() => Promise<boolean>> }
  let cdr: { markForCheck: Mock }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-05T10:00:10.000Z'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    practiceSvc = {
      getById: vi.fn<() => Promise<Practice>>().mockResolvedValue(practice()),
      pause: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      resume: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      execute: vi
        .fn<() => Promise<Practice>>()
        .mockResolvedValue(
          practice([
            planned({ state: 'done' }),
            planned({ id: 'pe-2', exerciseId: 'exercise-2', state: 'pending', order: 2 }),
          ]),
        ),
      skip: vi
        .fn<() => Promise<Practice>>()
        .mockResolvedValue(practice([planned({ state: 'skipped' })])),
      endRest: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      complete: vi.fn<() => Promise<Practice>>().mockResolvedValue(practice()),
    }
    bookRefSvc = {
      getByExercise: vi.fn<() => Promise<BookReference[]>>().mockResolvedValue([BOOK_REF]),
    }
    settingsSvc = {
      get: vi.fn<() => Promise<Partial<UserSettings>>>().mockResolvedValue(SETTINGS),
    }
    sweepSvc = { getById: vi.fn<() => Promise<SweepDrill>>().mockResolvedValue(SWEEP_DRILL) }
    degreesSvc = {
      getById: vi.fn<() => Promise<DegreesDrill>>().mockResolvedValue(DEGREES_DRILL),
    }
    scaleSvc = { getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE) }
    strummingSvc = {
      getById: vi.fn<() => Promise<StrummingPattern>>().mockResolvedValue(STRUMMING_PATTERN),
    }
    router = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    cdr = { markForCheck: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { id: 'practice-1' } } } },
        { provide: PracticeService, useValue: practiceSvc },
        { provide: BookReferenceService, useValue: bookRefSvc },
        { provide: UserSettingsService, useValue: settingsSvc },
        { provide: SweepDrillService, useValue: sweepSvc },
        { provide: DegreesDrillService, useValue: degreesSvc },
        { provide: ScaleService, useValue: scaleSvc },
        { provide: StrummingPatternService, useValue: strummingSvc },
        { provide: ChangeDetectorRef, useValue: cdr },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new PracticeExecutionPageComponent())
  })

  afterEach(() => {
    comp.ngOnDestroy()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('loads practice, settings and book references on init', async () => {
    await comp.ngOnInit()
    await nextTick()

    expect(settingsSvc.get).toHaveBeenCalled()
    expect(practiceSvc.getById).toHaveBeenCalledWith('practice-1')
    expect(comp.loading()).toBe(false)
    expect(comp.elapsedSeconds()).toBe(10)
    expect(comp.currentExercise()?.id).toBe('pe-1')
    expect(comp.keybindingLabel('increment')).toBe('[i]')
    expect(bookRefSvc.getByExercise).toHaveBeenCalledWith('exercise-1')
    expect(comp.currentBookRefs()).toEqual([BOOK_REF])
  })

  it('sets load error when practice cannot be fetched', async () => {
    practiceSvc.getById.mockRejectedValueOnce(new Error('network'))

    await comp.ngOnInit()

    expect(comp.loading()).toBe(false)
    expect(comp.error()).toBe('load-failed')
  })

  it('computes progress, countdowns and repetition criteria', () => {
    comp.practice.set(
      practice([
        planned({ id: 'done', state: 'done' }),
        planned({
          id: 'current',
          order: 2,
          snapshotSuccessCriteria: { version: 1, type: 'repetitions', count: 2 },
        }),
        planned({ id: 'next', order: 3 }),
      ]),
    )

    comp.exerciseElapsedSeconds.set(30)
    comp.repCount.set(2)

    expect(comp.doneCount()).toBe(1)
    expect(comp.totalCount()).toBe(3)
    expect(comp.progressPercent()).toBe(33)
    expect(comp.currentExercise()?.id).toBe('current')
    expect(comp.nextExercise()?.id).toBe('next')
    expect(comp.exerciseCountdownSeconds()).toBe(90)
    expect(comp.criterionReached()).toBe(true)
  })

  it('resolves the dynamic execution component from the registry for a migrated type (free)', () => {
    comp.practice.set(practice([planned({ snapshotExerciseType: 'free' })]))
    expect(comp.hasDynamicExecutionComponent()).toBe(true)
  })

  it('falls back to the legacy inline path for a not-yet-migrated type', () => {
    comp.practice.set(practice([planned({ snapshotExerciseType: 'strumming' })]))
    expect(comp.hasDynamicExecutionComponent()).toBe(false)
  })

  it('exposes exercise instructions to the shared execution shell', () => {
    comp.practice.set(
      practice([
        planned({
          exerciseInstructions: '<p>Keep the wrist relaxed.</p>',
        }),
      ]),
    )

    expect(comp.currentExerciseInstructions()).toBe('<p>Keep the wrist relaxed.</p>')
  })

  it('pauses and resumes the practice state', async () => {
    comp.practice.set(practice())

    await comp.pause()
    expect(practiceSvc.pause).toHaveBeenCalledWith('practice-1')
    expect(comp.practice()?.state).toBe('paused')

    await comp.resume()
    expect(practiceSvc.resume).toHaveBeenCalledWith('practice-1')
    expect(comp.practice()?.state).toBe('in_progress')
  })

  it('requires a rating before registering an execution', async () => {
    comp.practice.set(practice())

    await comp.registerExecution()

    expect(practiceSvc.execute).not.toHaveBeenCalled()
    expect(comp.showRatingRequired()).toBe(true)
  })

  it('registers execution with resolved bpm target criteria and starts rest before next exercise', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotSuccessCriteria: { version: 1, type: 'bpm_target', bpm: 100 },
        }),
        planned({ id: 'pe-2', exerciseId: 'exercise-2', order: 2 }),
      ]),
    )
    comp.rating.set(4)
    comp.actualBpm.set(105)
    comp.execNotes.set('clean')

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith('practice-1', 'pe-1', {
      rating: 4,
      actualBpm: 105,
      criteriaMet: true,
      notes: 'clean',
      checklistResults: null,
    })
    expect(comp.rating()).toBe(0)
    expect(comp.restCountdown()).toBe(30)
    expect(comp.restTotal()).toBe(30)
  })

  it('registers checklist execution results', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotSuccessCriteria: { version: 1, type: 'checklist', items: ['Tune'] },
        }),
      ]),
    )
    comp.rating.set(3)
    comp.onChecklistResult({ checklistResults: [{ text: 'Tune', met: true }], criteriaMet: true })

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({
        criteriaMet: true,
        checklistResults: [{ text: 'Tune', met: true }],
      }),
    )
  })

  it('keeps criteria resolution in the shared shell for typed execution components', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'fretboard_notes',
          snapshotSuccessCriteria: null,
        }),
      ]),
    )
    comp.rating.set(5)
    comp.onFretboardCompleted(false)

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ criteriaMet: null }),
    )
  })

  it('asks interactive exercise components to finish before registering them', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'chord_progression',
          snapshotSuccessCriteria: null,
        }),
      ]),
    )

    comp.onDoneClicked()

    expect(comp.finishRequest()).toBe(1)
    expect(practiceSvc.execute).not.toHaveBeenCalled()

    comp.onTypedExerciseCompleted()
    comp.rating.set(4)
    await comp.onDoneClicked()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ rating: 4, criteriaMet: null }),
    )
  })

  it('skips exercises and can skip active rest', async () => {
    comp.practice.set(practice())
    comp.restCountdown.set(20)
    comp.restTotal.set(30)

    await comp.skipExercise()
    expect(practiceSvc.skip).toHaveBeenCalledWith('practice-1', 'pe-1')
    expect(comp.exerciseElapsedSeconds()).toBe(0)

    comp.skipRest()
    expect(comp.restCountdown()).toBe(0)
    expect(practiceSvc.endRest).toHaveBeenCalledWith('practice-1', true)
  })

  it('completes practice and navigates back to practices', async () => {
    comp.practice.set(practice())
    comp.overallRating.set(4)
    comp.overallNotes.set('good session')

    await comp.completePractice()

    expect(practiceSvc.complete).toHaveBeenCalledWith('practice-1', {
      overallRating: 4,
      notes: 'good session',
    })
    expect(router.navigate).toHaveBeenCalledWith(['/practices'])
  })

  it('loads referenced type content from the current exercise payload', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'fretboard_sweep',
          snapshotPayload: { version: 1, sweepDrillId: 'sweep-1' },
        }),
      ]),
    )
    await nextTick()
    expect(sweepSvc.getById).toHaveBeenCalledWith('sweep-1')
    expect(comp.sweepDrill()).toEqual(SWEEP_DRILL)

    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'degree_changes',
          snapshotPayload: { version: 1, degreesDrillId: 'degrees-1' },
        }),
      ]),
    )
    await nextTick()
    expect(degreesSvc.getById).toHaveBeenCalledWith('degrees-1')
    expect(comp.degreesDrill()).toEqual(DEGREES_DRILL)

    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'sight_reading',
          snapshotPayload: { version: 1, scaleId: 'scale-1' },
        }),
      ]),
    )
    await nextTick()
    expect(scaleSvc.getById).toHaveBeenCalledWith('scale-1')
    expect(comp.srScale()).toEqual(SCALE)

    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'strumming',
          snapshotPayload: { version: 2, strummingPatternId: 'pattern-1' },
        }),
      ]),
    )
    await nextTick()
    expect(strummingSvc.getById).toHaveBeenCalledWith('pattern-1')
    expect(comp.strummingPattern()).toEqual(STRUMMING_PATTERN)
  })

  it('adapts embedded strumming payloads without loading from the library', async () => {
    comp.practice.set(
      practice([
        planned({
          id: 'embedded-strumming',
          snapshotExerciseType: 'strumming',
          snapshotPayload: {
            version: 1,
            timeSignature: '3/4',
            subdivision: 'eighth',
            bars: 2,
            generationMode: 'fixed',
            pattern: [{ beat: 0, stroke: 'down' }],
          },
        }),
      ]),
    )
    await nextTick()

    expect(strummingSvc.getById).not.toHaveBeenCalled()
    expect(comp.strummingPattern()).toEqual(
      expect.objectContaining({
        timeSignature: '3/4',
        bars: 2,
        pattern: [{ beat: 0, stroke: 'down' }],
      }),
    )
  })

  it('handles execution errors with server messages', async () => {
    practiceSvc.execute.mockRejectedValueOnce({ error: { error: 'rating rejected' } })
    comp.practice.set(practice())
    comp.rating.set(2)

    await comp.registerExecution()

    expect(comp.execError()).toBe('rating rejected')
  })
})
