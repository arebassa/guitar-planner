# LibraryScaleDetailPage

## Metadata

- **Type**: page
- **Selector**: `app-library-scale-detail-page`
- **File**: `frontend/src/app/infrastructure/library/library-scale-detail-page.component.ts`
- **Route**: `/library/scales/:id`

## Purpose

Página de detalle de una Escala. Muestra el nombre derivado, la raíz y el tipo de escala. Permite gestionar las ScaleFingerings de la escala: ver la lista, añadir, editar y eliminar digitaciones. El editor de digitaciones se abre como diálogo.

## State

- `scale = signal<ScaleDetail | null>(null)` — escala cargada con sus fingerings
- `loading = signal(false)`
- `showFingeringDialog = signal(false)` — controla visibilidad del diálogo de edición
- `fingeringBeingEdited = signal<ScaleFingering | null>(null)` — null = crear, poblado = editar
- `scaleService = inject(ScaleService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `router = inject(Router)`
- `activatedRoute = inject(ActivatedRoute)`
- `t = inject(TranslateService)`

### Tipo `ScaleDetail`

```ts
interface ScaleDetail {
  id: string
  root: string // 'C', 'C#', …, 'B'
  scaleTypeId: string
  scaleTypeName: string // e.g. 'Dórico'
  name: string // "{root} {scaleTypeName}" — derivado en backend
  fingerings: ScaleFingering[]
  exerciseCount: number // ejercicios que referencian esta escala
}

interface ScaleFingering {
  id: string
  label: string // e.g. "Posición 1"
  order: number
  startFret: number
  fretSpan: number
  positions: Array<{
    string: number // 1–6 (1 = E4 más agudo)
    fret: number
    isRoot: boolean
    finger?: 1 | 2 | 3 | 4
  }>
}
```

## Template

```
p-toast
p-confirmdialog

// Diálogo del editor de digitaciones (ver spec: scale-fingering-editor.spec.md)
app-scale-fingering-editor-dialog
  [visible]="showFingeringDialog()"
  (visibleChange)="showFingeringDialog.set($event)"
  [scaleId]="scale()?.id"
  [scaleFingering]="fingeringBeingEdited()"    // null = crear, objeto = editar
  [scaleIntervals]="scale()?.scaleTypeIntervals"  // para renderizar notas/grados
  (saved)="onFingeringSaved()"

div.page-layout  @if !loading() && scale()

  // Cabecera
  div.page-header
    div.page-header__back
      p-button [text] icon="pi pi-arrow-left"
        [label]: 'action.back' | translate
        (onClick): router.navigate(['/library/scales'])

  // Card de identidad de la escala
  p-card styleClass="scale-identity-card"
    div.scale-identity
      div.scale-identity__title
        h1.scale-name → scale().name
        div.scale-identity__badges
          p-tag [value]="scale().root" severity="secondary"
          p-tag [value]="scale().scaleTypeName" severity="info"
      div.scale-identity__actions
        p-button severity="secondary" icon="pi pi-pencil"
          [label]: 'action.edit' | translate
          (onClick): router.navigate(['/library/scales', scale().id, 'edit'])

  // Sección de digitaciones
  p-card
    header
      div.section-header
        span → 'library.scale.fingerings_section' | translate
        p-button severity="secondary" icon="pi pi-plus"
          [label]: 'library.scale.add_fingering' | translate
          (onClick): openFingeringDialog(null)

    // Sin digitaciones
    @if scale().fingerings.length === 0
      div.empty-fingerings
        i.pi.pi-th-large.empty-state__icon
        p.empty-state__title → 'library.scale.no_fingerings' | translate
        p-button severity="secondary" icon="pi pi-plus"
          [label]: 'library.scale.add_fingering' | translate
          (onClick): openFingeringDialog(null)

    // Lista de digitaciones
    @else
      div.fingerings-grid
        @for fingering of scale().fingerings; track fingering.id
          div.fingering-card
            // SVG del diagrama de mástil (renderizado por ScaleFingeringRenderer)
            app-scale-fingering-svg
              [fingering]="fingering"
              [scaleIntervals]="scale()?.scaleTypeIntervals"
              displayMode="empty"         // en el listado siempre sin etiquetas
            div.fingering-card__footer
              span.fingering-card__label → fingering.label
              div.fingering-card__actions
                p-button [text] severity="secondary" icon="pi pi-pencil"
                  [ariaLabel]: 'action.edit' | translate
                  (onClick): openFingeringDialog(fingering)
                p-button [text] severity="danger" icon="pi pi-trash"
                  [ariaLabel]: 'action.delete' | translate
                  (onClick): confirmDeleteFingering(fingering)

