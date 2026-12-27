import { vi, type Mock } from 'vitest'
import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { PracticeExecutionPageComponent } from './practice-execution-page.component'
import { PracticeService } from '../../application/practice.service'
import { BookReferenceService } from '../../application/book-reference.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { Practice, PlannedExercise } from '../../domain/practice'
import type { BookReference } from '../../domain/book-reference'
import type { UserSettings } from '../../domain/user-settings'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PLANNED_BASE: PlannedExercise = {
  id: 'pe-1',
  practiceId: 'practice-1',
  exerciseId: 'exercise-1',
  exerciseInstructions: null,
  exerciseInstructionsGateRecommended: false,
  variationId: null,
  state: 'pending',
  inclusionReasonKey: 'manual',
  order: 1,
  plannedDurationSeconds: 120,
  plannedDurationMode: 'timed',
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
  snapshotMetronomePresetId: null,
  snapshotVariationMetronomePresetId: null,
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
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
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

function makePreset(id: string): MetronomePreset {
  return {
    id,
    name: `Preset ${id}`,
    mode: 'basic',
    timeSignature: '4/4',
    beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
    rampEnabled: false,
    rampMode: null,
    rampOffsetBpm: null,
    startBpm: null,
    maxBpm: null,
    rampTrigger: null,
    rampInterval: null,
    rampIncrementBpm: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  }
}

const withRest = (p: Practice): Practice => ({
  ...p,
  activeRest: { totalSeconds: 30, remainingSeconds: 30 },
})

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
  let metronomePresetSvc: { getById: Mock<(id: string) => Promise<MetronomePreset>> }
  let router: { navigate: Mock<() => Promise<boolean>> }
  let cdr: { markForCheck: Mock }

  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-05T10:00:10.000Z'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    practiceSvc = {
      getById: vi
        .fn<() => Promise<Practice>>()
        .mockResolvedValue({ ...practice(), activeElapsedSeconds: 10 }),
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
    metronomePresetSvc = {
      getById: vi
        .fn<(id: string) => Promise<MetronomePreset>>()
        .mockImplementation((id: string) => Promise.resolve(makePreset(id))),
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
        { provide: MetronomePresetService, useValue: metronomePresetSvc },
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

  it('sends the active time as durationSeconds, excluding both pauses (issue #544)', async () => {
    await comp.ngOnInit()
    await nextTick()
    comp.onStartClicked()
    vi.advanceTimersByTime(20_000)
    await comp.pause()
    vi.advanceTimersByTime(60_000)
    await comp.resume()
    vi.advanceTimersByTime(15_000)
    comp.rating.set(4)

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ durationSeconds: 35 }),
    )
  })

  const fakeExecutionInstance = () => ({
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    finish: vi.fn(),
  })

  const useExecutionInstance = (): void => {
    const internals = comp as unknown as {
      dynamicComponentRef: { set(ref: unknown): void }
    }
    internals.dynamicComponentRef.set({ instance: fakeExecutionInstance(), destroy: vi.fn() })
  }

  it.each([
    ['the session', async () => comp.pause(), async () => comp.resume()],
    [
      'the exercise',
      async () => comp.onPauseToggleExecution(),
      async () => comp.onPauseToggleExecution(),
    ],
  ])('freezes the countdown while %s is paused (issue #544)', async (_, pause, resume) => {
    await comp.ngOnInit()
    await nextTick()
    comp.onStartClicked()
    vi.advanceTimersByTime(20_000)
    expect(comp.exerciseCountdownFormatted()).toBe('01:40')

    // Injected only now: with no view, pending effects would discard it.
    useExecutionInstance()
    await pause()
    vi.advanceTimersByTime(60_000)
    expect(comp.exerciseCountdownFormatted()).toBe('01:40')

    useExecutionInstance()
    await resume()
    vi.advanceTimersByTime(10_000)
    expect(comp.exerciseCountdownFormatted()).toBe('01:30')
  })

  it('stays at 00:00 after the planned time and keeps recording the extra time', async () => {
    await comp.ngOnInit()
    await nextTick()
    comp.onStartClicked()
    vi.advanceTimersByTime(150_000)
    expect(comp.exerciseCountdownFormatted()).toBe('00:00')
    expect(comp.exerciseTimerExpired()).toBe(true)
    comp.rating.set(4)

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ durationSeconds: 150 }),
    )
  })

  it('sends a null durationSeconds when the exercise was never started', async () => {
    await comp.ngOnInit()
    await nextTick()
    comp.rating.set(4)

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ durationSeconds: null }),
    )
  })

  it('sets load error when practice cannot be fetched', async () => {
    practiceSvc.getById.mockRejectedValueOnce(new Error('network'))

    await comp.ngOnInit()

    expect(comp.loading()).toBe(false)
    expect(comp.error()).toBe('load-failed')
  })

  describe('rest, pause and recovery (issues #614, #616, #625)', () => {
    const two = () => practice([PLANNED_BASE, planned({ id: 'pe-2', order: 2 })])
    const done = () =>
      practice([
        planned({ state: 'performed' }),
        planned({ id: 'pe-2', order: 2, snapshotExerciseName: 'Second' }),
      ])

    async function finishFirst() {
      await comp.ngOnInit()
      await nextTick()
      comp.rating.set(4)
      await comp.registerExecution()
    }

    it.each([
      ['no rest', null, 0],
      ['the configured rest', { totalSeconds: 90, remainingSeconds: 90 }, 90],
    ])('runs %s after an exercise', async (_, activeRest, seconds) => {
      practiceSvc.getById.mockResolvedValue(two())
      practiceSvc.execute.mockResolvedValue({ ...done(), activeRest })

      await finishFirst()

      expect(comp.restCountdown()).toBe(seconds)
    })

    it('freezes the rest and ignores every action while the session is paused', async () => {
      practiceSvc.getById.mockResolvedValue(two())
      practiceSvc.execute.mockResolvedValue(withRest(done()))
      await finishFirst()

      await comp.pause()
      vi.advanceTimersByTime(10_000)
      comp.skipRest()
      comp.onStartClicked()
      await comp.skipExercise()

      expect(comp.restCountdown()).toBe(30)
      expect(comp.exerciseStarted()).toBe(false)
      expect(practiceSvc.skip).not.toHaveBeenCalled()
      expect(practiceSvc.endRest).not.toHaveBeenCalled()

      await comp.resume()
      vi.advanceTimersByTime(10_000)
      expect(comp.restCountdown()).toBe(20)
    })

    it('keeps the active time of a paused exercise across a reload', async () => {
      await comp.ngOnInit()
      await nextTick()
      comp.onStartClicked()
      vi.advanceTimersByTime(20_000)
      await comp.pause()
      comp.ngOnDestroy()

      // Five seconds closed, then the page is opened again.
      vi.advanceTimersByTime(5_000)
      practiceSvc.getById.mockResolvedValue({ ...practice(), state: 'paused' })
      const env = TestBed.inject(EnvironmentInjector)
      comp = runInInjectionContext(env, () => new PracticeExecutionPageComponent())
      await comp.ngOnInit()
      await nextTick()
      expect(comp.recoveredSeconds()).toBe(20)
      expect(comp.exerciseCountdownFormatted()).toBe('01:40')

      await comp.resume()
      comp.onStartClicked()
      vi.advanceTimersByTime(10_000)
      expect(comp.exerciseCountdownFormatted()).toBe('01:30')
    })

    it('shows hours on a long session counter', () => {
      comp.elapsedSeconds.set(3725)
      expect(comp.formattedElapsed()).toBe('1:02:05')
    })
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
    expect(comp.exerciseCountdownSeconds()).toBe(90)
    expect(comp.criterionReached()).toBe(true)
  })

  it('resolves the dynamic execution component from the registry for a migrated type (free)', () => {
    comp.practice.set(practice([planned({ snapshotExerciseType: 'free' })]))
    expect(comp.hasDynamicExecutionComponent()).toBe(true)
  })

  it('has no dynamic execution component for a type unknown to the registry', () => {
    comp.practice.set(practice([planned({ snapshotExerciseType: 'unregistered_type' })]))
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

  it('also mutes the metronome while paused via the header Pausar/Reanudar, not just the practice state (issue #542)', async () => {
    comp.practice.set(practice())
    comp.exerciseStarted.set(true)
    expect(comp.metronomeRunning()).toBe(true)

    await comp.pause()
    expect(comp.executionPaused()).toBe(true)
    expect(comp.metronomeRunning()).toBe(false)

    await comp.resume()
    expect(comp.executionPaused()).toBe(false)
    expect(comp.metronomeRunning()).toBe(true)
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

    practiceSvc.execute.mockResolvedValue(
      withRest(practice([planned({ id: 'pe-2', exerciseId: 'exercise-2', order: 2 })])),
    )

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith('practice-1', 'pe-1', {
      rating: 4,
      actualBpm: 105,
      criteriaMet: true,
      notes: 'clean',
      durationSeconds: null,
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
    // fretboard_notes is on the registry-driven dynamic path (ADR-0042) — its
    // component's own `completed` boolean is intentionally discarded (#298);
    // criteriaMet only ever comes from the shell's shared criterion widget.
    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'fretboard_notes',
          snapshotSuccessCriteria: null,
        }),
      ]),
    )
    comp.rating.set(5)

    await comp.registerExecution()

    expect(practiceSvc.execute).toHaveBeenCalledWith(
      'practice-1',
      'pe-1',
      expect.objectContaining({ criteriaMet: null }),
    )
  })

  it('registers the execution directly on done — every type is now on the dynamic path (ADR-0042)', async () => {
    comp.practice.set(
      practice([
        planned({
          snapshotExerciseType: 'sight_reading',
          snapshotSuccessCriteria: null,
        }),
      ]),
    )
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

  it('handles execution errors with server messages', async () => {
    practiceSvc.execute.mockRejectedValueOnce({ error: { error: 'rating rejected' } })
    comp.practice.set(practice())
    comp.rating.set(2)

    await comp.registerExecution()

    expect(comp.execError()).toBe('rating rejected')
  })

  describe('Quick Practice (ADR-0067)', () => {
    it('isQuickPractice() is true when templateId is null, false otherwise', () => {
      comp.practice.set(practice())
      expect(comp.isQuickPractice()).toBe(false)

      comp.practice.set({ ...practice(), templateId: null })
      expect(comp.isQuickPractice()).toBe(true)
    })

    it('exerciseCountdownFormatted() is null for an indefinite Planned Exercise', () => {
      comp.practice.set(
        practice([planned({ plannedDurationMode: 'indefinite', plannedDurationSeconds: 0 })]),
      )
      expect(comp.exerciseCountdownFormatted()).toBeNull()
    })

    it('exerciseCountdownFormatted() still formats normally for a timed Planned Exercise', () => {
      comp.practice.set(practice([planned({ plannedDurationMode: 'timed' })]))
      expect(comp.exerciseCountdownFormatted()).not.toBeNull()
    })

    it('registerExecution() auto-completes and navigates to /practices/quick once the last exercise is done', async () => {
      practiceSvc.execute.mockResolvedValueOnce({
        ...practice([planned({ state: 'performed' })]),
        templateId: null,
      })
      practiceSvc.complete.mockResolvedValueOnce({
        ...practice([planned({ state: 'performed' })]),
        templateId: null,
        state: 'completed',
      })
      comp.practice.set({ ...practice(), templateId: null })
      comp.rating.set(5)

      await comp.registerExecution()

      expect(practiceSvc.complete).toHaveBeenCalledWith('practice-1', {
        overallRating: null,
        notes: null,
      })
      expect(router.navigate).toHaveBeenCalledWith(['/practices/quick'])
    })

    it('skipExercise() auto-completes and navigates to /practices/quick once the last exercise is skipped', async () => {
      practiceSvc.skip.mockResolvedValueOnce({
        ...practice([planned({ state: 'skipped' })]),
        templateId: null,
      })
      practiceSvc.complete.mockResolvedValueOnce({
        ...practice([planned({ state: 'skipped' })]),
        templateId: null,
        state: 'partially_completed',
      })
      comp.practice.set({ ...practice(), templateId: null })

      await comp.skipExercise()

      expect(practiceSvc.complete).toHaveBeenCalledWith('practice-1', {
        overallRating: null,
        notes: null,
      })
      expect(router.navigate).toHaveBeenCalledWith(['/practices/quick'])
    })

    it('does not auto-complete a normal (Template-generated) Practice when its last exercise is done', async () => {
      practiceSvc.execute.mockResolvedValueOnce(practice([planned({ state: 'performed' })]))
      comp.practice.set(practice())
      comp.rating.set(5)

      await comp.registerExecution()

      expect(practiceSvc.complete).not.toHaveBeenCalled()
      expect(router.navigate).not.toHaveBeenCalledWith(['/practices/quick'])
    })
  })

  describe('Instructions Gate (issue #500, ADR-0068)', () => {
    it('instructionsGateApplies() resolves for all 3 preference values × both recommendation values', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('respect_exercise')
      expect(comp.instructionsGateApplies()).toBe(true)

      comp.instructionsGatePreference.set('never')
      expect(comp.instructionsGateApplies()).toBe(false)

      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: false })]))
      comp.instructionsGatePreference.set('always')
      expect(comp.instructionsGateApplies()).toBe(true)

      comp.instructionsGatePreference.set('respect_exercise')
      expect(comp.instructionsGateApplies()).toBe(false)
    })

    it('instructionsGateActive() is true when the gate applies and has not been acknowledged yet', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('respect_exercise')

      expect(comp.instructionsGateAcknowledged()).toBe(false)
      expect(comp.instructionsGateActive()).toBe(true)
    })

    it('onInstructionsGateConfirmed() acknowledges the current exercise and instructionsGateActive() drops', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('respect_exercise')
      expect(comp.instructionsGateActive()).toBe(true)

      comp.onInstructionsGateConfirmed()

      expect(comp.instructionsGateAcknowledged()).toBe(true)
      expect(comp.instructionsGateActive()).toBe(false)
    })

    it('acknowledgement does not carry over to a different exercise', () => {
      comp.practice.set(
        practice([planned({ id: 'pe-1', exerciseInstructionsGateRecommended: true })]),
      )
      comp.instructionsGatePreference.set('respect_exercise')
      comp.onInstructionsGateConfirmed()
      expect(comp.instructionsGateActive()).toBe(false)

      comp.practice.set(
        practice([planned({ id: 'pe-2', exerciseInstructionsGateRecommended: true })]),
      )
      expect(comp.instructionsGateAcknowledged()).toBe(false)
      expect(comp.instructionsGateActive()).toBe(true)
    })

    it('onStartClicked() does nothing while the gate is active — no Empezar/Pre-Start Countdown bypass', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('always')
      expect(comp.instructionsGateActive()).toBe(true)

      comp.onStartClicked()

      expect(comp.exerciseStarted()).toBe(false)
      expect(comp.preStartCountdownActive()).toBe(false)
    })

    it('onStartClicked() proceeds normally once the gate has been confirmed', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('always')
      comp.onInstructionsGateConfirmed()

      comp.onStartClicked()

      expect(comp.exerciseStarted()).toBe(true)
    })

    it('onInstructionsGateConfirmed() relaunches Quick Practice auto-start with no second click (ADR-0067)', () => {
      comp.practice.set({
        ...practice([planned({ exerciseInstructionsGateRecommended: true })]),
        templateId: null,
      })
      comp.instructionsGatePreference.set('always')
      expect(comp.isQuickPractice()).toBe(true)
      expect(comp.instructionsGateActive()).toBe(true)

      comp.onInstructionsGateConfirmed()

      // Confirming itself started the exercise — no separate onStartClicked()
      // call needed from the caller, matching Quick Practice's no-second-click
      // guarantee.
      expect(comp.exerciseStarted()).toBe(true)
    })

    it('does not relaunch for a Template-generated Practice — the student presses the real Empezar separately', () => {
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))
      comp.instructionsGatePreference.set('always')
      expect(comp.isQuickPractice()).toBe(false)

      comp.onInstructionsGateConfirmed()

      expect(comp.exerciseStarted()).toBe(false)
    })

    it('onInstructionsGateSkip() calls the same skipExercise() the shell footer uses', async () => {
      practiceSvc.skip.mockResolvedValueOnce(practice([planned({ state: 'skipped' })]))
      comp.practice.set(practice([planned({ exerciseInstructionsGateRecommended: true })]))

      comp.onInstructionsGateSkip()
      await nextTick()

      expect(practiceSvc.skip).toHaveBeenCalled()
    })
  })

  describe('Maximized Execution Mode (issue #373)', () => {
    it('toggles the maximized signal', () => {
      expect(comp.maximized()).toBe(false)

      comp.toggleMaximized()
      expect(comp.maximized()).toBe(true)

      comp.toggleMaximized()
      expect(comp.maximized()).toBe(false)
    })

    it('resets to normal when the current exercise actually advances', async () => {
      comp.practice.set(practice())
      await nextTick()
      comp.toggleMaximized()
      expect(comp.maximized()).toBe(true)

      // Same pending exercise, new practice() object reference (e.g. a
      // pause/resume refresh) — must NOT reset maximized.
      comp.practice.set(practice())
      await nextTick()
      expect(comp.maximized()).toBe(true)

      // The exercise actually advances — must reset.
      comp.practice.set(
        practice([
          planned({ state: 'done' }),
          planned({ id: 'pe-2', exerciseId: 'exercise-2', order: 2 }),
        ]),
      )
      await nextTick()
      expect(comp.maximized()).toBe(false)
    })

    it('exits maximized mode on Escape, and does nothing when not maximized', () => {
      const onKeydown = (comp as unknown as { onKeydown(e: KeyboardEvent): void }).onKeydown.bind(
        comp,
      )
      const escape = new KeyboardEvent('keydown', { key: 'Escape' })

      onKeydown(escape)
      expect(comp.maximized()).toBe(false)

      comp.toggleMaximized()
      expect(comp.maximized()).toBe(true)

      onKeydown(escape)
      expect(comp.maximized()).toBe(false)
    })
  })

  describe('Maximized Execution Mode gaps (issue #377)', () => {
    it('offers Maximizar for a type with visual content (scales)', () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'scales' })]))
      expect(comp.canMaximize()).toBe(true)
    })

    it('withholds Maximizar for a type with no visual content (free)', () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'free' })]))
      expect(comp.canMaximize()).toBe(false)
    })

    it('withholds Maximizar for a type unknown to the registry', () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'unregistered_type' })]))
      expect(comp.canMaximize()).toBe(false)
    })

    it('withholds Maximizar during a Rest interval even for a maximizable type', () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'scales' })]))
      expect(comp.canMaximize()).toBe(true)

      comp.restCountdown.set(20)
      expect(comp.canMaximize()).toBe(false)
    })

    it('auto-restores to normal when a Rest interval begins', async () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'scales' })]))
      await nextTick()
      comp.toggleMaximized()
      expect(comp.maximized()).toBe(true)

      comp.restCountdown.set(20)
      await nextTick()
      expect(comp.maximized()).toBe(false)
    })

    it('auto-restores to normal when the rating form appears after Terminar', async () => {
      comp.practice.set(practice([planned({ snapshotExerciseType: 'scales' })]))
      await nextTick()
      comp.toggleMaximized()
      expect(comp.maximized()).toBe(true)

      comp.dynamicExecutionCompleted.set(true)
      await nextTick()
      expect(comp.maximized()).toBe(false)
    })
  })

  describe('Metrónomo preset resolution (issue #454, ADR-0064)', () => {
    it('resolves from the snapshot exercise preset when no variation override exists', async () => {
      comp.practice.set(
        practice([
          planned({
            snapshotMetronomePresetId: 'mp-exercise',
            snapshotVariationMetronomePresetId: null,
          }),
        ]),
      )
      await nextTick()

      expect(metronomePresetSvc.getById).toHaveBeenCalledWith('mp-exercise')
      expect(comp.metronomePreset()?.id).toBe('mp-exercise')
    })

    it('a Variation-level snapshot preset wins over the exercise-level one', async () => {
      comp.practice.set(
        practice([
          planned({
            snapshotMetronomePresetId: 'mp-exercise',
            snapshotVariationMetronomePresetId: 'mp-variation',
          }),
        ]),
      )
      await nextTick()

      expect(metronomePresetSvc.getById).toHaveBeenCalledWith('mp-variation')
      expect(comp.metronomePreset()?.id).toBe('mp-variation')
    })

    it('falls back to UserSettings.defaultMetronomePresetId when the exercise has no preset of its own', async () => {
      settingsSvc.get.mockResolvedValue({ ...SETTINGS, defaultMetronomePresetId: 'mp-default' })
      await comp.ngOnInit()
      comp.practice.set(
        practice([
          planned({ snapshotMetronomePresetId: null, snapshotVariationMetronomePresetId: null }),
        ]),
      )
      await nextTick()

      expect(metronomePresetSvc.getById).toHaveBeenCalledWith('mp-default')
      expect(comp.metronomePreset()?.id).toBe('mp-default')
    })

    it('resolves to null (no widget) when neither the exercise nor UserSettings has a preset', async () => {
      comp.practice.set(
        practice([
          planned({ snapshotMetronomePresetId: null, snapshotVariationMetronomePresetId: null }),
        ]),
      )
      await nextTick()

      expect(metronomePresetSvc.getById).not.toHaveBeenCalled()
      expect(comp.metronomePreset()).toBeNull()
    })

    it('does not re-fetch when practice() refreshes but the resolved preset id is unchanged', async () => {
      comp.practice.set(practice([planned({ snapshotMetronomePresetId: 'mp-exercise' })]))
      await nextTick()
      expect(metronomePresetSvc.getById).toHaveBeenCalledTimes(1)

      // Same current exercise, new practice() object reference (e.g. a
      // pause/resume refresh) — must not trigger a second fetch.
      comp.practice.set(practice([planned({ snapshotMetronomePresetId: 'mp-exercise' })]))
      await nextTick()
      expect(metronomePresetSvc.getById).toHaveBeenCalledTimes(1)
    })

    it('re-fetches when the exercise advances to one with a different resolved preset', async () => {
      comp.practice.set(practice([planned({ snapshotMetronomePresetId: 'mp-exercise' })]))
      await nextTick()

      comp.practice.set(
        practice([
          planned({ id: 'pe-1', state: 'done', snapshotMetronomePresetId: 'mp-exercise' }),
          planned({
            id: 'pe-2',
            exerciseId: 'exercise-2',
            order: 2,
            snapshotMetronomePresetId: 'mp-other',
          }),
        ]),
      )
      await nextTick()

      expect(metronomePresetSvc.getById).toHaveBeenCalledWith('mp-other')
      expect(comp.metronomePreset()?.id).toBe('mp-other')
    })

    describe('metronomeRunning', () => {
      it('is false before the exercise has started', () => {
        expect(comp.metronomeRunning()).toBe(false)
      })

      it('is true once started and not yet completed', () => {
        comp.practice.set(practice()) // plannedDurationSeconds: 120, elapsed still 0 — not expired
        comp.exerciseStarted.set(true)
        expect(comp.metronomeRunning()).toBe(true)
      })

      it('goes false immediately once dynamicExecutionCompleted is set (Terminar), independent of exerciseStarted', () => {
        comp.practice.set(practice())
        comp.exerciseStarted.set(true)
        comp.dynamicExecutionCompleted.set(true)
        expect(comp.metronomeRunning()).toBe(false)
        // exerciseStarted itself is untouched — the footer's done/register
        // button visibility must not be affected by this.
        expect(comp.exerciseStarted()).toBe(true)
      })

      it('goes false once the exercise duration countdown reaches zero, even though the exercise itself keeps running', () => {
        comp.practice.set(practice()) // plannedDurationSeconds: 120
        comp.exerciseStarted.set(true)
        comp.exerciseElapsedSeconds.set(119)
        expect(comp.metronomeRunning()).toBe(true)

        comp.exerciseElapsedSeconds.set(120)
        expect(comp.metronomeRunning()).toBe(false)
        // Only the metronome mutes — dynamicExecutionCompleted (Terminar)
        // and exerciseStarted are untouched, the exercise keeps running.
        expect(comp.dynamicExecutionCompleted()).toBe(false)
        expect(comp.exerciseStarted()).toBe(true)
      })

      it('goes false while the exercise is paused (issue #542), and true again on resume', () => {
        comp.practice.set(practice())
        comp.exerciseStarted.set(true)
        expect(comp.metronomeRunning()).toBe(true)

        comp.executionPaused.set(true)
        expect(comp.metronomeRunning()).toBe(false)

        comp.executionPaused.set(false)
        expect(comp.metronomeRunning()).toBe(true)
      })
    })
  })
})
