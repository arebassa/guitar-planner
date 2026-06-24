# LibraryChordFormPage

## Metadata

- **Type**: page-form
- **Selector**: `app-library-chord-form-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-form-page.component.ts`
- **Routes**: `/library/chords/new` (crear) · `/library/chords/:id/edit` (editar)

## Purpose

Formulario de creación y edición de acordes. Columna izquierda: `ChordNameBuilderComponent` (selector de raíz, calidad y nombre). Columna derecha: dificultad (estrellas) y tags (chips toggle + input para nuevos).

## Sub-component: ChordNameBuilderComponent

- **Selector**: `app-chord-name-builder`
- **File**: `frontend/src/app/infrastructure/library/chord-name-builder.component.ts`
- **Inputs**: `nameControl: AbstractControl` (required), `rootControl?: AbstractControl`, `qualityControl?: AbstractControl`

### ChordNameBuilder state

- `selectedNatural = signal<string | null>(null)` — nota natural seleccionada (C D E F G A B)
- `selectedModifier = signal<'' | '#' | 'b'>('')` — modificador seleccionado
- `selectedQuality = signal<string | null>(null)` — calidad seleccionada
- `selectedRoot = computed<string | null>()` — `selectedNatural() + selectedModifier()` o null
- `assembledName = computed<string>()` — `root + quality` (major = sin sufijo)

### ChordNameBuilder constants

```typescript
const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const

const MODIFIERS = [
  { value: '#' as const, label: '#' },
  { value: 'b' as const, label: '♭' },
] as const

const QUALITY_GROUPS = [
  {
    key: 'basic',
    labelKey: 'library.chord.filter.quality_basic',
    values: ['major', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus2', 'sus4'],
  },
  {
    key: 'extended',
    labelKey: 'library.chord.filter.quality_extended',
    values: ['m9', '9', '11', '13', 'add9', '6', 'm6', '7sus4'],
  },
  {
    key: 'altered',
    labelKey: 'library.chord.filter.quality_altered',
    values: ['7b5', '7#5', '7b9', '7#9', '7#11', '13b9', '13#9'],
  },
] as const
```

### ChordNameBuilder interactions

- **ngOnInit**: si `rootControl.value` existe, llama `parseRoot()` → inicializa `selectedNatural` y `selectedModifier`. Si `qualityControl.value` existe, inicializa `selectedQuality`.
- **parseRoot(root)**: separa la nota natural y el modificador (e.g. `'A#'` → `{natural:'A', modifier:'#'}`, `'Bb'` → `{natural:'B', modifier:'b'}`, `'G'` → `{natural:'G', modifier:''}`).
- **pickNatural(note)**: toggle — si nota activa → deselecciona nota y resetea modifier a `''`; si distinta → selecciona. Actualiza `rootControl`. Llama `syncName()`.
- **pickModifier(mod)**: si `mod` ya activo y `mod !== ''` → resetea a `''`; si no → selecciona. Actualiza `rootControl`. Llama `syncName()`.
- **pickQuality(q)**: toggle — si calidad activa → deselecciona; si no → selecciona. Actualiza `qualityControl`. Llama `syncName()`.
- **syncName()**: si `assembledName()` tiene valor, actualiza `nameControl`.

### ChordNameBuilder template

```
div.chord-builder

  // Root picker
  div.builder-section
    span.builder-section__title → 'library.chord.builder.root' | translate
    div.root-row
      @for note of naturalNotes; track note
        button.root-btn type="button"
          [class.root-btn--active]="selectedNatural() === note"
          (click): pickNatural(note)
          → note
    div.modifier-row
      @for mod of modifiers; track mod.value
        button.modifier-btn type="button"
          [class.modifier-btn--active]="selectedModifier() === mod.value"
          (click): pickModifier(mod.value)
          → mod.label

  // Quality picker
  div.builder-section
    span.builder-section__title → 'library.chord.builder.quality' | translate
    div.quality-groups
      @for group of qualityGroups; track group.key
        div
          div.quality-group__label → group.labelKey | translate
          div.quality-chips
            @for q of group.values; track q
              button.quality-btn type="button"
                [class.quality-btn--active]="selectedQuality() === q"
                (click): pickQuality(q)
                → q === 'major' ? ('library.chord.quality.major' | translate) : q

  // Name override
  div.builder-section
    span.builder-section__title → 'library.chord.builder.name' | translate
    input pInputText
      [ngModel]="nameControl.value"
      (ngModelChange)="nameControl.setValue($event)"
      style="width: 100%"
```

## State (LibraryChordFormPage)

- `loading = signal(false)`
- `loadError = signal(false)`
- `isEditMode = signal(false)` — true si hay `:id` en la ruta
- `allTags = signal<string[]>([])` — tags de toda la biblioteca + tags del acorde actual (merged y sorted)
- `newTagInput = ''` — valor del input de nuevo tag
- `form = new FormGroup({ name, root, quality, difficulty, tags })`
- `chordService = inject(ChordService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

### Form controls

| Control      | Type                          | Validators             |
| ------------ | ----------------------------- | ---------------------- |
| `name`       | `FormControl<string>`         | required, minLength(1) |
| `root`       | `FormControl<string \| null>` | none                   |
| `quality`    | `FormControl<string \| null>` | none                   |
| `difficulty` | `FormControl<number \| null>` | none                   |
| `tags`       | `FormControl<string[]>`       | none (nonNullable)     |

## Template

```
p-toast

