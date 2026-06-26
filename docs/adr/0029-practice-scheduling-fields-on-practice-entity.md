# ADR-0029 — Practice scheduling via scheduledDate and label fields on Practice

Practice scheduling is implemented by adding `scheduledDate: Date?` and `label: String?` directly to the existing Practice entity, rather than introducing a separate scheduling entity. A Practice without a `scheduledDate` remains in the Practice Stack; a Practice with one becomes a Scheduled Practice visible on the Practice Calendar.

## Context

The product requires calendar-based planning: the user should be able to assign dates to sessions, view a monthly/weekly calendar of upcoming practices, generate sessions for a date range, and have the "Sesión" page show today's scheduled practices instead of a stack-based generate-on-demand flow.

Two modelling alternatives were considered:

1. **Separate `ScheduledSlot` entity** linking a date + label to a Practice (like a join table). Cleaner separation of concerns but adds a join everywhere, complicates the generation and execution flows, and introduces a two-step lifecycle (generate Practice → create ScheduledSlot).

2. **Fields on Practice** (`scheduledDate: Date?`, `label: String?`). Simpler — a Practice is either unscheduled (stack) or scheduled (calendar) based on whether `scheduledDate` is set. Matches the user's mental model: "I generate a session and assign it to Tuesday."

## Decision

Add two nullable fields to Practice:

- `scheduledDate Date?` — calendar date (no time component). When set, the Practice appears on the Practice Calendar on that date. Multiple Practices may share the same `scheduledDate`.
- `label String?` — free-text slot label (e.g. "Mañana", "Tarde"). No enum; autocomplete suggestions are derived from previously used values. Displayed as selectable chips in the UI to encourage consistency.

### Consequences for the Planning flow

- `/calendar` (new page, under "Planificar" nav) replaces `/practices` as the primary planning view. It has two tabs: **Calendario** (monthly/weekly, switchable) and **Sin fecha** (Practice Stack).
- Bulk generation dialog: user selects a date range and one or more slots (template + optional label) per day. Each slot generates one Practice per day in the range. Adding to a day that already has practices is allowed — no overwrite.
- Regenerating a Scheduled Practice shows a confirmation dialog and discards the old Practice on confirmation (unlike the stack, where regeneration creates a parallel Practice).
- Assigning a date to an unscheduled Practice: "Programar" action on the "Sin fecha" tab opens a date picker + label field.

### Consequences for the Execution flow

- "Sesión" page (`/practices`) no longer shows a generate-on-demand stack. It shows: (1) the active Practice (in_progress or paused), if any, regardless of date; (2) Practices with `scheduledDate = today`, each with an "Iniciar" button.
- If no Practice is scheduled for today and no Practice is active, the page shows an empty state with a link to `/calendar`.
- Dashboard: same logic as "Sesión" — today's scheduled practices as cards, active Practice highlighted above them.

## Alternatives considered

- **Separate ScheduledSlot entity** — rejected. The two-step lifecycle (Practice + ScheduledSlot) adds complexity without functional benefit. The user thinks of "the practice for Tuesday" as a single thing, not a Practice joined to a ScheduledSlot.
- **Time-of-day as enum** (`morning | afternoon | evening`) — rejected in favour of free text with autocomplete chips, to allow flexibility without hardcoding cultural assumptions about daily schedules.
