# NGX Translate for i18n; all code in English including enum values

The UI language is internationalised from day one using `@ngx-translate/core`. Spanish is the primary locale; additional languages can be added later without code changes.

All code — class names, field names, routes, enum values, constants — is in English. No Spanish strings appear in TypeScript, Prisma schema, or API contracts.

User-visible text (labels, messages, category names, initial content names, tips) lives exclusively in NGX Translate JSON translation files under `frontend/src/assets/i18n/`. The initial content seed data uses translation keys, not hardcoded Spanish strings.

Angular i18n (compile-time bundles) was considered and rejected: runtime switching via NGX Translate is simpler for a personal tool where the primary language is known upfront.

## Enum value mapping (spec Spanish → code English)

| Domain | Spanish | English |
|---|---|---|
| Category type | `ejercicio`, `tip`, `compartida` | `exercise`, `tip`, `shared` |
| Exercise type | `general`, `repertorio` | `general`, `repertoire` |
| Repertoire status | `lectura`, `memorización`, `limpieza`, `tempo`, `interpretación`, `mantenimiento` | `reading`, `memorization`, `cleaning`, `tempo`, `interpretation`, `maintenance` |
| Manual priority | `baja`, `normal`, `alta` | `low`, `normal`, `high` |
| Maintenance frequency | `baja`, `media`, `alta` | `low`, `medium`, `high` |
| Practice type | `normal`, `refuerzo`, `variabilidad`, `óptima` | `normal`, `reinforcement`, `variability`, `optimal` |
| Practice state | `pendiente`, `en_progreso`, `pausada`, `completada`, `parcialmente_completada` | `pending`, `in_progress`, `paused`, `completed`, `partially_completed` |
| Planned exercise state | `pendiente`, `realizado`, `omitido`, `no_realizado` | `pending`, `performed`, `skipped`, `not_performed` |
| Variation state | `propuesta`, `aceptada`, `rechazada` | `proposed`, `accepted`, `rejected` |
| Progression type | `subir_bpm`, `aumentar_dificultad`, `nueva_variacion` | `increase_bpm`, `increase_difficulty`, `new_variation` |
| Progression state | `pendiente`, `aceptada`, `rechazada`, `pospuesta` | `pending`, `accepted`, `rejected`, `postponed` |
| Time event type | `pausa_manual`, `descanso_planificado` | `manual_pause`, `planned_rest` |
| Time event state | `iniciado`, `completado`, `saltado`, `cancelado` | `started`, `completed`, `skipped`, `cancelled` |
| Import type | `completa`, `por_entidad` | `full`, `by_entity` |
| Import state | `validando`, `con_errores`, `pendiente_confirmacion`, `aplicada`, `cancelada` | `validating`, `with_errors`, `pending_confirmation`, `applied`, `cancelled` |
| Success criterion scope | `ejercicio`, `variacion` | `exercise`, `variation` |
| User level | `principiante`, `intermedio`, `avanzado` | `beginner`, `intermediate`, `advanced` |
