# ActivePracticeComponent

## Metadata

- **Type**: component
- **Selector**: `app-active-practice`
- **File**: `frontend/src/app/infrastructure/dashboard/active-practice.component.ts`
- **Used by**: `dashboard-page` (`specs/ui/dashboard-page.spec.md`), `practice-stack-page` (`specs/ui/practice-stack-page.spec.md`)

## Purpose

Persistent banner shown whenever a Practice is `in_progress`/`paused`, now also showing its generating Template's name and optional time-slot label (ADR-0057), with a Resume button.

## State

```ts
practice = input.required<Practice>()
resume = output<Practice>()
```

`doneCount()` (protected method, not a signal): `practice().plannedExercises.filter(pe => pe.state !== 'pending').length`.

No inputs/outputs added or removed — `practice().snapshotTemplateName` and `practice().label` (ADR-0057, both already on `Practice`) are read directly from the existing `practice` input, no new fetch.

## Template

```
div.active-card
  span.active-icon {{ practice().state === 'paused' ? '⏸' : '▶️' }}
  div.active-body
    div.active-label
      {{ practice().state === 'paused' ? ('dashboard.active.paused' | translate) : ('dashboard.active.in_progress' | translate) }}
    @if practice().label
      span.active-label-pill {{ practice().label }}
    @if practice().snapshotTemplateName
      div.active-name {{ practice().snapshotTemplateName }}
    div.active-info
      {{ doneCount() }}/{{ practice().plannedExercises.length }} {{ 'dashboard.active.exercises' | translate }}
    div.active-meta {{ practice().totalDurationMinutes }} min
  p-button
    [label]: 'dashboard.active.resume' | translate
    (onClick): resume.emit(practice())
```

`span.active-label-pill` and `div.active-name` are independently conditional, inserted between the state eyebrow (`.active-label`) and the exercise-progress line (`.active-info`). A Practice with neither `label` nor `snapshotTemplateName` falls back to exactly today's look.

## Interactions

Unchanged — `resume.emit(practice())` fires on the button's `(onClick)`; the parent (`dashboard-page`/`practice-stack-page`) handles navigation.

## Layout

No structural change — two additional text lines inside the existing `.active-body` flex column, between `.active-label` and `.active-info`. `.active-card`'s own flex-row layout (icon + body + button) is unchanged.

## Responsive

No breakpoint-specific behavior — added lines are plain text, wraps naturally.

## Loading state

Not applicable — purely presentational, always receives a fully-loaded `Practice` via its required input.

## Empty states

Not applicable.

## CSS classes (component-scoped)

```css
.active-card {
  background: var(--surface-card);
  border: 1.5px solid var(--primary-color);
  border-radius: var(--radius-lg);
  padding: 18px 22px;
  display: flex;
  align-items: center;
  gap: 16px;
}
.active-icon {
  font-size: 28px;
  flex-shrink: 0;
}
.active-body {
  flex: 1;
}
.active-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: var(--primary);
  margin-bottom: 4px;
}
.active-label-pill {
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
.active-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 2px;
}
.active-info {
  font-size: 14px;
  color: var(--text);
  font-weight: 500;
}
.active-meta {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}
```

`.active-label-pill`/`.active-name` are new; named to match this component's own existing `.active-*` convention rather than `practice-stack-page`'s `.scheduled-card__*` (different component, same visual pill copied from `calendar-page.component.ts`'s `.panel-label` for cross-page consistency, but its own class names).

## i18n keys

No new keys — `snapshotTemplateName` and `label` are raw data strings, not translated. Existing keys used by this component, unchanged:

| Key                            | Spanish    |
| ------------------------------ | ---------- |
| `dashboard.active.paused`      | Pausada    |
| `dashboard.active.in_progress` | En curso   |
| `dashboard.active.exercises`   | ejercicios |
| `dashboard.active.resume`      | Reanudar   |

## Validation

Not applicable — this component has no form.
