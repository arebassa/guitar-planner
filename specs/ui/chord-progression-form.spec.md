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

La parte de "buscar acorde → arrastrar a la secuencia → elegir digitación por posición" está encapsulada en `ChordSequenceEditorComponent` (`app-chord-sequence-editor`), compartida con `ChordChangesExerciseFormComponent` (modo Definida). Ver `specs/ui/chord-sequence-editor.spec.md`. Este componente delega esa parte por completo — solo añade los campos `nombre`/`tonalidad` alrededor.

## Inputs / Outputs

| Name        | Type                 | Required | Description                                                       |
| ----------- | -------------------- | -------- | ----------------------------------------------------------------- |
| `[form]`    | `FormGroup`          | yes      | FormGroup con los controles de la progresión                      |
| `(touched)` | `EventEmitter<void>` | no       | Emitido al hacer blur en el campo nombre o al cambiar los acordes |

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

## Template

```
div.chord-progression-form

  // Nombre
  div.field
    label for="field-progression-name": i18n: 'library.chord_progression.field.name'
    input pInputText id="field-progression-name"
      [formControl]: ctrl('name')
      (blur): touched.emit()
      style: "width: 100%"

  // Acordes de la progresión — delega en ChordSequenceEditorComponent
  div.field
    label for="field-progression-chords": i18n: 'library.chord_progression.field.chords'
    app-chord-sequence-editor
      fieldId="field-progression-chords"
      [initialValue]: ctrl('chords').value
      (valueChange): onChordsChange($event)

  // Tonalidad (opcional)
  div.field
    label for="field-progression-key": i18n: 'library.chord_progression.field.key'
    input pInputText id="field-progression-key"
      [formControl]: ctrl('key')
      style: "width: 100%"
```

Nótese que `ChordSequenceEditorComponent` lee `ctrl('chords').value` una sola vez al montarse (`ngOnInit`); este componente no necesita reaccionar a cambios posteriores del `FormGroup` desde fuera, ya que es la propia página (crear/editar) la que instancia `ChordProgressionFormComponent` una vez con los datos ya cargados.

## Interacciones

- **ctrl(name)**: accesor tipado a los controles del `form`
- **onChordsChange(chords)**: `ctrl('chords').setValue(chords)`; emite `touched`

Toda la lógica de búsqueda, arrastre, repetidos, digitación por posición y borrado vive en `ChordSequenceEditorComponent` — ver `specs/ui/chord-sequence-editor.spec.md` para sus interacciones (`searchChords`, `onChordSelected`, `removeChord`, `onDrop`, `removeFromEntry`, `onFingeringChange`, `chordNameById`).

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

.field label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-color-secondary);
}
```

Todo el resto del estilo (buscador, paleta, `cdkDropList`, tarjetas) vive en `ChordSequenceEditorComponent` / `ChordFingeringCardComponent`.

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
