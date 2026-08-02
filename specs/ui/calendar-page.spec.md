# CalendarPage

First spec written for this page — it had none before. Documents the page as it exists today
(both tabs, the Calendario grid, the hover/click side panel, and the three generation/discard
dialogs it composes) plus the week-view chip redesign decided in a `/grill-with-docs` session on
2026-08-02, which expands the detail shown per practice in week view only (see ADR-0074, which
narrows ADR-0057's "no template name on the calendar" exclusion to month view).

## Metadata

- **Type**: page
- **Selector**: `app-calendar-page`
- **File**: `frontend/src/app/infrastructure/practices/calendar-page.component.ts`
- **Route**: `/calendar`

## Purpose

The Practice Calendar (`Planificar` nav section): a two-tab page showing Scheduled Practices on a
month or week grid ("Calendario" tab) and unscheduled pending Practices as a card list ("Sin
fecha" tab, the Practice Stack), with bulk/single-date generation, bulk discard, per-practice
scheduling, and the usual practice actions (start/resume, reschedule, regenerate, discard).

**Known pre-existing issues, not addressed by this spec** (documented here because a spec must
describe the page as it actually behaves, not as it should): the side panel's `templateNameById()`
does a _live_ lookup through the currently-loaded template list rather than reading
`Practice.snapshotTemplateName` — the field ADR-0057 added specifically so a Practice's shown
template name stays stable if the template is later renamed; this diverges from that intent. The
weekday header (`weekDays`) is a hardcoded Spanish literal array rather than going through
`| translate`, even though matching `calendar.weekday.*` i18n keys already exist unused. Neither
is touched here.

## State

- `activeTab = signal<'calendar' | 'unscheduled'>('calendar')`
- `viewMode = signal<'month' | 'week'>('month')`
- `currentDate = signal(new Date())` — the month/week currently displayed
- `today = new Date()` — captured once, not reactive (fine: the page doesn't stay open across a
  midnight rollover in practice)
- `allCalendarPractices = signal<Map<string, Practice[]>>(new Map())` — keyed by `dateStr`
  (`YYYY-MM-DD`), only dates with ≥1 practice are present
- `unscheduledPractices = signal<Practice[]>([])`
- `existingLabels = signal<string[]>([])` — previously-used `label` values, offered as chips in
  both the schedule and reschedule dialogs
- `blockingPractice = computed<Practice | null>(...)` — the first unscheduled practice in
  `in_progress`/`paused` state, if any (only one Practice can be active at a time — see CONTEXT.md
  Practice)
- `weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']` — hardcoded, see note above
- `templates = signal<PracticeTemplate[]>([])`
- `templateOptions = signal<{ value: string; label: string }[]>([])` — for the "Sin fecha" tab's
  template `p-select`
- `templateMap = signal<Map<string, string>>(new Map())` (private) — id → name, backs
  `templateNameById()`
- `periodLabel = computed<string>(...)` — month view: `"febrero 2026"` (`toLocaleDateString('es-ES',
{ month: 'long', year: 'numeric' })`); week view: `"2 feb – 8 feb 2026"` (`day`+`month: 'short'`
  on the start, same plus `year: 'numeric'` on the end, en dash `–` joiner)
- `calendarWeeks = computed<CalendarDay[][]>(...)` — week view: always exactly one row of 7
  `CalendarDay`s (Monday-start), every one `isCurrentMonth: true`; month view: the full grid
  including leading/trailing days from adjacent months (`isCurrentMonth: false`), chunked into
  rows of 7
  - `CalendarDay = { date: Date; dateStr: string; isCurrentMonth: boolean; isToday: boolean;
practices: Practice[] }`
- `generateCount = 1`, `selectedTemplateId = ''` — "Sin fecha" tab's generate row (plain fields,
  not signals — bound via `[(ngModel)]`)
- `scheduleDialogVisible = false`, `scheduleDate: Date | null = null`, `scheduleLabel = ''`,
  `schedulingPracticeId: string | null = null` (private) — schedule dialog (assign a date to an
  unscheduled practice)
- `bulkDialogVisible = false` — wired to `<app-bulk-generate-dialog>`, see its own spec
- `discardDialogVisible = false` — wired to `<app-bulk-discard-dialog>`, see its own spec
- `singleDateTarget = signal<string | null>(null)`, `singleDateDialogVisible = false` — wired to
  `<app-single-date-generate-dialog>`, see its own spec
- `selectedPractice = signal<Practice | null>(null)`, `panelMode = signal<'info' | 'actions'>
('info')`, `hideTimer: ReturnType<typeof setTimeout> | null = null` (private) — the hover/click
  side panel, see Interactions
- `rescheduleDialogVisible = false`, `rescheduleDate: Date | null = null`, `rescheduleLabel = ''`,
  `reschedulingPracticeId: string | null = null` (private) — reschedule dialog, opened from the
  side panel's "Reprogramar" action
- `sessionPanelRef: Popover` (`@ViewChild('sessionPanel')`)
- `practiceSvc = inject(PracticeService)`, `templateSvc = inject(TemplateService)`,
  `messageService = inject(MessageService)`, `confirmationService = inject(ConfirmationService)`,
  `t = inject(TranslateService)`, `router = inject(Router)` (protected)

### Constants

```typescript
// Calendar chip adaptive info by label length (issue #337) — month view only (see Interactions).
private static readonly CHIP_LABEL_SHORT_MAX = 8
private static readonly CHIP_LABEL_MEDIUM_MAX = 14
```

## Template

```
p-toast
p-confirmdialog

div.tabs
  button.tab-btn [class.active]="activeTab() === 'calendar'" (click): activeTab.set('calendar')
    → 'calendar.tab.calendar' | translate
  button.tab-btn [class.active]="activeTab() === 'unscheduled'" (click): activeTab.set('unscheduled')
    → 'calendar.tab.unscheduled' | translate
    @if (unscheduledPractices().length > 0) {
      span.badge.badge-neutral → unscheduledPractices().length
    }

div.tab-content
  @if (activeTab() === 'calendar') {
    div.calendar-header
      div (chevrons)
        p-button [text] icon="pi pi-chevron-left" (onClick): prev()
        div.calendar-header-center
          span.calendar-title → periodLabel()
        p-button [text] icon="pi pi-chevron-right" (onClick): next()
      div (right side)
        div.view-toggle
          button.view-toggle-btn [class.active]="viewMode() === 'month'" (click): setView('month')
            → 'calendar.view.month' | translate
          button.view-toggle-btn [class.active]="viewMode() === 'week'" (click): setView('week')
            → 'calendar.view.week' | translate
        p-button icon="pi pi-plus" [label]="'calendar.bulk_generate.btn' | translate" size="small"
          (onClick): openBulkDialog()
        p-button [text] severity="danger" icon="pi pi-trash"
          [label]="'calendar.bulk_discard.btn' | translate" size="small"
          (onClick): discardDialogVisible = true

    div.calendar-grid-wrapper [class.calendar-grid-wrapper--week]="viewMode() === 'week'"
      table.calendar-grid
        thead
          tr
            @for (d of weekDays; track d) { th → d }
        tbody
          @for (week of calendarWeeks(); track $index) {
            tr
              @for (day of week; track day.dateStr) {
                td.calendar-cell
                  [class.other-month]="!day.isCurrentMonth"
                  [class.today]="day.isToday"
                  [class.calendar-cell--week]="viewMode() === 'week'"
                  (click): onDayCellClick(day, $event)

                  div.day-number → day.date.getDate()
                  @for (p of day.practices; track p.id) {
                    span.practice-chip
                      [class.pending]="p.state === 'pending'"
                      [class.completed]="p.state === 'completed' || p.state === 'partially_completed'"
                      [class.practice-chip--week]="viewMode() === 'week'"
                      (mouseenter): onChipHover(p, $event)
                      (mouseleave): onChipLeave()
                      (click): onPracticeChipClick(p, $event)

                      @if (p.state === 'completed' || p.state === 'partially_completed') { ✓ }
                      @if (chipLabelText(p); as labelText) {
                        span.chip-label → labelText
                      }
                      @if (viewMode() === 'week' && chipTemplateText(p); as templateText) {
                        span.chip-template → templateText
                      }
                      @if (chipShowDuration(p)) {
                        span.chip-metric: i.pi.pi-clock + p.totalDurationMinutes + "'"
                      }
                      @if (chipShowCount(p)) {
                        span.chip-metric: i.pi.pi-list + p.plannedExercises.length
                      }
                      @if (viewMode() === 'week' && chipRatingText(p); as ratingText) {
                        span.chip-rating → ratingText
                      }
                  }
              }
          }
  }

  @if (activeTab() === 'unscheduled') {
    div
      div.generate-row
        label → 'practice.select_template' | translate
        p-select [(ngModel)]="selectedTemplateId" [options]="templateOptions()" optionValue="value"
          optionLabel="label" [placeholder]="'practice.choose' | translate"
        p-inputnumber [(ngModel)]="generateCount" [min]="1" [max]="10"
        p-button [label]="'practice.generate' | translate" [disabled]="!selectedTemplateId"
          (onClick): generateUnscheduled()

      @if (blockingPractice(); as bp) {
        p → 'practice.blocked_by_active' | translate + " #" + bp.id.slice(0, 8)
      }

      @if (unscheduledPractices().length === 0) {
        div.empty-state
          p → 'calendar.unscheduled.empty' | translate
      }

      @for (p of unscheduledPractices(); track p.id) {
        div.practice-card
          div.card-header
            span.card-title → 'practice.practice' | translate + " #" + p.id.slice(0, 8)
            span.card-meta → "— " + p.totalDurationMinutes + " " + ('practice.minutes' | translate)
            span.card-meta → "— " + p.plannedExercises.length + " " + ('practice.exercises' | translate)
            @if (p.isOutdated) {
              p-tag [value]="'practice.outdated' | translate" severity="warn"
                icon="pi pi-exclamation-triangle"
            }

          ul.chips-list
            @for (pe of p.plannedExercises; track pe.id) {
              li
                p-tag severity="secondary"
                  span
                    → pe.snapshotExerciseName
                    @if (pe.snapshotVariationName) { em → " — " + pe.snapshotVariationName }
                    span.chip-reason
                      → "(" + pe.snapshotDifficulty + "/5"
                        @if (pe.snapshotBpm) { → ", " + pe.snapshotBpm + " BPM" }
                        → " — " + formatSecs(pe.plannedDurationSeconds) + ")"
            }

          div.card-actions
            @if (p.state === 'in_progress' || p.state === 'paused') {
              p-button [label]="'practice.resume' | translate" icon="pi pi-play" (onClick): navigate(p)
            } @else {
              p-button [label]="'practice.start' | translate" [disabled]="!!blockingPractice()"
                (onClick): start(p)
            }
            p-button [label]="'calendar.schedule' | translate" icon="pi pi-calendar" severity="secondary"
              [outlined] size="small" (onClick): openScheduleDialog(p)
            p-button [label]="'practice.regenerate' | translate" icon="pi pi-refresh" severity="secondary"
              [outlined] size="small" (onClick): regenerateUnscheduled(p.id)
            p-button [label]="'practice.discard' | translate" icon="pi pi-times" severity="danger"
              [outlined] size="small" (onClick): discard(p.id)
      }
  }

// ─── Schedule dialog ───
p-dialog [(visible)]="scheduleDialogVisible" [header]="'calendar.schedule_dialog.title' | translate"
  [modal] [style]="{ width: '380px' }"
  div.dialog-field
    label → 'calendar.schedule_dialog.date' | translate
    p-datepicker [(ngModel)]="scheduleDate" dateFormat="yy-mm-dd" [showIcon] appendTo="body"
  div.dialog-field
    label → 'calendar.schedule_dialog.label' | translate
    input[pInputText] [(ngModel)]="scheduleLabel"
      [placeholder]="'calendar.schedule_dialog.label_placeholder' | translate"
    @if (existingLabels().length > 0) {
      div.label-chips
        @for (lbl of existingLabels(); track lbl) {
          button.label-chip type="button" (click): scheduleLabel = lbl → lbl
        }
    }
  ng-template #footer
    p-button [label]="'action.cancel' | translate" severity="secondary" [outlined]
      (onClick): scheduleDialogVisible = false
    p-button [label]="'calendar.schedule_dialog.save' | translate" [disabled]="!scheduleDate"
      (onClick): saveSchedule()

app-bulk-generate-dialog [(visible)]="bulkDialogVisible" (generated): onBulkGenerated()
app-bulk-discard-dialog [(visible)]="discardDialogVisible" (discarded): onBulkDiscarded()
app-single-date-generate-dialog [(visible)]="singleDateDialogVisible" [date]="singleDateTarget()"
  (generated): onBulkGenerated()

// ─── Side panel (hover/click on a chip) ───
p-popover #sessionPanel (onHide): onPanelHide()
  @if (selectedPractice(); as sp) {
    div.side-panel (mouseenter): cancelHide() (mouseleave): onPanelLeave()
      @if (sp.label) { div.panel-label → sp.label }
      div.panel-title → templateNameById(sp.templateId)
      div.panel-meta
        → sp.totalDurationMinutes + " " + ('practice.minutes' | translate) + " · "
        → sp.plannedExercises.length + " " + ('practice.exercises' | translate)

      @if (panelMode() === 'info') {
        div.panel-click-hint: i.pi.pi-mouse + 'calendar.panel.click_hint' | translate
      }

      @if (panelMode() === 'actions') {
        hr.panel-divider
        div.panel-actions
          @if (sp.state === 'pending' || sp.state === 'in_progress' || sp.state === 'paused') {
            p-button [text] icon="pi pi-play"
              [pTooltip]="sp.state === 'pending' ? ('practice.start'|translate) : ('practice.resume'|translate)"
              tooltipPosition="bottom" (onClick): panelStartAndClose()
          }
          @if (sp.state !== 'completed' && sp.state !== 'partially_completed') {
            p-button [text] severity="secondary" icon="pi pi-calendar"
              [pTooltip]="'calendar.panel.reschedule' | translate" tooltipPosition="bottom"
              (onClick): panelReschedule()
            p-button [text] severity="secondary" icon="pi pi-refresh"
              [pTooltip]="'calendar.panel.regenerate' | translate" tooltipPosition="bottom"
              (onClick): panelRegenerate()
          }
          p-button [text] severity="danger" icon="pi pi-trash"
            [pTooltip]="'practice.discard' | translate" tooltipPosition="bottom"
            (onClick): panelDelete()
      }
  }

// ─── Reschedule dialog (from side panel) ───
p-dialog [(visible)]="rescheduleDialogVisible" [header]="'calendar.panel.reschedule' | translate"
  [modal] [style]="{ width: '380px' }"
  (same two dialog-field blocks as the schedule dialog, bound to rescheduleDate/rescheduleLabel)
  ng-template #footer
    p-button [label]="'action.cancel' | translate" severity="secondary" [outlined]
      (onClick): rescheduleDialogVisible = false
    p-button [label]="'action.save' | translate" [disabled]="!rescheduleDate"
      (onClick): saveReschedule()
```

`chipTemplateText`/`chipRatingText` and the `.calendar-grid-wrapper`/`.calendar-cell--week`/
`.practice-chip--week` modifier classes are new (this session); everything else above already
exists exactly as shown. Month view renders with none of the `--week` modifier classes and never
calls `chipTemplateText`/`chipRatingText` — its chip content and CSS are **byte-for-byte
unchanged** by this redesign.

## Interactions

- **ngOnInit**: `Promise.all([loadCalendarPeriod(), loadUnscheduled(), loadLabels(),
loadTemplates()])`.
- **setView(mode)**: `viewMode.set(mode)` → `loadCalendarPeriod()`.
- **prev() / next()**: month view moves `currentDate` by ±1 calendar month (`setMonth`); week view
  moves it by ±7 days. Either way, re-runs `loadCalendarPeriod()`.
- **loadCalendarPeriod()** (private): builds the list of `dateStr`s covering the visible period
  (7 days for week, every day in the month for month view), then `Promise.all`s one
  `practiceSvc.getByDate(dateStr)` call per date, populating `allCalendarPractices` (a date is
  omitted from the map entirely if it has zero practices — `calendarWeeks()` falls back to `[]`
  via `practicesMap.get(dateStr) ?? []`).
- **calendarWeeks** (computed): see State above for the week/month branching. `weekStart(d)`
  (private): Monday-start week boundary for any date (`d.getDay()`-based offset, `0` (Sunday) maps
  to `-6`).
- **onDayCellClick(day, event)**: ignored if the click landed on a `.practice-chip` (event bubbles
  from the chip's own handlers, checked via `event.target.classList.contains('practice-chip')`);
  if the day has zero practices, opens the single-date generate dialog for that date
  (`singleDateTarget.set(day.dateStr)`, `singleDateDialogVisible = true`) — a day that already has
  practices does nothing on cell click (only its chips are clickable).
- **chipLabelText(p)**: `null` if `p.label` is unset; otherwise `p.label`, truncated to
  `CHIP_LABEL_MEDIUM_MAX` (14) chars with a trailing `…` if longer. **Unchanged by this session** —
  applies identically in both views.
- **chipShowDuration(p)** / **chipShowCount(p)**: in month view, unchanged adaptive behavior
  (issue #337) — `chipShowDuration` is `true` when there's no label or the label is ≤14 chars;
  `chipShowCount` is `true` when there's no label or the label is ≤8 chars (count is the first
  thing dropped as the label gets longer). **In week view, both return `true` unconditionally** —
  no adaptive truncation, per this session's decision (see ADR-0074): duration and exercise count
  are always shown alongside the label.
- **chipTemplateText(p)** (new): returns `p.snapshotTemplateName` — `null`/empty renders nothing
  (`@if`-gated in the template, same pattern as `chipLabelText`). Deliberately reads the snapshot
  field, not a live `templateId` lookup — see the Purpose section's note on `templateNameById`'s
  pre-existing divergence from this, which this method does not repeat. Only called when
  `viewMode() === 'week'`.
- **chipRatingText(p)** (new): `null` unless `(p.state === 'completed' || p.state ===
'partially_completed') && p.overallRating`; when applicable, returns `` `★ ${p.overallRating}/5` ``
  — same plain-text convention already used for read-only rating display elsewhere in the app
  (`practice-history.component.ts`), not a filled/outline star row. Only called when `viewMode()
=== 'week'`.
- **onChipHover(practice, event)**: no-op while `panelMode() === 'actions'` (an already-clicked
  panel stays anchored — hovering a different chip on the way to the panel's own buttons must not
  hijack it). Otherwise: clears any pending hide timer, sets `selectedPractice`/`panelMode('info')`,
  shows the popover anchored to the hovered chip.
- **onChipLeave()**: if `panelMode() === 'info'` (a hover-only panel, not one pinned by a click),
  schedules `sessionPanelRef.hide()` after a 180ms grace timer (lets the mouse travel from the
  chip onto the popover itself without it flickering closed).
- **onPracticeChipClick(practice, event)**: `event.stopPropagation()` (prevents `onDayCellClick`
  from also firing). Clicking the _same_ chip that's already pinned in `'actions'` mode toggles the
  panel closed. Otherwise pins it: `selectedPractice.set(practice)`, `panelMode.set('actions')`,
  shows the popover.
- **cancelHide()** / **onPanelLeave()**: mirror `onChipHover`/`onChipLeave`'s hide-timer dance for
  mouse movement over the popover's own content itself.
- **onPanelHide()**: PrimeNG's own `(onHide)` callback (fires on outside-click/Escape, after the
  close animation completes) — clears the hide timer and resets `panelMode`/`selectedPractice`.
- **closePanel()** (private): the component's _own_ dismissal path (as opposed to PrimeNG's) —
  resets `panelMode`/`selectedPractice` immediately (not waiting ~1-2s for PrimeNG's animation-gated
  `onHide`) before calling `sessionPanelRef.hide()`, so `onChipHover`'s anchor guard doesn't keep
  blocking hover on other chips during that window.
