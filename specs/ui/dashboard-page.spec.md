# DashboardPage

## Metadata

- **Type**: page
- **Selector**: `app-dashboard`
- **File**: `frontend/src/app/infrastructure/dashboard/dashboard.component.ts`
- **Route**: `/dashboard`

## Purpose

Landing page: weekly goal, active-practice banner, today's scheduled practices (each now showing its generating Template's name and optional time-slot label — ADR-0057), a tip, and a pending-practices summary link to `/practices`.

## State

```ts
data = signal<DashboardData | null>(null)
todayPractices = signal<Practice[]>([])
loading = signal(true)
svc = inject(DashboardService)
practiceSvc = inject(PracticeService)
router = inject(Router)
```

No signals added or removed by this change — `Practice.snapshotTemplateName: string | null` (ADR-0057) is already present on every `Practice` object in `todayPractices()` (from `practiceSvc.getByDate()`) and on `data()!.activePractice` (from `DashboardService.get()`), consumed directly in the template with no new fetch.

## Template

```
div.page-content

  div.section-header
    h1.page-title {{ 'dashboard.title' | translate }}

  @if loading()
    p style="color:var(--text-muted)" {{ 'common.loading' | translate }}
  @else if data()
    div.dashboard-sections

      app-weekly-goal [stats]: data()!.weeklyGoal

      @if data()!.activePractice
        div
          p.section-label {{ 'dashboard.active.section' | translate }}
          app-active-practice
            [practice]: data()!.activePractice!
            (resume): onResume($event)

      @if todayPractices().length > 0
        div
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
              p-button
                [label]: 'practice.start' | translate
                icon: 'pi pi-play'
                size: 'small'
                [disabled]: !!data()!.activePractice
                (onClick): onStart(p)

      @if data()!.tip
        div.tip-card
          span.tip-icon 💡
          div.tip-body
            div.tip-label {{ 'tip.label' | translate }}
            div.tip-content [innerHTML]: data()!.tip!.content

      div
        div.section-header style="margin-bottom:12px"
          p.section-label style="margin-bottom:0"
            {{ 'dashboard.pending.section' | translate }}
            @if data()!.pendingCount > 0
              span.badge.badge-neutral style="margin-left:8px" {{ data()!.pendingCount }}
          p-button
            [label]: 'dashboard.pending.manage' | translate
            size: 'small'
            (onClick): router.navigate(['/practices'])
        @if data()!.pendingCount === 0
          div.empty-state style="padding:24px"
            p {{ 'dashboard.pending.empty' | translate }}
```

Both `span.scheduled-card__label-pill` and `div.scheduled-card__name` are independently conditional — a Practice with neither falls back to exactly today's look (meta line only). No "outdated" `p-tag` here — this card never had one and `isOutdated` isn't checked in this component; out of scope to add.

## Interactions

Unchanged by this spec — documented for completeness:

- **`onResume(practice)`**: navigate to `/practices/:id/execute` (used by the active-practice banner's `(resume)`).
- **`onStart(practice)`**: `practiceSvc.start(practice.id)` → navigate to `/practices/:id/execute`.
- **`ngOnInit`**: fetches `svc.get()` (full `DashboardData`: weekly goal, active practice, tip, pending count) and `practiceSvc.getByDate(today)` in parallel. `todayPractices` = the `getByDate` result filtered to `state === 'pending'`, excluding the active practice's id.

## Layout

No layout change — the two new lines render inside the existing `.scheduled-card__body`. No change to `.dashboard-sections` structure or `.scheduled-card` flex layout.

## Responsive

No new responsive rules — added lines are plain text wrapping naturally inside the existing flex body.

## Loading state

`@if (loading())` shows a plain `<p>` with `common.loading` — no skeleton. Pre-existing behavior, unchanged.

## Empty states

- **`data()!.pendingCount === 0`**: `div.empty-state` with `dashboard.pending.empty` text. (Today's practices list and the tip/active-practice sections each independently hide themselves via their own `@if` when empty — no dedicated empty-state message for those individually, unchanged.)

## CSS classes (component-scoped)

```css
.dashboard-sections {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.section-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 10px;
}
.tip-card {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: var(--radius-lg);
  padding: 18px 22px;
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.tip-icon {
  font-size: 22px;
  flex-shrink: 0;
  margin-top: 2px;
}
.tip-body {
  flex: 1;
}
.tip-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: var(--primary);
  margin-bottom: 6px;
}
.tip-content {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text);
}
.scheduled-card {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  padding: 14px 18px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 8px;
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
  margin-bottom: 4px;
}
.scheduled-card__name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 2px;
}
.scheduled-card__meta {
  font-size: 13px;
  color: var(--text-color-secondary);
}
.pending-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--primary-pale);
  border: 1px solid rgba(193, 125, 60, 0.2);
  border-radius: var(--radius);
  padding: 10px 16px;
  font-size: 14px;
  color: var(--primary);
  font-weight: 500;
}
```

The old `.scheduled-card__label` rule (11px plain uppercase gray text) is removed and replaced by `.scheduled-card__label-pill` (same pill used on `practice-stack-page` and copied from `calendar-page.component.ts`'s `.panel-label`) + the new `.scheduled-card__name` (scaled to this component's own denser proportions — see decision above).

`.pending-badge` is defined but not referenced anywhere in the current template (pre-existing dead CSS) — left as-is, out of scope.

## i18n keys

No new keys — `snapshotTemplateName` and `label` are raw data strings, not translated. Existing keys used by this page, unchanged:

| Key                         | Spanish                           |
| --------------------------- | --------------------------------- |
| `dashboard.title`           | (page title)                      |
| `common.loading`            | Cargando...                       |
| `dashboard.active.section`  | (active-practice section label)   |
| `session.today`             | (today's section label)           |
| `practice.minutes`          | min                               |
| `practice.exercises`        | ejercicios                        |
| `practice.start`            | Empezar                           |
| `tip.label`                 | (tip section label)               |
| `dashboard.pending.section` | (pending practices section label) |
| `dashboard.pending.manage`  | (manage-pending button label)     |
| `dashboard.pending.empty`   | (empty state message)             |

## Validation

Not applicable — this page has no form.
