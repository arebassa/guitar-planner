# Handoff — 2026-06-21b

## Repo

`/Users/arnau/guitarplanner/guitar-planner` · branch `feature/issue-60-success-criterion-field`

---

## What was done this session

### 1. Fixed two regressions on the current branch

**`[cancel]="false"` en `p-rating`** (commit `6e4c52f`):
PrimeNG 21 eliminó esta propiedad. El build de Angular fallaba silenciosamente, dejando el navegador sirviendo el bundle anterior (la UI vieja). Fix: eliminar el binding en `exercise-form-base-fields.component.ts`.

**Seed con campo `description` eliminado** (commit `7bf3bd2`):
La issue #59 eliminó `description` del schema de Exercise y lo reemplazó con `successCriteria Json?`. El seed seguía usando `description`. Fix: actualizar `backend/prisma/seed.ts` para usar `successCriteria: { version: 1, type: 'free', content: ... }`.

### 2. ADR-0023 — Library entities as exercise payload references (commit `3f0bf0c`)

Nuevo ADR que formaliza la Biblioteca como concepto de primera clase en el dominio. Decisiones clave:

- `StrummingPattern`, `ChordProgression` y `Chord` son entidades con CRUD propio bajo `/library/*`.
- Los tipos de ejercicio que los usan almacenan una referencia ID en su `payload` JSONB (preserva ADR-0018).
- `chord_changes` usa un híbrido: lista de acordes como fuente de verdad + `chordProgressionId` opcional solo para trazabilidad (no dependencia viva).
- Componentes de formulario compartidos: `StrummingPatternFormComponent` y `ChordProgressionFormComponent` se usan tanto en las páginas de biblioteca como inline en los formularios de ejercicio.

Archivos afectados:

- `docs/adr/0023-library-entities-as-exercise-payload-references.md` ← nuevo
- `CLAUDE.md` ← ADR-0023 añadido a Key Decisions

### 3. UI specs para la biblioteca (commit `11729df`)

Seis ficheros de spec creados/actualizados para las issues #65–#68:

| Fichero                                            | Descripción                                                       |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| `specs/ui/strumming-pattern-form.spec.md`          | Componente compartido `app-strumming-pattern-form`                |
| `specs/ui/chord-progression-form.spec.md`          | Componente compartido `app-chord-progression-form`                |
| `specs/ui/library-strumming-patterns-page.spec.md` | Páginas `/library/strumming-patterns` (lista + formulario)        |
| `specs/ui/library-chord-progressions-page.spec.md` | Páginas `/library/chord-progressions` (lista + formulario)        |
| `specs/ui/strumming-exercise-form.spec.md`         | Section 5 reescrita: picker de patrón + creación inline           |
| `specs/ui/chord-changes-exercise-form.spec.md`     | Añade flujo "Cargar desde progresión" / "Guardar como progresión" |

Patrón clave de los componentes compartidos: `[form]: FormGroup` + `(touched): EventEmitter<void>`, idéntico a `ExerciseFormBaseFieldsComponent`. Funciones de utilidad: `createStrummingPatternFormControls()`, `createChordProgressionFormControls()`, `extractStrummingPatternPayload()`, `extractChordProgressionPayload()`.

### 4. Issue #69 — ExerciseRendererPort (nueva)

Análisis del código reveló que ADR-0019 (`ExerciseRendererPort`) **no está implementado**. Solo existe:

- `ExercisePrintComponent` con un placeholder comment.
- `ExerciseTypePlugin` sin método de renderer.
- `FreeExerciseTypePlugin` sin renderers.

Issue #69 creada con el plan de implementación completo: extender la interfaz del plugin, crear renderers screen/PDF por tipo, cablear `NgComponentOutlet` en `ExercisePrintComponent`.

---

## Estado del branch actual

`feature/issue-60-success-criterion-field` tiene 7 commits por encima de `main`. Contiene implementación de #59 y #60, más los fixes de regresión y los docs de biblioteca. **No está mergeado todavía.**

Antes de empezar la siguiente sesión conviene decidir si se mergea este branch o se continúa sobre él para las siguientes issues.

---

## Issues abiertas (pendientes de implementar)

