# Handoff — 2026-06-28

## Context

Full-stack Guitar Planner app. Angular 22 frontend + Fastify 4 / Prisma 7 backend, Docker-only dev. See `CLAUDE.md` for architecture, `CONTEXT.md` for domain glossary, `DESIGN.md` for UI conventions.

## What happened this session

### Seed data (merged — PR #212)

Cherry-picked 4 dangling seed commits onto a new branch and merged:

- `chore: seed 5 ChecklistTemplate examples`
- `chore: add success criteria to all exercises in seed data`
- `chore: add checklist success criteria to 5 exercises in seed`
- `chore: seed 12 practice templates (15, 30, 45 y 60 min)`

After `docker compose exec backend npx prisma migrate reset`, 13 templates now appear (1 original "Rutina base" + 12 new).

### Issue #195 closed

`app-checklist-template-picker` and the "Importar plantilla" button in `app-criteria-list-field` were already implemented. Issue closed.

### Bulk discard flow — designed, specced, and implemented (PR #218, closed: #214, #216, #217)

New feature: delete all `pending` Scheduled Practices within a date range + optional weekday filter. Three issues were created and implemented in the same session:

- **#214** `app-date-range-weekday-filter` — reusable component (date pickers + weekday chips). Spec: `specs/ui/date-range-weekday-filter.spec.md`
- **#216** Backend: `GET /practices/pending/count` + `DELETE /practices/pending` endpoints
- **#217** `app-bulk-discard-dialog` — "Limpiar rango" button in calendar header. Spec: `specs/ui/bulk-discard-dialog.spec.md`

All implemented and merged in PR #218, with a timezone fix in PR #219.

### Infrastructure upgrades

- **Node.js 24** (#222, PR #223) — Dockerfile updated to `node:24-alpine`; npm warnings resolved
- **Prisma 7** (#220/#221) — separate upgrade merged before Node 24

### Issues created for future work

| #                                                             | Title                                                                        | State |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----- |
| [#215](https://github.com/arebassa/guitar-planner/issues/215) | Frontend: refactor BulkGenerateDialog to use `app-date-range-weekday-filter` | OPEN  |
| [#224](https://github.com/arebassa/guitar-planner/issues/224) | chore: migrate to Fastify 5                                                  | OPEN  |
| [#225](https://github.com/arebassa/guitar-planner/issues/225) | chore: migrate to Vitest 4                                                   | OPEN  |

### CONTEXT.md update

`Practice Calendar` glossary entry updated to document the Bulk Discard flow (pending-only, weekday-filter capable, reuses `app-date-range-weekday-filter`).

---

## Pending work

### 1. Spec for BulkGenerateDialog refactor (before implementing #215)

The grill-with-docs session concluded that `app-bulk-generate-dialog` should be refactored to use `app-date-range-weekday-filter` in place of its inline date range + weekday code. No spec update has been written for this yet. Run `/spec-ui bulk-generate-dialog` to produce it before implementing #215.

Scope of the refactor (issue #215):

- Remove inline `dateFrom`, `dateTo`, `selectedWeekdays`, `matchingDates`, `weekdaysNoMatch` signals + template markup
- Add `<app-date-range-weekday-filter [visible]="visible()" (filterChange)="onFilterChange($event)" />`
- Derive `matchingDates` from the emitted `DateRangeWeekdayFilter`
- Remove now-redundant CSS classes in the dialog

### 2. Infrastructure migrations

- **#224 Fastify 5**: five packages to update (`fastify` + four `@fastify/*` plugins). See the [Fastify v5 migration guide](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/). Main risk: breaking changes in route handler types and hook signatures.
- **#225 Vitest 4**: backend is Vitest 2 (minor bump); frontend is Jest 30 → requires migration to `@analogjs/vitest-angular` preset.

---

## Key file locations

| What                               | Where                                                                                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| New reusable filter component      | `frontend/src/app/infrastructure/shared/date-range-weekday-filter.component.ts`                     |
| Bulk discard dialog                | `frontend/src/app/infrastructure/practices/bulk-discard-dialog.component.ts`                        |
| Bulk generate dialog (to refactor) | `frontend/src/app/infrastructure/practices/bulk-generate-dialog.component.ts`                       |
| Specs written this session         | `specs/ui/date-range-weekday-filter.spec.md`, `specs/ui/bulk-discard-dialog.spec.md`                |
| Existing bulk-generate spec        | `specs/ui/bulk-generate-dialog.spec.md`                                                             |
| Practice service (new methods)     | `frontend/src/app/application/practice.service.ts` — `countPendingByRange`, `discardPendingByRange` |
| Backend discard endpoints          | `backend/src/infrastructure/entrypoints/routes/practice.routes.ts`                                  |

---

## Suggested skills

- `/spec-ui bulk-generate-dialog` — write the update spec for #215 before implementing the refactor
- `/grill-with-docs` — if new features need design decisions before implementation
- `/to-issues` — to break any new feature plan into vertical slices
