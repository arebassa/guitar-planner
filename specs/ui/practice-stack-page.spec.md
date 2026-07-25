# PracticeStackPage

## Metadata

- **Type**: page
- **Selector**: `app-practice-stack`
- **File**: `frontend/src/app/infrastructure/practices/practice-stack.component.ts`
- **Route**: `/practices`

## Purpose

Shows the active Practice (if any) and today's pending scheduled Practices as start-able cards, each showing its generating Template's name and optional time-slot label (ADR-0057) alongside duration and exercise count.

## State

```ts
activePractice = signal<Practice | null>(null)
todayPractices = signal<Practice[]>([])
templates = signal<PracticeTemplate[]>([]) // currently unused in the template
templateOptions = signal<{ value: string; label: string }[]>([]) // currently unused in the template
practiceSvc = inject(PracticeService)
templateSvc = inject(TemplateService)
router = inject(Router)
```

No signals added or removed by this change — `Practice.snapshotTemplateName: string | null` (ADR-0057) is already present on every `Practice` object returned by `practiceSvc.getPending()` / `practiceSvc.getByDate()`, consumed directly in the template with no new fetch.

## Template

```
div.page-content

  div.section-header
    h1.page-title {{ 'session.title' | translate }}

  @if activePractice()
    div.session-section
      p.section-label {{ 'dashboard.active.section' | translate }}
      app-active-practice
        [practice]: activePractice()!
        (resume): navigate($event)

  @if todayPractices().length > 0
    div.session-section
      p.section-label {{ 'session.today' | translate }}
      @for p of todayPractices(); track p.id
        div.scheduled-card
          div.scheduled-card__body
            @if p.label
              span.scheduled-card__label-pill {{ p.label }}
            @if p.snapshotTemplateName
              div.scheduled-card__name {{ p.snapshotTemplateName }}
            div.scheduled-card__meta
              {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }} —
              {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}
              @if p.isOutdated
                p-tag
                  [value]: 'practice.outdated' | translate
                  severity: 'warn'
                  icon: 'pi pi-exclamation-triangle'
          p-button
            [label]: 'practice.start' | translate
            icon: 'pi pi-play'
            [disabled]: !!activePractice()
            (onClick): start(p)

  @if !activePractice() && todayPractices().length === 0
    div.empty-state
      p {{ 'session.empty' | translate }}
      p-button
        [label]: 'session.go_to_calendar' | translate
        [outlined]: true
        routerLink: '/calendar'
```

Both `span.scheduled-card__label-pill` and `div.scheduled-card__name` are independently conditional. A Practice with neither `label` nor `snapshotTemplateName` (only possible if `templateId` was null at generation time — no current generation path produces this) falls back to exactly today's look: the meta line alone.

## Interactions

Unchanged by this spec — documented for completeness since this is the first spec written for this page:

- **`start(practice)`**: `practiceSvc.start(practice.id)` → navigate to `/practices/:id/execute`.
- **`navigate(practice)`**: navigate to `/practices/:id/execute` (used by the active-practice banner's `(resume)`, no start call — practice is already `in_progress`/`paused`).
- **`load()`** (private, called from `ngOnInit`): fetches `practiceSvc.getPending()` and `practiceSvc.getByDate(today)` in parallel. `activePractice` = the pending practice in state `in_progress`/`paused`, if any. `todayPractices` = the `getByDate(today)` result filtered to `state === 'pending'` and excluding the active practice's id (avoids showing it twice if it also happens to be scheduled for today).

## Layout

No layout change — the two new lines render inside the existing `.scheduled-card__body`, which is itself inside `.scheduled-card` (a horizontal flex row: body + start button). No change to page structure, section spacing, or card flex layout.

## Responsive

No new responsive rules — the added lines are plain text that wraps naturally inside the existing flex body. No mobile-specific behavior beyond what the page already has.

## Loading state

None today — `todayPractices`/`activePractice` populate silently after `await load()` resolves in `ngOnInit`, no skeleton shown meanwhile. Pre-existing gap, out of scope for this change.

## Empty states

- **No active practice and no practices today**: `div.empty-state` → `p` with `session.empty`, plus an outlined "Ir al calendario" button (`session.go_to_calendar`, `routerLink="/calendar"`).

## CSS classes (component-scoped)

```css
.session-section {
  margin-bottom: 24px;
}
.section-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-color-secondary);
  margin-bottom: 10px;
}
.scheduled-card {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
}
.scheduled-card__body {
  flex: 1;
}
.scheduled-card__label-pill {
  display: inline-block;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  border-radius: 3px;
  padding: 1px 6px;
  margin-bottom: 6px;
}
.scheduled-card__name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-color);
  margin-bottom: 2px;
}
.scheduled-card__meta {
  font-size: 13px;
  color: var(--text-color-secondary);
}
.empty-state {
  padding: 48px 24px;
  text-align: center;
}
.empty-state p {
  color: var(--text-color-secondary);
  margin-bottom: 16px;
}
```

The old `.scheduled-card__label` rule (plain 12px uppercase gray text) is removed and replaced by `.scheduled-card__label-pill` (copied verbatim from `calendar-page.component.ts`'s `.panel-label`, for real cross-page visual consistency) + the new `.scheduled-card__name`.

## i18n keys

No new keys — `snapshotTemplateName` and `label` are raw data strings (same convention `label` already used), not translated. Existing keys used by this page, unchanged:

| Key                        | Spanish                         |
| -------------------------- | ------------------------------- |
| `session.title`            | Sesión                          |
| `dashboard.active.section` | (active-practice section label) |
| `session.today`            | (today's section label)         |
| `practice.minutes`         | min                             |
| `practice.exercises`       | ejercicios                      |
| `practice.outdated`        | Desactualizada                  |
| `practice.start`           | Empezar                         |
| `session.empty`            | (empty state message)           |
| `session.go_to_calendar`   | Ir al calendario                |

## Validation

Not applicable — this page has no form.