// Sticky header
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1 → isEditMode() ? form.controls.name.value : ('library.chord.new' | translate)
    p-button [label]="'action.save' | translate"
      [disabled]="form.invalid"
      (onClick): onSave()

@if loading()
  div style="padding:24px"
    p-skeleton height="300px" styleClass="w-full"

@else if loadError()
  div style="padding:24px"
    p-message severity="error" [text]="'library.chord.load_error' | translate"

@else
  div.page-content

    // Left: chord name builder
    app-chord-name-builder
      [nameControl]="form.controls.name"
      [rootControl]="form.controls.root"
      [qualityControl]="form.controls.quality"

    // Right: metadata
    div.metadata-col

      // Difficulty (star rating)
      div.field
        label for="field-difficulty" → 'library.chord.field.difficulty' | translate
        p-rating id="field-difficulty"
          [formControl]="form.controls.difficulty"
          [stars]=5

      // Tags
      div.field
        label → 'library.chord.field.tags' | translate

        // New tag input (above the list)
        div.tag-new-row
          input pInputText
            [(ngModel)]="newTagInput"
            [ngModelOptions]="{ standalone: true }"
            (keyup.enter): addNewTag()
            [placeholder]="'library.chord.field.tags_placeholder' | translate"
          p-button [text] severity="secondary" icon="pi pi-plus"
            [ariaLabel]="'action.add' | translate"
            (onClick): addNewTag()

        // Existing tags as toggle chips
        @if allTags().length > 0
          div.tag-picker
            @for tag of allTags(); track tag
              button.tag-chip type="button"
                [class.tag-chip--active]="isTagSelected(tag)"
                (click): toggleTag(tag)
                → tag
```

## Interactions

- **ngOnInit**: extrae `chordId` de `route.snapshot.paramMap`. Carga en paralelo: si edición `loadChord()`, siempre `ChordService.getTags()`. Al finalizar: merge `[...tags, ...form.controls.tags.value].sort()` → `allTags.set(merged)`.
- **loadChord()**: `ChordService.getById(chordId)` → `form.setValue({ name, root, quality, difficulty, tags })`.
- **isTagSelected(tag)**: `form.controls.tags.value.includes(tag)`.
- **toggleTag(tag)**: añade o elimina `tag` de `form.controls.tags.value`.
- **addNewTag()**: trim `newTagInput`; si vacío → no-op. Si no está en `allTags()` → añade y reordena `allTags`. Si no está seleccionado → selecciona. Resetea `newTagInput = ''`.
- **navigateBack()**: edición → `/library/chords/:id`; creación → `/library/chords`.
- **onSave()**: si `form.invalid` → no-op. Edición → `ChordService.update(id, payload)` → navega a `/library/chords/:id`. Creación → `ChordService.create(payload)` → navega a `/library/chords/:id`. En error: `p-toast severity="error"` con `i18n: 'library.chord.save_error'`.

## Layout

- `.sticky-header`: `position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border);`
- `.page-content`: `display: grid; grid-template-columns: 1fr 280px; gap: 32px; padding: 24px; max-width: 960px; align-items: start;`
- `.metadata-col`: `display: flex; flex-direction: column; gap: 20px; padding-top: 4px;`

## Responsive

| Element         | Mobile (< 768px)             | Desktop (≥ 768px)                  |
| --------------- | ---------------------------- | ---------------------------------- |
| `.page-content` | `grid-template-columns: 1fr` | `grid-template-columns: 1fr 280px` |
| Page padding    | `16px`                       | `24px`                             |

## CSS classes

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px);
  z-index: 99;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.sticky-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  gap: 16px;
}
.sticky-header__bar h1 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  flex: 1;
}
.page-content {
  display: grid;
  grid-template-columns: 1fr 280px;
  gap: 32px;
  padding: 24px;
  max-width: 960px;
  align-items: start;
}
.metadata-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 4px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-color-secondary);
}
.tag-new-row {
  display: flex;
  gap: 4px;
  align-items: center;
}
.tag-new-row input {
  flex: 1;
}
.tag-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag-chip {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--surface-border);
  border-radius: 12px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.tag-chip:hover:not(.tag-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.tag-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}

/* ChordNameBuilder styles */
.chord-builder {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.builder-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.builder-section__title {
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-color-secondary);
}
.root-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.root-btn {
  min-width: 40px;
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.95rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.root-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
.modifier-row {
  display: flex;
  gap: 6px;
}
.modifier-btn {
  min-width: 36px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color-secondary);
  font-size: 0.875rem;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.modifier-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
.quality-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.quality-btn {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 12px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.quality-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
```

## i18n keys

| Key                                     | Spanish                    |
| --------------------------------------- | -------------------------- |
| `library.chord.new`                     | Nuevo acorde               |
| `library.chord.load_error`              | Error al cargar el acorde  |
| `library.chord.save_error`              | Error al guardar el acorde |
| `library.chord.field.difficulty`        | Dificultad (1-5)           |
| `library.chord.field.tags`              | Tags                       |
| `library.chord.field.tags_placeholder`  | Añadir tag...              |
| `library.chord.builder.root`            | Raíz                       |
| `library.chord.builder.quality`         | Calidad                    |
| `library.chord.builder.name`            | Nombre del acorde          |
| `library.chord.quality.major`           | mayor                      |
| `library.chord.filter.quality_basic`    | Básicas                    |
| `library.chord.filter.quality_extended` | Extendidas                 |
| `library.chord.filter.quality_altered`  | Alteradas                  |
| `action.save`                           | Guardar                    |
| `action.add`                            | Añadir                     |
