# ExerciseDetail

## Metadata

- **Type**: component (embedded — rendered by `ExercisesPageComponent` in place of the list, when `selectedExercise()` is set; not independently routed)
- **Selector**: `app-exercise-detail`
- **File**: `frontend/src/app/infrastructure/exercises/exercise-detail.component.ts`
- **Route**: none (mounted inline at `/exercises`, see `specs/ui/exercises-page.spec.md`)
- **Sub-component modified**:
  - `VariationListComponent` — `exercises/variation-list.component.ts` (ADR-0053 adds the "Eliminar" button for Variations; issue #452/ADR-0064 adds the "Preset de metrónomo" column)

## Purpose

Muestra el detalle completo de un Exercise seleccionado (propiedades, payload específico del tipo, adjuntos) y gestiona sus Variations (alta, edición, archivado, y ahora borrado).

## State — ExerciseDetailComponent

- `@Input() exercise!: Exercise`
- `@Input() readOnly = false` — see "Delta — readOnly (Quick Practice, ADR-0067)" below
- `@Output() closed = new EventEmitter<void>()`
- `variationSvc = inject(VariationService)`
- `registry = inject(ExerciseTypeRegistryService)`
- `confirmationService = inject(ConfirmationService)` — **nuevo** (ADR-0053): esta página no tenía ninguno antes.
- `messageService = inject(MessageService)` — **nuevo**
- `t = inject(TranslateService)` — **nuevo**
- `screenComponent = signal<Type<unknown> | null>(null)`
- `variations = signal<Variation[]>([])`
- `showForm = signal(false)`
- `showArchived = signal(false)`
- `variationBeingEdited = signal<Variation | null>(null)`

`providers: [ConfirmationService, MessageService]` se añade al `@Component` (mismo patrón que `exercises-page.component.ts`/`categories-page.component.ts`/`templates-page.component.ts`).

## State — VariationListComponent

- `@Input() variations: Variation[] = []`
- `@Output() editRequested = new EventEmitter<Variation>()`
- `@Output() archived = new EventEmitter<string>()` — emite `v.id`
- `@Output() deleted = new EventEmitter<string>()` — **nuevo** (ADR-0053), emite `v.id`

Sigue usando estilos inline (`style="..."`) y botones con `[label]` de texto (no icon-only) — convención propia de este componente, distinta de `ExerciseListComponent`/`CategoryCardComponent`/`TemplateTableComponent` (que usan clases CSS con scope + botones icon-only). No se moderniza como parte de este cambio — solo se añade el botón "Eliminar" siguiendo el mismo estilo ya presente en el archivo.

## Template — ExerciseDetailComponent

```
p-toast
p-confirmdialog

div.card.detail-card
  div.detail-header
    h3.detail-title {{ exercise.name }}
    p-button [label]: 'exercise.close' | translate severity="secondary" [outlined]="true"
      (onClick): closed.emit()

  // ... prop-row blocks for difficulty, physical intensity, warmup, bpm, manual priority,
  //     favorite, categories, instructions, repertoire fieldset, type-specific screenComponent
  //     outlet, attachment panel — all unchanged by this delta, see real file for exact markup

  hr.section-divider

  div.variations-header
    h4.variations-title {{ 'variation.title' | translate }}
    div (inline flex row)
      div (inline flex row)
        p-toggleswitch [ngModel]: showArchived() (onChange): toggleArchived() inputId="varArch"
        label for="varArch" {{ 'variation.show_archived' | translate }}
      @if !variationBeingEdited()
        p-button [label]: (showForm() ? 'variation.cancel' : 'variation.add') | translate
          size="small" [severity]: showForm() ? 'secondary' : 'primary' [outlined]: showForm()
          (onClick): showForm.set(!showForm())
      @else
        p-button [label]: 'variation.cancel' | translate size="small" severity="secondary" [outlined]="true"
          (onClick): cancelVarForm()

  @if showForm() && !variationBeingEdited()
    app-variation-form (saved): onVariationSave($event) (cancelled): showForm.set(false)

  @if variationBeingEdited()
    app-variation-form [variationToEdit]: variationBeingEdited()
      (saved): onVariationSave($event)
      (cancelled): cancelVarForm()

  app-variation-list
    [variations]: variations()
    (editRequested): onEditVariation($event)
    (archived): confirmArchive($event)
    (deleted): confirmDelete($event)
```

Únicos cambios respecto al archivo real actual: `p-toast`/`p-confirmdialog` añadidos al principio, y `(archived)`/`(deleted)` apuntando a los nuevos métodos `confirmArchive`/`confirmDelete` (ver Interactions) en vez de al antiguo `onArchive` directo.

## Template — VariationListComponent

```
@if variations.length === 0
  p (color: var(--text-muted); font-size: 14px) {{ 'variation.empty' | translate }}
@else
  p-table [value]: variations [tableStyle]: { 'min-width': '30rem' } stripedRows
    ng-template #header
      tr
        th {{ 'variation.name' | translate }}
        th (width: 7rem) {{ 'variation.difficulty' | translate }}
        th (width: 6rem) {{ 'variation.bpm' | translate }}
        th (width: 6rem) {{ 'variation.key' | translate }}
        th (width: 12rem)

    ng-template #body let-v
      tr
        td
          span (font-weight: 600) {{ v.name }}
          @if v.archived
            p-tag [value]: 'variation.archived' | translate severity="secondary" (margin-left: 8px)
        td {{ v.resolvedDifficulty }}/5
        td {{ v.resolvedBpm ?? '—' }}
        td {{ v.key ?? '—' }}
        td
          div (display:flex; gap:6px; justify-content:flex-end)
            p-button [label]: 'variation.edit_btn' | translate size="small" severity="secondary" [outlined]="true"
              (onClick): editRequested.emit(v)
            @if !v.archived
              p-button [label]: 'variation.archive' | translate size="small" severity="danger" [outlined]="true"
                (onClick): archived.emit(v.id)
            p-button [label]: 'variation.delete_btn' | translate size="small" severity="danger" [outlined]="true"
              (onClick): deleted.emit(v.id)
```

El botón "Eliminar" va **siempre**, fuera del `@if (!v.archived)` que envuelve "Archivar" — el borrado depende de si la Variation tiene historial de práctica, no de si está archivada (mismo razonamiento que Exercise/Category/Practice Template, ADR-0053). Va al final de la fila de acciones, después de "Archivar".

## Interactions — ExerciseDetailComponent

- **ngOnInit()**: resuelve `screenComponent` del `ExerciseTypeRegistryService` → `loadVariations()`. Sin cambios.
- **toggleArchived()**: `showArchived.update(v => !v)` → `loadVariations()`. Sin cambios.
- **onEditVariation(v)**: `variationBeingEdited.set(v)`, `showForm.set(false)`. Sin cambios.
- **cancelVarForm()**: `variationBeingEdited.set(null)`. Sin cambios.
- **onVariationSave(input)**: crea o actualiza según `variationBeingEdited()`, luego `loadVariations()`. Sin cambios.
- **confirmArchive(varId)**: (ADR-0053 — reemplaza el antiguo `onArchive`, que llamaba a `archive()` directamente sin confirmación ni toast) busca la variación en `variations()` por `varId` (si no existe, no hace nada). `confirmationService.confirm({ header: t.instant('variation.archive_confirm_header'), message: t.instant('variation.archive_confirm_message', { name: variation.name }), icon: 'pi pi-exclamation-triangle', accept: ... })`. En `accept`: `await variationSvc.archive(exercise.id, varId)` → `messageService.add({ severity: 'success', summary: t.instant('variation.archived_ok') })` → `await loadVariations()`. En `catch`: `messageService.add({ severity: 'error', summary: t.instant('variation.archive_error') })`.
- **confirmDelete(varId)**: busca la variación en `variations()` por `varId` (si no existe, no hace nada). `confirmationService.confirm({ header: t.instant('variation.delete_confirm_header'), message: t.instant('variation.delete_confirm_message', { name: variation.name }), icon: 'pi pi-exclamation-triangle', accept: ... })`. En `accept`: `await variationSvc.delete(exercise.id, varId)` → `messageService.add({ severity: 'success', summary: t.instant('variation.deleted_ok') })` → `await loadVariations()`. En `catch (err)`: si `err instanceof HttpErrorResponse && err.status === 409` (la variación tiene historial de práctica — ADR-0053), `messageService.add({ severity: 'error', summary: t.instant('variation.delete_blocked') })`; en cualquier otro error, `messageService.add({ severity: 'error', summary: t.instant('variation.delete_error') })`. Requiere importar `HttpErrorResponse` de `@angular/common/http`. Único motivo de bloqueo posible (igual que Exercise/Practice Template, a diferencia de Category) — no hace falta un array de `codes`.
- **loadVariations()** (privado): `variations.set(await variationSvc.getAll(exercise.id, showArchived()))`. Sin cambios.

## Interactions — VariationListComponent

Sin métodos propios — los botones del template emiten `editRequested`/`archived`/`deleted` directamente, sin lógica intermedia.

## VariationService addition

`VariationService.delete(exerciseId: string, varId: string): Promise<void>` — nuevo método, mismo estilo que `archive()`:

```typescript
delete(exerciseId: string, varId: string): Promise<void> {
  return firstValueFrom(
    this.http.delete<void>(`/exercises/${exerciseId}/variations/${varId}`),
  )
}
```

Backend: `DELETE /exercises/:exerciseId/variations/:varId`. El use case `DeleteVariation` sigue el mismo patrón que `DeleteExercise`/`DeleteTemplate`: busca la variación, comprueba si tiene alguna fila de `PlannedExercise` con ese `variationId` (cualquier estado, no solo pendiente — nuevo método de puerto, ej. `VariationRepository.hasAnyPracticeHistory(id)`) y si la tiene lanza `Object.assign(new Error('Cannot delete: variation has practice history'), { status: 409 })`; si no, borra la fila. Un único motivo de bloqueo posible, así que la ruta responde `{ error: msg }` (sin `codes`). Ver ADR-0053.

## Layout

Sin cambios de layout más allá de un botón adicional en la fila de acciones de cada variación (`div` con `display:flex; gap:6px; justify-content:flex-end`, estilo inline ya existente). El resto de `ExerciseDetailComponent` (`.detail-card`, `.detail-header`, `.prop-row`, `.variations-header`, etc.) no se toca.

## Responsive

Ni `ExerciseDetailComponent` ni `VariationListComponent` tienen media queries hoy — no hay comportamiento específico por breakpoint que documentar; el nuevo botón "Eliminar" se renderiza igual en todos los tamaños de pantalla, igual que "Editar"/"Archivar".

## Loading state

Sin skeleton ni spinner dedicado — comportamiento existente sin cambios: `loadVariations()` puebla `variations()` de forma asíncrona tras `ngOnInit()`; hasta que resuelve, `app-variation-list` recibe un array vacío y muestra su propio estado vacío (ver abajo) momentáneamente. No se introduce loading state como parte de este cambio.

## Empty states

- **Sin variaciones** (`variations.length === 0`): `<p>` con `'variation.empty' | translate`, estilo inline `color:var(--text-muted);font-size:14px`. Sin cambios.

## CSS classes

Relevantes para esta zona del archivo real (sin cambios — incluidas aquí por completitud, ver `exercise-detail.component.ts` para el resto):

```css
.variations-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.variations-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.section-divider {
  border: none;
  border-top: 1px solid var(--border);
  margin: 16px 0;
}
```

`VariationListComponent` no tiene `styles` propios — usa `style="..."` inline en el template, sin cambios respecto al archivo real salvo el nuevo botón "Eliminar" (mismo patrón `p-button [label] size="small" severity="danger" [outlined]="true"` ya usado por "Archivar").

## i18n keys

| Key                                 | Spanish                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `variation.delete_btn`              | Eliminar                                                                  |
| `variation.archive_confirm_header`  | Archivar variación                                                        |
| `variation.archive_confirm_message` | ¿Archivar «{{name}}»?                                                     |
| `variation.archived_ok`             | Variación archivada                                                       |
| `variation.archive_error`           | Error al archivar la variación                                            |
| `variation.delete_confirm_header`   | Eliminar variación                                                        |
| `variation.delete_confirm_message`  | ¿Eliminar «{{name}}»? Esta acción no se puede deshacer.                   |
| `variation.deleted_ok`              | Variación eliminada                                                       |
| `variation.delete_error`            | Error al eliminar la variación                                            |
| `variation.delete_blocked`          | No se puede eliminar: tiene historial de práctica. Archívala en su lugar. |

Claves ya existentes reutilizadas (no añadir): `variation.title`, `variation.empty`, `variation.name`, `variation.difficulty`, `variation.bpm`, `variation.key`, `variation.archived`, `variation.edit_btn`, `variation.archive`, `variation.add`, `variation.cancel`, `variation.show_archived`.

## Validation

No aplica — este componente no contiene un formulario propio (la creación/edición de Variation vive en `app-variation-form`, fuera del alcance de este spec).

## Delta — Metronome Preset display (issue #452, ADR-0064)

### State — ExerciseDetailComponent (adiciones)

- `metronomePresetSvc = inject(MetronomePresetService)` — nuevo
- `metronomePresets = signal<MetronomePreset[]>([])` — nuevo, se puebla en `ngOnInit()` vía `await metronomePresetSvc.getAll()`, secuencialmente después de resolver `screenComponent` y antes de `loadVariations()`
- `metronomePresetName = computed(() => metronomePresets().find(p => p.id === exercise.metronomePresetId)?.name ?? null)` — nuevo

### Template — ExerciseDetailComponent (adiciones)

Nuevo `prop-row` justo después del de BPM (mismo bloque elidido arriba como "sin cambios por esta delta" — este es el único añadido dentro de él):

```
@if metronomePresetName()
  div.prop-row
    span.prop-label {{ 'exercise.field.metronome_preset' | translate }}
    span.prop-value {{ metronomePresetName() }}
```

`app-variation-list` gana un nuevo binding:

```
app-variation-list
  [variations]: variations()
  [metronomePresets]: metronomePresets()
  (editRequested): onEditVariation($event)
  (archived): confirmArchive($event)
  (deleted): confirmDelete($event)
```

### State — VariationListComponent (adiciones)

- `@Input() metronomePresets: MetronomePreset[] = []` — nuevo
- `presetName(id: string | null): string | null` — nuevo método: `null` si `id` es `null`, si no busca en `metronomePresets` por `id` y devuelve `.name` (o `null` si no se encuentra)

### Template — VariationListComponent (columna nueva)

Nueva columna entre Tonalidad y la de acciones, mostrando `v.resolvedMetronomePresetId` resuelto a nombre — no el id crudo ni el override sin resolver:

```
ng-template #header
  tr
    th {{ 'variation.name' | translate }}
    th (width: 7rem) {{ 'variation.difficulty' | translate }}
    th (width: 6rem) {{ 'variation.bpm' | translate }}
    th (width: 6rem) {{ 'variation.key' | translate }}
    th (width: 10rem) {{ 'exercise.field.metronome_preset' | translate }}
    th (width: 12rem)

ng-template #body let-v
  tr
    td ...(sin cambios)...
    td {{ v.resolvedDifficulty }}/5
    td {{ v.resolvedBpm ?? '—' }}
    td {{ v.key ?? '—' }}
    td {{ presetName(v.resolvedMetronomePresetId) ?? '—' }}
    td ...(acciones, sin cambios)...
```

Reutiliza `exercise.field.metronome_preset` (ya definida en `exercise-form-base-fields.spec.md`) — no se añade una clave `variation.*` nueva para esto.

## Delta — readOnly (Quick Practice, ADR-0067)

`quick-practice-page` reutiliza este mismo componente para su propia acción "Ver" (en vez de navegar a `/exercises/:id/edit`, que además rompía el botón atrás del navegador — no había cambio de URL que "volver" pudiera deshacer, así que el navegador volvía a la última URL real, `/exercises`). Ver `specs/ui/quick-practice-page.spec.md`.

### State (adición)

- `@Input() readOnly = false` — cuando es `true`, toda la sección de Variations (cabecera, toggle de archivadas, botón añadir, formulario, listado) queda fuera del árbol, no solo oculta visualmente. `ngOnInit()` tampoco llama a `loadVariations()` en ese caso — ninguna petición de red innecesaria. Por defecto `false`: `exercises-page` (el único consumidor previo) no cambia de comportamiento.
- El mismo `readOnly` se pasa a `app-exercise-attachment-panel` (`[readOnly]="readOnly"`) — oculta también el botón "Subir" y el botón de borrar de cada adjunto existente. Los adjuntos ya subidos siguen visibles/enlazables: ver o abrir una imagen o PDF de referencia no es una modificación. Ver `specs/ui/exercise-attachment-panel.spec.md` si existe, o el propio componente (`exercise-attachment-panel.component.ts`) — no hay spec dedicado todavía.

### Template (delta)

El bloque completo desde `hr.section-divider` hasta el final (`app-variation-list`) queda envuelto en `@if (!readOnly) { ... }`.

`app-exercise-attachment-panel` recibe `[readOnly]="readOnly"` además de `[exerciseId]="exercise.id"`.

### Razón

Quick Practice siempre practica el Exercise base, nunca ofrece elegir una Variation (decisión de la sesión de grilling original, ver ADR-0067) — mostrar gestión de Variations (o cualquier botón para crear/modificar una) en este contexto ofrecería una elección que este flujo nunca usa. Por el mismo motivo, tampoco se puede subir ni borrar adjuntos: la vista de Quick Practice es "mirar, no tocar" — no una pantalla de gestión. `quick-practice-page` pasa `[readOnly]="true"`.
