# ChordProgressionFormComponent

## Metadata

- **Type**: component (shared form, no route)
- **Selector**: `app-chord-progression-form`
- **File**: `frontend/src/app/infrastructure/library/chord-progression-form.component.ts`
- **Utils**: `frontend/src/app/infrastructure/library/chord-progression-form.utils.ts`

## Purpose

Componente compartido que renderiza los campos de una `ChordProgression`. Se usa en dos contextos:

1. **Página de biblioteca** (`/library/chord-progressions/new` y `/library/chord-progressions/:id/edit`) como formulario principal.
2. **Formulario de ejercicio chord_changes** cuando el usuario elige crear una nueva progresión inline con "Guardar como progresión".

La tarjeta de cada acorde seleccionado (nombre + diagrama con selector de digitación) es `ChordFingeringCardComponent` (`app-chord-fingering-card`), compartida con `ChordChangesExerciseFormComponent`. Ver `specs/ui/chord-fingering-card.spec.md`.

## Inputs / Outputs

| Name        | Type                 | Required | Description                                  |
| ----------- | -------------------- | -------- | -------------------------------------------- |
| `[form]`    | `FormGroup`          | yes      | FormGroup con los controles de la progresión |
| `(touched)` | `EventEmitter<void>` | no       | Emitido al hacer blur en el campo nombre     |

## Controles del formulario (utils)

```typescript
form = new FormGroup({
  ...createChordProgressionFormControls(),
})
```

`createChordProgressionFormControls()` retorna:

| Control  | Tipo                          | Validators            | Valor inicial |
| -------- | ----------------------------- | --------------------- | ------------- |
| `name`   | `FormControl<string>`         | `Validators.required` | `''`          |
| `chords` | `FormControl<ChordRef[]>`     | `atLeastTwoValidator` | `[]`          |
| `key`    | `FormControl<string \| null>` | —                     | `null`        |

`extractChordProgressionPayload(form)` mapea los controles al payload REST.

## Types

```typescript
interface ChordRef {
  chordId: string
  fingeringId: string | null
}
```

## State (interno)

- `chordSearchResults = signal<Chord[]>([])` — resultados del autocomplete
- `selectedChords = signal<ChordRef[]>([])` — lista de acordes en orden; sincronizada con `ctrl('chords')`

## Template

```
div.chord-progression-form

  // Nombre
  p-floatlabel
    input pInputText id="field-progression-name"
      [formControl]: ctrl('name')
      (blur): touched.emit()
      style: "width: 100%"
    label for="field-progression-name": i18n: 'library.chord_progression.field.name'

  // Selector de acordes
  div.field
    label for="field-progression-chords": i18n: 'library.chord_progression.field.chords'
    p-autocomplete id="field-progression-chords"
      [suggestions]: chordSearchResults()
      field: "name"
      [multiple]: true
      (completeMethod): searchChords($event)
      (onSelect): onChordSelected($event)
      (onUnselect): onChordRemoved($event)
      [placeholder]: 'library.chord_progression.field.chords_placeholder' | translate
      ng-template #item let-chord → {{ chord.name }}

    // Lista ordenable de acordes seleccionados (drag & drop, envuelve por ancho)
    @if selectedChords().length > 0
      div.chord-drag-list cdkDropList [cdkDropListData]: selectedChords() (cdkDropListDropped): onDrop($event)
        @for ref of selectedChords() track ref.chordId; let $index = $index
          div cdkDrag
            app-chord-fingering-card
              [chordId]: ref.chordId
              [name]: chordNameById(ref.chordId)
              [fingeringId]: ref.fingeringId
              [showDelete]: true
              (fingeringIdChange): onFingeringChange($index, $event)
              (deleted): removeFromProgression($index)

  // Tonalidad (opcional)
  p-floatlabel
    input pInputText id="field-progression-key"
      [formControl]: ctrl('key')
      style: "width: 100%"
    label for="field-progression-key": i18n: 'library.chord_progression.field.key'
```

## Interacciones

- **searchChords($event)**: llama `ChordService.search($event.query)` → actualiza `chordSearchResults()`
- **onChordSelected($event)**: añade `{ chordId: $event.id, fingeringId: null }` a `selectedChords()` y actualiza `ctrl('chords')`
- **onChordRemoved($event)**: elimina de `selectedChords()` donde `chordId === $event.id`; actualiza `ctrl('chords')`
- **onDrop($event)**: `moveItemInArray` sobre `orderedChords` con `previousIndex`/`currentIndex`; actualiza `ctrl('chords')`
- **removeFromProgression(index)**: elimina el acorde en esa posición de `orderedChords`; actualiza `ctrl('chords')`
- **onFingeringChange(index, fingeringId)**: actualiza `fingeringId` del acorde en esa posición; actualiza `ctrl('chords')`
- **chordNameById(id)**: busca el nombre del acorde en el servicio por id (caché local)

## CSS classes (component-scoped)

```css
.chord-progression-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chord-drag-list {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  border: 1px dashed var(--surface-border);
  border-radius: 6px;
  min-height: 60px;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.chord-drag-list.cdk-drop-list-receiving {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 4%, transparent);
}
```

The per-card look (name, delete button, fingering picker sizing) lives in `ChordFingeringCardComponent` — see `specs/ui/chord-fingering-card.spec.md`. This component only owns the `cdkDropList` wrapping/reordering.

## Uso en página de biblioteca

```html
<!-- /library/chord-progressions/new -->
<app-chord-progression-form [form]="form" (touched)="isTouched.set(true)" />
```

## Uso inline en formulario de ejercicio

```html
<!-- Dentro de chord-changes-exercise-form, cuando el usuario crea una progresión nueva -->
<app-chord-progression-form [form]="newProgressionForm" (touched)="isTouched.set(true)" />
```

## i18n keys

| Key                                                  | Spanish                 |
| ---------------------------------------------------- | ----------------------- |
| `library.chord_progression.field.name`               | Nombre de la progresión |
| `library.chord_progression.field.chords`             | Acordes                 |
| `library.chord_progression.field.chords_placeholder` | Buscar acorde...        |
| `library.chord_progression.field.key`                | Tonalidad (opcional)    |

## Validación

- `{ key: 'validation.chord_progression.name_required', fieldId: 'field-progression-name' }` — nombre vacío
- `{ key: 'validation.chord_progression.chords_required', fieldId: 'field-progression-chords' }` — menos de 2 acordes
