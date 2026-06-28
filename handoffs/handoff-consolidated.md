# Guitar Planner — Handoff consolidado (2026-06-28)

## Proyecto

`/Users/arnau/guitarplanner/guitar-planner` — Angular 22 frontend + Fastify 4 / Prisma 7 backend, monorepo, Docker-only dev.

**Referencias autoritativas:**

- `CLAUDE.md` — convenciones de arquitectura, workflow de issues, convenciones UI
- `CONTEXT.md` — glosario de dominio (29 términos)
- `DESIGN.md` — PrimeNG Aura, tokens Midnight Cyan, patrones de layout
- `docs/adr/` — 34 ADRs; el más reciente es ADR-0034 (Scale library entity)

---

## Infraestructura actual

| Pieza      | Versión                                              |
| ---------- | ---------------------------------------------------- |
| Node.js    | 24.18.0 (`.nvmrc` en raíz)                           |
| Angular    | 22                                                   |
| Fastify    | 4 (vulnerabilidades conocidas → #224)                |
| Prisma     | 7.8.0 (`prisma.config.ts` — sin `url` en datasource) |
| Vitest     | 2 (backend; vulnerabilidades → #225)                 |
| Jest       | 30 (frontend; migrar a Vitest con #225)              |
| PostgreSQL | 16-alpine                                            |

**Notas de infraestructura:**

- `backend/prisma.config.ts` — config Prisma 7: `datasource.url`, ruta de migrations, comando de seed
- `docker compose exec backend npx prisma migrate reset` funciona; seed corre automáticamente
- `npm install` limpio: entradas `allowScripts` en ambos `package.json` para npm 11
- Vulnerabilidades pendientes: `fast-uri` via fastify 4 (high → #224), `esbuild` via vitest 2 (moderate → #225), `quill` via PrimeNG (XSS HTML export — sin issue)

---

## Estado de la aplicación — qué está implementado

### Backend

- CRUD completo: Category (jerarquía + cycle detection), Exercise (con archivo, duplicar, archivar), Variation, SuccessCriterion (JSONB versioned: `free`, `bpm_target`, `repetitions`, `consecutive_repetitions`, `checklist`)
- ExerciseType plugin system: `free`, `strumming`, `chord_changes`, `chord_progression`, `scales`, `fretboard_notes`, `repertoire` (schema; plugin parcial)
- Library: Chord + ChordFingering, StrummingPattern, ChordProgression, FretboardDrill, ScaleType, Scale + ScaleFingering, Book
- Practice generation: Selection Algorithm (`ExerciseScoringPort`), physicalIntensity ordering, warmup flag, functional snapshot (ADR-0004)
- Practice execution: start/pause/resume/complete, RecordExecution, PracticeTimeEvents
- Practice calendar: BulkGenerate + SingleDateGenerate, `DELETE /practices/pending` (bulk discard por rango + weekday filter)
- ChecklistTemplate CRUD
- Dashboard básico
- 11 tests de integración, Vitest 2

### Frontend

- Navegación (Midnight Cyan, p-menubar)
- Ejercicios: lista con filtros (intensidad, calentamiento, tipo, categoría), formularios por tipo
- Variaciones
- Biblioteca: Acordes + digitaciones, Patrones de rasgueo, Progresiones, FretboardDrills, ScaleTypes, Escalas, Libros, ChecklistTemplates
- Práctica: generación, ejecución (strumming renderer, chord diagram, fretboard_notes quiz, scales SVG)
- Calendario: vista mensual/semanal, BulkGenerateDialog (rango + weekday filter + template picker), SingleDateGenerateDialog, BulkDiscardDialog ("Limpiar rango")
- ChecklistTemplatePicker (importar criterios desde plantilla)
- `app-date-range-weekday-filter` — componente reutilizable (date pickers + weekday chips)
- Dashboard básico

### Seed (tras `migrate reset`)

- 13 Practice Templates (1 original "Rutina base 45 min" + 12 nuevas: 3 × 15/30/45/60 min)
- 5 ChecklistTemplate de ejemplo
- Ejercicios con success criteria (text, repetitions, checklist)
- Scales, ChordProgressions de ejemplo

---

## Issues abiertas

### Inmediatas / próximas implementaciones

| #                                                             | Título                                                        | Estado | Notas                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------- | ------ | ----------------------------------------------------------------- |
| [#215](https://github.com/arebassa/guitar-planner/issues/215) | Refactor BulkGenerateDialog → `app-date-range-weekday-filter` | OPEN   | **Necesita spec primero** — ver nota abajo                        |
| [#224](https://github.com/arebassa/guitar-planner/issues/224) | Migrate to Fastify 5                                          | OPEN   | 5 paquetes: `fastify` + 4 `@fastify/*` plugins                    |
| [#225](https://github.com/arebassa/guitar-planner/issues/225) | Migrate to Vitest 4                                           | OPEN   | Backend: bump de 2→4; frontend: Jest → `@analogjs/vitest-angular` |

### Features pendientes (con specs)

| #                                                             | Título                                                                  | Estado | Specs                                                                                                                                              |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#34](https://github.com/arebassa/guitar-planner/issues/34)   | Scales exercise type                                                    | OPEN   | Backend + library done; faltan formulario Angular + ejecución. Specs: `specs/ui/scales-exercise-form.spec.md`, `specs/ui/scales-execution.spec.md` |
| [#35](https://github.com/arebassa/guitar-planner/issues/35)   | Repertoire exercise type                                                | OPEN   | Schema fields exist; faltan formulario Angular + ejecución. Specs en `specs/ui/`                                                                   |
| [#36](https://github.com/arebassa/guitar-planner/issues/36)   | Random content generation (Strumming, Chord Changes, Chord Progression) | OPEN   | No empezado                                                                                                                                        |
| [#145](https://github.com/arebassa/guitar-planner/issues/145) | Session Load metric + dashboard indicator                               | OPEN   | ADR-0032 escrito; sin implementar                                                                                                                  |

### Refactors UI (specs existen)

| #                                                             | Título                                                    |
| ------------------------------------------------------------- | --------------------------------------------------------- |
| [#177](https://github.com/arebassa/guitar-planner/issues/177) | Extract `RootFilterComponent`                             |
| [#178](https://github.com/arebassa/guitar-planner/issues/178) | Filter sidebar en chord progressions page                 |
| [#179](https://github.com/arebassa/guitar-planner/issues/179) | Extract `DifficultyFilterComponent`                       |
| [#180](https://github.com/arebassa/guitar-planner/issues/180) | Extract shared UI components (tracker padre de #177–#179) |

### Roadmap futuro (no empezados)

#11 Statistics · #12 Mastery Level · #13 Suggested Progression · #15 Maintenance · #16 Advanced practice modes · #17 Minimalist execution · #19 Onboarding · #20 JSON Export · #21 JSON Import

---

## Pendiente: spec para #215

El issue #215 (refactor `BulkGenerateDialog`) **requiere una spec actualizada antes de implementar**. En la sesión de diseño se acordó:

- Eliminar el código inline de date range + weekday chips del diálogo
- Añadir `<app-date-range-weekday-filter [visible]="visible()" (filterChange)="onFilterChange($event)" />`
- Derivar `matchingDates` del `DateRangeWeekdayFilter` emitido
- Eliminar CSS redundante (`.weekday-section`, `.weekday-filter`, `.weekday-chip*`, `.dialog-field` de la parte de fechas)

La spec del componente reutilizable ya existe: `specs/ui/date-range-weekday-filter.spec.md`

Ejecutar `/spec-ui bulk-generate-dialog` al inicio de la próxima sesión de implementación.

---

## Ficheros clave por área

| Área                           | Ficheros                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Prisma 7 config                | `backend/prisma.config.ts`, `backend/prisma/schema.prisma`                                                    |
| Seed                           | `backend/prisma/seed.ts`                                                                                      |
| Bulk discard                   | `frontend/.../practices/bulk-discard-dialog.component.ts`, `backend/.../routes/practice.routes.ts`            |
| Date range filter              | `frontend/.../shared/date-range-weekday-filter.component.ts`                                                  |
| Bulk generate (a refactorizar) | `frontend/.../practices/bulk-generate-dialog.component.ts`                                                    |
| Specs nuevas (esta sesión)     | `specs/ui/date-range-weekday-filter.spec.md`, `specs/ui/bulk-discard-dialog.spec.md`                          |
| Specs para #34/#35             | `specs/ui/scales-exercise-form.spec.md`, `specs/ui/scales-execution.spec.md`, `specs/ui/repertoire-*.spec.md` |

---

## Comandos dev

```bash
docker compose up                                                    # arranca todo
docker compose exec backend npx prisma migrate reset                # reset + seed
docker compose exec backend npx prisma migrate dev --name <nombre>  # nueva migración
docker compose run --rm backend npm test                            # tests backend
docker compose exec backend sh                                      # shell backend
```

---

## Suggested skills

- `/spec-ui bulk-generate-dialog` — **primero**, antes de implementar #215
- `/grill-with-docs` — antes de diseñar Session Load (#145), Random Content (#36), o cualquier feature nueva
- `/spec-ui <nombre>` — tras cualquier sesión de diseño
- `/to-issues` — para descomponer features diseñadas en issues implementables
- `/handoff-arnau` — al final de cada sesión