- **templateNameById(id)**: `''` if `id` is `null`; otherwise `templateMap().get(id) ??
id.slice(0, 8)` (falls back to a truncated id if the template was deleted) — used only by the
  side panel's title line, unchanged by this session (see Purpose note on its live-lookup
  divergence from `snapshotTemplateName`).
- **generateUnscheduled()**: no-op if no template selected; `practiceSvc.generate(selectedTemplateId,
generateCount)` → `loadUnscheduled()`.
- **start(practice)**: `practiceSvc.start(practice.id)` → navigate to
  `/practices/:startedId/execute`.
- **navigate(practice)**: navigate straight to `/practices/:id/execute` (already-active practice,
  no `start()` call needed).
- **regenerateUnscheduled(id)**: `practiceSvc.regenerate(id)` → `loadUnscheduled()`.
- **discard(id)**: `practiceSvc.discard(id)` → `Promise.all([loadUnscheduled(),
loadCalendarPeriod()])`.
- **openScheduleDialog(practice)**: sets `schedulingPracticeId`, resets `scheduleDate`/
  `scheduleLabel`, opens the dialog.
- **saveSchedule()**: no-op if no `schedulingPracticeId`/`scheduleDate`. `practiceSvc.schedule(id,
dateStr, scheduleLabel || null)` → closes dialog → `Promise.all([loadCalendarPeriod(),
loadUnscheduled(), loadLabels()])`. On error: `messageService.add({ severity: 'error', summary:
t('common.error'), detail: t('calendar.schedule_error') })`.
- **openBulkDialog()**: `bulkDialogVisible = true`.
- **onBulkGenerated()** / **onBulkDiscarded()**: both `Promise.all([loadCalendarPeriod(),
loadLabels()])` (discard doesn't currently also reload `unscheduledPractices` — bulk
  generate/discard only ever touch _scheduled_ practices, so that's correct as-is).
- **panelStartAndClose()**: closes the panel, then `navigate()` (if already active) or `start()`
  the selected practice.
- **panelReschedule()**: closes the panel, pre-fills `rescheduleDate`/`rescheduleLabel` from the
  selected practice's current `scheduledDate`/`label`, opens the reschedule dialog.
- **saveReschedule()**: same shape as `saveSchedule()`, targeting `reschedulingPracticeId` — on
  success, `Promise.all([loadCalendarPeriod(), loadLabels()])` (does not reload
  `unscheduledPractices` — rescheduling only applies to already-scheduled practices reached via the
  panel). Same error toast as `saveSchedule()`.
- **panelRegenerate()**: `confirmationService.confirm` with `calendar.panel.regenerate_confirm`. On
  accept: discards the current practice, generates one new practice from the same
  `templateId` (only if the original had one), re-schedules it onto the same date/label if the
  original had a `scheduledDate`, closes the panel, reloads the calendar period. On error: toast
  with `calendar.panel.regenerate_error`.
- **panelDelete()**: `confirmationService.confirm` with `calendar.panel.delete_confirm`. On accept:
  `practiceSvc.discard(id)`, closes panel, `Promise.all([loadCalendarPeriod(),
loadUnscheduled()])`. On error: toast with `calendar.panel.delete_error`.
- **formatSecs(secs)**: `` `${minutes}:${String(seconds).padStart(2, '0')}` ``, used only in the
  "Sin fecha" tab's per-exercise chip reason text.

## Layout

### Tabs

`.tabs`: flex row, `border-bottom: 1px solid var(--surface-border)`, `padding: 0 24px`. Each
`.tab-btn`: `padding: 12px 20px`, no background, `border-bottom: 2px solid transparent`; `.active`
switches text and border-bottom to `var(--primary-color)`.

### Calendario tab header

`.calendar-header`: flex row, `justify-content: space-between`. Left group: prev/next chevron
buttons flanking `.calendar-title` (`min-width: 220px`, centered, capitalized via CSS
`text-transform`). Right group: `.view-toggle` (bordered pill containing the Mes/Semana buttons,
active one filled `var(--primary-color)`) + "Generar" primary button + "Limpiar rango" danger text
button.

### Calendar grid

`table.calendar-grid`, `width: 100%`, `border-collapse: collapse`. Header row: centered, uppercase,
11px, `var(--text-color-secondary)`. Each `.calendar-cell`: bordered, `vertical-align: top`,
`padding: 6px`, `width: calc(100% / 7)`, hover background `var(--surface-hover)`. `.other-month`
(month view leading/trailing days): dimmed (`opacity: 0.5`, ground background). `.today .day-number`:
filled circle in `var(--primary-color)`.

**Week view sizing (new)**: `.calendar-cell--week` overrides `min-height` to `160px` (from the
shared rule's `80px`). `.practice-chip--week` switches the chip from `display: block` +
single-line ellipsis truncation to a vertical flex stack (`display: flex; flex-direction: column;
gap: 2px`) with `padding: 8px 10px` and `font-size: 12px` (from the shared rule's `2px 6px`/`11px`)
— every child line (`chip-label`, `chip-template`, the `chip-metric` row, `chip-rating`) lays out
top-to-bottom instead of being squeezed onto one truncated line. `.chip-template`: `color:
var(--text-color-secondary)`, `font-size: 11px` — visually secondary to the label above it, no
text prefix. `.chip-rating`: `text-align: right`, `font-size: 11px`, `color:
var(--text-color-secondary)` — last line, right-aligned.

### Side panel (popover)

`.side-panel`: `min-width: 180px; max-width: 220px`. `.panel-label`: small uppercase pill in
`var(--primary-color)` on a tinted background. `.panel-title`: 13px, weight 700. `.panel-meta`:
11px, secondary color. `.panel-click-hint`: 10px, secondary color, 60% opacity, mouse icon +
"Clic para acciones". `.panel-actions`: icon-only ghost buttons in a row, separated from the
title/meta block by `.panel-divider` (a plain `<hr>`).

### Sin fecha tab

Each `.practice-card`: bordered card, `padding: 16px 20px`. `.card-header`: flex row wrapping
title + meta text + outdated tag. `.chips-list`: wrapped flex row of `p-tag` per planned exercise.
`.card-actions`: flex row of action buttons.

## Responsive

| Element                                       | Mobile (< 768px)                                                                                                                                                                                                                        | Desktop (≥ 768px)                                      |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `.tab-content`                                | `padding: 16px`                                                                                                                                                                                                                         | `padding: 24px`                                        |
| `.tabs`                                       | `padding: 0 16px`                                                                                                                                                                                                                       | `padding: 0 24px`                                      |
| `.calendar-cell` (month view)                 | `min-height: 48px; padding: 4px`                                                                                                                                                                                                        | `min-height: 80px; padding: 6px`                       |
| `.calendar-cell--week` (new)                  | Same `min-height: 160px`/`padding: 6px` as desktop — see wrapper below                                                                                                                                                                  | `min-height: 160px`                                    |
| `.calendar-grid-wrapper--week` (new)          | `overflow-x: auto`; `table.calendar-grid` inside gets `min-width: 980px` (7 × `min-width: 140px` per `.calendar-cell--week`) so no column compresses below a readable width — the user scrolls horizontally to see the rest of the week | No wrapper effect — grid already fits at `width: 100%` |
| `.calendar-grid-wrapper` (month, no `--week`) | No scroll wrapper — month view is unaffected, same as today                                                                                                                                                                             | Same as today                                          |
| `.card-meta`                                  | `display: none`                                                                                                                                                                                                                         | visible                                                |
| `.calendar-title`                             | `min-width: 0; font-size: 15px`                                                                                                                                                                                                         | `min-width: 220px; font-size: 18px`                    |

Week view's mobile horizontal-scroll wrapper is new (this session); every other row in this table
documents pre-existing behavior, unchanged.

## Loading state

No page-level skeleton — the grid/cards render as soon as their signals populate; there is no
explicit `loading` signal or spinner today. (This is existing behavior, not something this session
introduces or changes.)

## Empty states

- **Sin fecha tab, no unscheduled practices**: `div.empty-state` with `p` text
  `calendar.unscheduled.empty`.
- **Calendar day with zero practices**: no chip renders; clicking the bare cell opens the
  single-date generate dialog (see `onDayCellClick`).
- **Week/month view, zero practices across every visible day**: no dedicated empty state — the
  grid itself still renders (empty cells), same as today.

## CSS classes (component-scoped)

Only classes that are new or change behavior for the week-view redesign are defined here in full —
every other class already exists in the component's own `styles` array exactly as described in
Layout above and is not repeated.

```css
.calendar-grid-wrapper--week {
  overflow-x: auto;
}

.calendar-cell--week {
  min-height: 160px;
}

.practice-chip--week {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  font-size: 12px;
  white-space: normal; /* overrides the shared rule's nowrap/ellipsis truncation */
}

.chip-template {
  color: var(--text-color-secondary);
  font-size: 11px;
}

.chip-rating {
  text-align: right;
  font-size: 11px;
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .calendar-grid-wrapper--week table.calendar-grid {
    min-width: 980px; /* 7 × 140px per column, keeps week-view chip content readable */
  }
  .calendar-cell--week {
    min-width: 140px;
  }
}
```

## i18n keys

No new i18n keys — `chipTemplateText` renders a raw snapshot string (no label), and
`chipRatingText` follows the existing app-wide convention of a hardcoded `★ N/5` pattern (see
`practice-history.component.ts`), not a translated string. All keys already used by the
pre-existing parts of this page (unchanged by this session):

| Key                                          | Spanish                                                                           |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `calendar.tab.calendar`                      | Calendario                                                                        |
| `calendar.tab.unscheduled`                   | Sin fecha                                                                         |
| `calendar.view.month`                        | Mes                                                                               |
| `calendar.view.week`                         | Semana                                                                            |
| `calendar.bulk_generate.btn`                 | Generar                                                                           |
| `calendar.bulk_discard.btn`                  | Limpiar rango                                                                     |
| `calendar.schedule`                          | Programar                                                                         |
| `calendar.schedule_dialog.title`             | Programar práctica                                                                |
| `calendar.schedule_dialog.date`              | Fecha                                                                             |
| `calendar.schedule_dialog.label`             | Franja (opcional)                                                                 |
| `calendar.schedule_dialog.label_placeholder` | Ej. Mañana, Tarde...                                                              |
| `calendar.schedule_dialog.save`              | Programar                                                                         |
| `calendar.schedule_error`                    | No se pudo programar la práctica.                                                 |
| `calendar.unscheduled.empty`                 | No hay prácticas sin fecha.                                                       |
| `calendar.panel.click_hint`                  | Clic para acciones                                                                |
| `calendar.panel.reschedule`                  | Reprogramar                                                                       |
| `calendar.panel.regenerate`                  | Regenerar                                                                         |
| `calendar.panel.regenerate_confirm`          | ¿Descartar la práctica actual y generar una nueva con la misma plantilla y fecha? |
| `calendar.panel.regenerate_error`            | No se pudo regenerar la práctica.                                                 |
| `calendar.panel.delete_confirm`              | ¿Eliminar esta práctica? Esta acción no se puede deshacer.                        |
| `calendar.panel.delete_error`                | No se pudo eliminar la práctica.                                                  |
| `practice.select_template`                   | Plantilla                                                                         |
| `practice.choose`                            | Selecciona plantilla                                                              |
| `practice.generate`                          | Generar                                                                           |
| `practice.blocked_by_active`                 | Hay una práctica activa en curso:                                                 |
| `practice.practice`                          | Práctica                                                                          |
| `practice.minutes`                           | min                                                                               |
| `practice.exercises`                         | ejercicios                                                                        |
| `practice.outdated`                          | Desactualizada                                                                    |
| `practice.resume`                            | Reanudar                                                                          |
| `practice.start`                             | Iniciar                                                                           |
| `practice.regenerate`                        | Regenerar                                                                         |
| `practice.discard`                           | Descartar                                                                         |
| `action.cancel`                              | Cancelar                                                                          |
| `action.save`                                | Guardar                                                                           |
| `common.error`                               | Error                                                                             |

## Validation

Not a form page — no `<app-validation-summary>`. The only field-level gating is button `[disabled]`
state: "Generar" (Sin fecha tab) disabled without a selected template; "Iniciar" disabled while
`blockingPractice()` is truthy; the schedule/reschedule dialogs' save buttons disabled without a
chosen date.