| Issue                                                       | Título                                                                          | Depende de                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------- |
| [#59](https://github.com/arebassa/guitar-planner/issues/59) | Backend: structured success criterion                                           | — (implementado en branch, no mergeado) |
| [#60](https://github.com/arebassa/guitar-planner/issues/60) | Frontend: `SuccessCriterionFieldComponent`                                      | — (implementado en branch, no mergeado) |
| [#61](https://github.com/arebassa/guitar-planner/issues/61) | Frontend: rediseño visual `ExerciseFormBaseFieldsComponent`                     | #60                                     |
| [#64](https://github.com/arebassa/guitar-planner/issues/64) | Frontend: rediseño barra de navegación                                          | —                                       |
| [#65](https://github.com/arebassa/guitar-planner/issues/65) | Backend: entidades `StrummingPattern` y `ChordProgression`                      | —                                       |
| [#66](https://github.com/arebassa/guitar-planner/issues/66) | Frontend: página `/library/chords` (ADR-0021)                                   | #65                                     |
| [#67](https://github.com/arebassa/guitar-planner/issues/67) | Frontend: páginas `/library/strumming-patterns` y `/library/chord-progressions` | #65                                     |
| [#68](https://github.com/arebassa/guitar-planner/issues/68) | Frontend: integrar picker de biblioteca en formularios de ejercicio             | #65, #67                                |
| [#69](https://github.com/arebassa/guitar-planner/issues/69) | Frontend/Backend: `ExerciseRendererPort` screen + PDF adapters (ADR-0019)       | —                                       |

**Orden recomendado**: merge del branch actual → #61 → #64 → #65 → #66+#67 (paralelo) → #68 → #69.

---

## Diseño de navegación acordado

La barra de navegación (issue #64) queda con esta estructura:

```
Practicar
  Ejecutar práctica
  Historial

Planificar
  Ejercicios
  Rutinas
  Plantillas

Biblioteca
  Acordes          (/library/chords)
  Patrones de rasgueo  (/library/strumming-patterns)
  Progresiones     (/library/chord-progressions)

Ajustes
```

---

## Ficheros clave antes de implementar

| Fichero                                                                            | Por qué                                                                  |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `docs/adr/0023-library-entities-as-exercise-payload-references.md`                 | Define la arquitectura de la Biblioteca completa                         |
| `docs/adr/0019-exercise-renderer-as-output-port.md`                                | Diseño del renderer port (issue #69)                                     |
| `specs/ui/strumming-pattern-form.spec.md`                                          | Spec del componente compartido de rasgueo                                |
| `specs/ui/chord-progression-form.spec.md`                                          | Spec del componente compartido de progresiones                           |
| `specs/ui/library-strumming-patterns-page.spec.md`                                 | Spec de la página de biblioteca de rasgueos                              |
| `specs/ui/library-chord-progressions-page.spec.md`                                 | Spec de la página de biblioteca de progresiones                          |
| `specs/ui/strumming-exercise-form.spec.md`                                         | Spec actualizada con picker inline                                       |
| `specs/ui/chord-changes-exercise-form.spec.md`                                     | Spec actualizada con flujo cargar/guardar progresión                     |
| `frontend/src/app/infrastructure/exercise-types/exercise-type-registry.service.ts` | Registry actual (solo plugin `free` registrado)                          |
| `frontend/src/app/infrastructure/exercises/exercise-print.component.ts`            | Shell vacía para PDF (issue #69)                                         |
| `DESIGN.md`                                                                        | Referencia autoritativa de UI — leer antes de tocar cualquier componente |

---

## Notas técnicas

- **`[cancel]` en `p-rating`**: PrimeNG 21 lo eliminó. No añadir este binding en ningún componente nuevo.
- **Seed idempotente**: comprueba `Category.name = 'Técnica'`. Si falla a mitad, hay que hacer `DELETE FROM "Category"` antes de re-ejecutar.
- **Volumen de base de datos**: `db_data` es un named volume — persiste entre `docker compose down/up`. Solo se pierde con `docker compose down -v`.
- **Componentes de formulario compartidos**: el patrón es `[form]: FormGroup` recibido del padre. El componente nunca crea su propio FormGroup. Ver `ExerciseFormBaseFieldsComponent` como referencia.

---

## Suggested skills

- `/verify` — tras implementar #61 o #64, verificar la UI en el navegador
- `/grill-with-docs` — si surgen dudas de diseño al implementar el renderer (issue #69) o la integración del picker de biblioteca (issue #68)