// Loading state
@if loading()
  div.page-layout
    p-skeleton height="160px" styleClass="mb-4"
    p-skeleton height="320px"
```

## Interactions

- **ngOnInit**: `loadScale()`.
- **loadScale()**: `loading.set(true)` → `ScaleService.getById(id)` → `scale.set(result)` → `loading.set(false)`. En error: `p-toast severity="error"` con `i18n: 'library.scale.load_error'` + `router.navigate(['/library/scales'])`.
- **openFingeringDialog(fingering | null)**: `fingeringBeingEdited.set(fingering)` + `showFingeringDialog.set(true)`.
- **onFingeringSaved()**: cierra el diálogo (`showFingeringDialog.set(false)` + `fingeringBeingEdited.set(null)`) → recarga escala con `loadScale()`.
- **confirmDeleteFingering(fingering)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.scale.delete_fingering_confirm'` (interpolando `fingering.label`). En confirmar: `ScaleService.deleteFingering(scale().id, fingering.id)` → `loadScale()`. En error: `p-toast severity="error"` con `i18n: 'library.scale.delete_fingering_error'`.

## Layout

Columna única. `max-width: 900px; margin: 0 auto; padding: 24px; display: flex; flex-direction: column; gap: 24px;`

### Cabecera de página

`display: flex; align-items: center; gap: 12px;`

### Card de identidad

`.scale-identity`: `display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;`

### Sección de digitaciones

`.section-header`: `display: flex; align-items: center; justify-content: space-between; gap: 12px;`

`.fingerings-grid`: `display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 16px;`

`.fingering-card`: `display: flex; flex-direction: column; border: 1px solid var(--surface-border); border-radius: var(--radius, 6px); background: var(--surface-card); overflow: hidden;`

`.fingering-card__footer`: `padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--surface-border);`

## Responsive

| Elemento           | Móvil (< 768px)                         | Escritorio (≥ 768px)                              |
| ------------------ | --------------------------------------- | ------------------------------------------------- |
| `.page-layout`     | `padding: 16px`                         | `padding: 24px; max-width: 900px; margin: 0 auto` |
| `.fingerings-grid` | `grid-template-columns: repeat(2, 1fr)` | `repeat(auto-fill, minmax(180px, 1fr))`           |
| `.scale-identity`  | `flex-direction: column`                | `flex-direction: row`                             |

## Loading state

`@if loading()` muestra:

- `p-skeleton height="160px"` (card identidad).
- `p-skeleton height="320px"` (card digitaciones).

Error: `p-toast severity="error"` + navegación a `/library/scales`.

## Empty states

- **Sin digitaciones**: icono `pi-th-large` (48px, secondary) + texto `'library.scale.no_fingerings'` + botón "Añadir digitación".

## CSS classes

```css
.page-layout {
  max-width: 900px;
  margin: 0 auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.page-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.scale-identity-card {
} /* usa estilos de p-card */
.scale-identity {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}
.scale-identity__title {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scale-name {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0;
}
.scale-identity__badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.scale-identity__actions {
  flex-shrink: 0;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--text-color);
}
.fingerings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
  margin-top: 16px;
}
.fingering-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  overflow: hidden;
  transition: border-color 0.15s;
}
.fingering-card:hover {
  border-color: var(--primary-color);
}
.fingering-card__footer {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--surface-border);
}
.fingering-card__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fingering-card__actions {
  display: flex;
  gap: 2px;
}
.empty-fingerings {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 24px;
  text-align: center;
}
.empty-state__icon {
  font-size: 48px;
  color: var(--text-color-secondary);
}
.empty-state__title {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .page-layout {
    padding: 16px;
  }
  .fingerings-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .scale-identity {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                      | Spanish                                   |
| ---------------------------------------- | ----------------------------------------- |
| `library.scale.fingerings_section`       | Digitaciones                              |
| `library.scale.add_fingering`            | Añadir digitación                         |
| `library.scale.no_fingerings`            | Esta escala no tiene digitaciones todavía |
| `library.scale.load_error`               | Error al cargar la escala                 |
| `library.scale.delete_fingering_confirm` | ¿Eliminar la digitación «{{label}}»?      |
| `library.scale.delete_fingering_error`   | Error al eliminar la digitación           |
| `action.edit`                            | Editar                                    |
| `action.back`                            | Volver                                    |
| `action.delete`                          | Eliminar                                  |

## Validation

Sin formulario en esta página — las validaciones están en el diálogo de digitación (ver `scale-fingering-editor.spec.md`).
