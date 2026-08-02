import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { CalendarPageComponent } from './calendar-page.component'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'

const practice = (overrides: Partial<Practice> = {}): Practice => ({
  id: 'practice-1',
  templateId: 'template-1',
  state: 'pending',
  type: 'generated',
  totalDurationMinutes: 30,
  overallRating: null,
  notes: null,
  plannedExercises: [],
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
  startedAt: null,
  completedAt: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
  ...overrides,
})

const template = (overrides: Partial<PracticeTemplate> = {}): PracticeTemplate => ({
  id: 'template-1',
  name: 'Daily',
  description: null,
  totalDurationMinutes: 30,
  restBetweenExercises: false,
  restDurationSeconds: 0,
  longRestEveryNExercises: null,
  archived: false,
  blocks: [],
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
  ...overrides,
})

const localDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`

describe('CalendarPageComponent', () => {
  let comp: CalendarPageComponent
  let practiceSvc: {
    getByDate: Mock<(date: string) => Promise<Practice[]>>
    getUnscheduled: Mock<() => Promise<Practice[]>>
    getLabels: Mock<() => Promise<string[]>>
    generate: Mock<(templateId: string, count: number) => Promise<Practice[]>>
    start: Mock<(id: string) => Promise<Practice>>
    regenerate: Mock<(id: string) => Promise<Practice>>
    discard: Mock<(id: string) => Promise<void>>
    schedule: Mock<(id: string, date: string | null, label: string | null) => Promise<Practice>>
  }
  let templateSvc: { getAll: Mock<() => Promise<PracticeTemplate[]>> }
  let router: { navigate: Mock<() => Promise<boolean>> }
  let message: { add: Mock }
  let confirmation: { confirm: Mock }
  let panel: { show: Mock; hide: Mock; align: Mock }

  beforeEach(() => {
    practiceSvc = {
      getByDate: vi.fn<(date: string) => Promise<Practice[]>>().mockResolvedValue([]),
      getUnscheduled: vi
        .fn<() => Promise<Practice[]>>()
        .mockResolvedValue([
          practice({ id: 'paused', state: 'paused' }),
          practice({ id: 'unscheduled', templateId: null }),
        ]),
      getLabels: vi.fn<() => Promise<string[]>>().mockResolvedValue(['morning']),
      generate: vi
        .fn<(templateId: string, count: number) => Promise<Practice[]>>()
        .mockResolvedValue([practice({ id: 'generated' })]),
      start: vi
        .fn<(id: string) => Promise<Practice>>()
        .mockResolvedValue(practice({ id: 'started' })),
      regenerate: vi.fn<(id: string) => Promise<Practice>>().mockResolvedValue(practice()),
      discard: vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined),
      schedule: vi
        .fn<(id: string, date: string | null, label: string | null) => Promise<Practice>>()
        .mockResolvedValue(practice()),
    }
    templateSvc = {
      getAll: vi.fn<() => Promise<PracticeTemplate[]>>().mockResolvedValue([template()]),
    }
    router = { navigate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true) }
    message = { add: vi.fn() }
    confirmation = { confirm: vi.fn() }
    panel = { show: vi.fn(), hide: vi.fn(), align: vi.fn() }

    TestBed.configureTestingModule({
      providers: [
        { provide: PracticeService, useValue: practiceSvc },
        { provide: TemplateService, useValue: templateSvc },
        { provide: Router, useValue: router },
        { provide: MessageService, useValue: message },
        { provide: ConfirmationService, useValue: confirmation },
        {
          provide: TranslateService,
          useValue: { instant: vi.fn<(key: string) => string>((key) => key) },
        },
      ],
    })

    const env = TestBed.inject(EnvironmentInjector)
    comp = runInInjectionContext(env, () => new CalendarPageComponent())
    ;(comp as never as { sessionPanelRef: typeof panel }).sessionPanelRef = panel
    comp.currentDate.set(new Date(2026, 6, 5))
  })

  it('loads calendar, unscheduled stack, labels and templates on init', async () => {
    practiceSvc.getByDate.mockImplementation(async (date) =>
      date === '2026-07-05' ? [practice({ id: 'today', scheduledDate: date })] : [],
    )

    await comp.ngOnInit()

    expect(practiceSvc.getByDate).toHaveBeenCalledTimes(31)
    expect(comp.allCalendarPractices().get('2026-07-05')?.[0].id).toBe('today')
    expect(comp.unscheduledPractices().map((p) => p.id)).toEqual(['paused', 'unscheduled'])
    expect(comp.blockingPractice()?.id).toBe('paused')
    expect(comp.existingLabels()).toEqual(['morning'])
    expect(comp.templateOptions()).toEqual([{ value: 'template-1', label: 'Daily' }])
    expect(comp.templateNameById('template-1')).toBe('Daily')
  })

  it('builds month and week grids from the current date', () => {
    const monthWeeks = comp.calendarWeeks()
    expect(monthWeeks.length).toBe(5)
    expect(monthWeeks[0][0].dateStr).toBe('2026-06-29')

    comp.setView('week')
    const week = comp.calendarWeeks()[0]
    expect(week.map((d) => d.dateStr)).toEqual([
      '2026-06-29',
      '2026-06-30',
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-05',
    ])
  })

  it('shows duration and exercise count on the chip, adapting to label length', () => {
    // no label: always shows both
    const noLabel = practice({ label: null, totalDurationMinutes: 60, plannedExercises: [] })
    expect(comp.chipLabelText(noLabel)).toBeNull()
    expect(comp.chipShowDuration(noLabel)).toBe(true)
    expect(comp.chipShowCount(noLabel)).toBe(true)

    // short label (<= 8 chars): all three fit
    const shortLabel = practice({ label: 'Mañana' })
    expect(comp.chipLabelText(shortLabel)).toBe('Mañana')
    expect(comp.chipShowDuration(shortLabel)).toBe(true)
    expect(comp.chipShowCount(shortLabel)).toBe(true)

    // medium label (9-14 chars): exercise count dropped, duration kept
    const mediumLabel = practice({ label: 'Entrenamiento' }) // 13 chars
    expect(comp.chipLabelText(mediumLabel)).toBe('Entrenamiento')
    expect(comp.chipShowDuration(mediumLabel)).toBe(true)
    expect(comp.chipShowCount(mediumLabel)).toBe(false)

    // long label (> 14 chars): truncated with an ellipsis, duration and count both dropped
    const longLabel = practice({ label: 'Sesión de calentamiento' }) // 23 chars
    expect(comp.chipLabelText(longLabel)).toBe('Sesión de cale…')
    expect(comp.chipShowDuration(longLabel)).toBe(false)
    expect(comp.chipShowCount(longLabel)).toBe(false)
  })

  it('week view always shows duration and exercise count, no adaptive truncation (ADR-0074)', () => {
    comp.setView('week')
    const longLabel = practice({ label: 'Sesión de calentamiento' }) // 23 chars — would drop both in month view
    expect(comp.chipShowDuration(longLabel)).toBe(true)
    expect(comp.chipShowCount(longLabel)).toBe(true)
  })

  it('shows the snapshot template name on the chip only (chipTemplateText)', () => {
    expect(comp.chipTemplateText(practice({ snapshotTemplateName: 'Técnica diaria' }))).toBe(
      'Técnica diaria',
    )
    expect(comp.chipTemplateText(practice({ snapshotTemplateName: null }))).toBeNull()
    expect(comp.chipTemplateText(practice({ snapshotTemplateName: '' }))).toBeNull()
  })

  it('shows the overall rating on the chip only for completed practices (chipRatingText)', () => {
    expect(comp.chipRatingText(practice({ state: 'completed', overallRating: 4 }))).toBe('★ 4/5')
    expect(comp.chipRatingText(practice({ state: 'partially_completed', overallRating: 3 }))).toBe(
      '★ 3/5',
    )
    expect(comp.chipRatingText(practice({ state: 'completed', overallRating: null }))).toBeNull()
    expect(comp.chipRatingText(practice({ state: 'pending', overallRating: 5 }))).toBeNull()
  })

  it('moves the current period with prev and next', () => {
    comp.prev()
    expect(localDate(comp.currentDate())).toBe('2026-06-01')

    comp.next()
    expect(localDate(comp.currentDate())).toBe('2026-07-01')

    comp.setView('week')
    comp.currentDate.set(new Date(2026, 6, 5))
    comp.prev()
    expect(localDate(comp.currentDate())).toBe('2026-06-28')
    comp.next()
    expect(localDate(comp.currentDate())).toBe('2026-07-05')
  })

  it('opens single date generation only on empty day cells', () => {
    const emptyDay = {
      date: new Date(2026, 6, 5),
      dateStr: '2026-07-05',
      isCurrentMonth: true,
      isToday: false,
      practices: [],
    }
    comp.onDayCellClick(emptyDay, { target: document.createElement('td') } as never)
    expect(comp.singleDateTarget()).toBe('2026-07-05')
    expect(comp.singleDateDialogVisible).toBe(true)

    comp.singleDateDialogVisible = false
    const chip = document.createElement('span')
    chip.classList.add('practice-chip')
    comp.onDayCellClick({ ...emptyDay, practices: [practice()] }, { target: chip } as never)
    expect(comp.singleDateDialogVisible).toBe(false)
  })

  it('handles hover and click panel modes', () => {
    const item = practice()
    comp.onChipHover(item, new MouseEvent('mouseenter'))
    expect(comp.selectedPractice()).toBe(item)
    expect(comp.panelMode()).toBe('info')
    expect(panel.show).toHaveBeenCalled()

    comp.onPracticeChipClick(item, { stopPropagation: vi.fn() } as never)
    expect(comp.panelMode()).toBe('actions')
  })

  it('ignores hover on other chips while a panel is anchored (actions mode)', () => {
    const first = practice({ id: 'first' })
    const second = practice({ id: 'second' })

    comp.onPracticeChipClick(first, { stopPropagation: vi.fn() } as never)
    expect(comp.selectedPractice()).toBe(first)
    expect(comp.panelMode()).toBe('actions')

    comp.onChipHover(second, new MouseEvent('mouseenter'))
    expect(comp.selectedPractice()).toBe(first)
    expect(comp.panelMode()).toBe('actions')
  })

  it('clicking a different chip while one is anchored replaces the anchor', () => {
    const first = practice({ id: 'first' })
    const second = practice({ id: 'second' })

    comp.onPracticeChipClick(first, { stopPropagation: vi.fn() } as never)
    comp.onPracticeChipClick(second, { stopPropagation: vi.fn() } as never)

    expect(comp.selectedPractice()).toBe(second)
    expect(comp.panelMode()).toBe('actions')
  })

  it('clicking the same anchored chip again toggles the panel closed and resets state synchronously', () => {
    const item = practice()
    comp.onPracticeChipClick(item, { stopPropagation: vi.fn() } as never)
    expect(comp.panelMode()).toBe('actions')

    comp.onPracticeChipClick(item, { stopPropagation: vi.fn() } as never)
    expect(panel.hide).toHaveBeenCalled()
    // Regression guard: PrimeNG's own (onHide) only fires once its close
    // animation finishes (up to ~1-2s later) — closePanel() must not rely
    // on it, or hover stays blocked by the anchor guard in the meantime.
    expect(comp.panelMode()).toBe('info')
    expect(comp.selectedPractice()).toBeNull()
  })

  it('does not block hover on other chips right after a click-close (no anchor lingers)', () => {
    const first = practice({ id: 'first' })
    const second = practice({ id: 'second' })

    comp.onPracticeChipClick(first, { stopPropagation: vi.fn() } as never)
    comp.onPracticeChipClick(first, { stopPropagation: vi.fn() } as never) // toggle-close

    comp.onChipHover(second, new MouseEvent('mouseenter'))
    expect(comp.selectedPractice()).toBe(second)
    expect(comp.panelMode()).toBe('info')
  })

  it('resets panel mode and selection when the popover hides itself', () => {
    const item = practice()
    comp.onPracticeChipClick(item, { stopPropagation: vi.fn() } as never)
    expect(comp.panelMode()).toBe('actions')

    comp.onPanelHide()
    expect(comp.panelMode()).toBe('info')
    expect(comp.selectedPractice()).toBeNull()
  })

  it('generates, starts, regenerates and discards practices', async () => {
    await comp.generateUnscheduled()
    expect(practiceSvc.generate).not.toHaveBeenCalled()

    comp.selectedTemplateId = 'template-1'
    comp.generateCount = 2
    await comp.generateUnscheduled()
    expect(practiceSvc.generate).toHaveBeenCalledWith('template-1', 2)
    expect(practiceSvc.getUnscheduled).toHaveBeenCalled()

    await comp.start(practice({ id: 'practice-1' }))
    expect(practiceSvc.start).toHaveBeenCalledWith('practice-1')
    expect(router.navigate).toHaveBeenCalledWith(['/practices', 'started', 'execute'])

    comp.navigate(practice({ id: 'practice-2' }))
    expect(router.navigate).toHaveBeenCalledWith(['/practices', 'practice-2', 'execute'])

    await comp.regenerateUnscheduled('practice-1')
    expect(practiceSvc.regenerate).toHaveBeenCalledWith('practice-1')

    await comp.discard('practice-1')
    expect(practiceSvc.discard).toHaveBeenCalledWith('practice-1')
  })

  it('schedules and reschedules selected practices', async () => {
    comp.openScheduleDialog(practice({ id: 'practice-1' }))
    expect(comp.scheduleDialogVisible).toBe(true)

    comp.scheduleDate = new Date(2026, 6, 6)
    comp.scheduleLabel = 'morning'
    await comp.saveSchedule()
    expect(practiceSvc.schedule).toHaveBeenCalledWith('practice-1', '2026-07-06', 'morning')
    expect(comp.scheduleDialogVisible).toBe(false)

    const selected = practice({ id: 'practice-2', scheduledDate: '2026-07-07', label: 'evening' })
    comp.selectedPractice.set(selected)
    comp.panelReschedule()
    expect(comp.rescheduleDialogVisible).toBe(true)
    expect(comp.rescheduleLabel).toBe('evening')

    comp.rescheduleDate = new Date(2026, 6, 8)
    comp.rescheduleLabel = ''
    await comp.saveReschedule()
    expect(practiceSvc.schedule).toHaveBeenCalledWith('practice-2', '2026-07-08', null)
  })

  it('shows errors when scheduling fails', async () => {
    practiceSvc.schedule.mockRejectedValueOnce(new Error('nope'))
    comp.openScheduleDialog(practice())
    comp.scheduleDate = new Date(2026, 6, 6)

    await comp.saveSchedule()

    expect(message.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('executes panel regenerate and delete confirmations', async () => {
    comp.selectedPractice.set(
      practice({
        id: 'old',
        templateId: 'template-1',
        scheduledDate: '2026-07-05',
        label: 'morning',
      }),
    )

    comp.panelRegenerate()
    const regenerateConfig = confirmation.confirm.mock.calls[0][0] as {
      accept: () => Promise<void>
    }
    await regenerateConfig.accept()

    expect(practiceSvc.discard).toHaveBeenCalledWith('old')
    expect(practiceSvc.generate).toHaveBeenCalledWith('template-1', 1)
    expect(practiceSvc.schedule).toHaveBeenCalledWith('generated', '2026-07-05', 'morning')
    expect(panel.hide).toHaveBeenCalled()
    // closePanel() resets synchronously — doesn't wait for PrimeNG's onHide
    expect(comp.selectedPractice()).toBeNull()
    expect(comp.panelMode()).toBe('info')

    comp.selectedPractice.set(practice({ id: 'other' }))
    comp.panelDelete()
    const deleteConfig = confirmation.confirm.mock.calls[1][0] as { accept: () => Promise<void> }
    await deleteConfig.accept()

    expect(practiceSvc.discard).toHaveBeenCalledWith('other')
    expect(comp.selectedPractice()).toBeNull()
  })

  it('starts or navigates from the panel depending on state', () => {
    comp.selectedPractice.set(practice({ id: 'running', state: 'paused' }))
    comp.panelStartAndClose()
    expect(router.navigate).toHaveBeenCalledWith(['/practices', 'running', 'execute'])

    comp.selectedPractice.set(practice({ id: 'new', state: 'pending' }))
    comp.panelStartAndClose()
    expect(practiceSvc.start).toHaveBeenCalledWith('new')
  })
})
