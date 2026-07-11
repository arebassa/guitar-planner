# ChordSequenceEditorComponent

## Metadata

- **Type**: component (shared, presentational + internal state)
- **Selector**: `app-chord-sequence-editor`
- **File**: `frontend/src/app/infrastructure/library/chord-sequence-editor.component.ts`

## Purpose

Search + palette + drag-and-drop ordered sequence of chords, each with its own fingering picker. A chord may appear more than once in the sequence (repeats allowed) — each occurrence carries an **independent** fingering (per-position, not per-chord). Extracted out of the middle section of `ChordProgressionFormComponent` so `ChordChangesExerciseFormComponent`'s fixed-mode sequence editor can reuse the exact same interaction (search, reorder, duplicate, per-position fingering, per-position delete) without duplicating the palette/drop-list wiring.

Used by:

1. **`ChordProgressionFormComponent`** — wraps it alongside `name`/`key` fields. See `specs/ui/chord-progression-form.spec.md`.
2. **`ChordChangesExerciseFormComponent`** — used directly (no wrapper) when `generationMode === 'fixed'`. See `specs/ui/chord-changes-exercise-form.spec.md`.

Does not include a `<label>` — callers wrap it with their own contextual label (e.g. "Acordes de la progresión" vs "Secuencia de cambios").

## Inputs / Outputs

| Name             | Type                       | Required | Default                   | Description                                                                                                                                      |
| ---------------- | -------------------------- | -------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `[initialValue]` | `ChordRef[]`               | no       | `[]`                      | Seed read **once** on `ngOnInit`. The caller is expected to remount this component (e.g. via `@if`) to reseed it declaratively.                  |
| `[fieldId]`      | `string`                   | no       | `'chord-sequence-search'` | `id` applied to the search input, so a caller's `<label for="...">` can target it.                                                               |
| `(valueChange)`  | `EventEmitter<ChordRef[]>` | —        | —                         | Emitted on every mutation: add via search, reorder/duplicate via drag, per-position fingering change, per-position delete, palette-level remove. |

### Public method (imperative reseed)

| Method                     | Description                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `load(chords: ChordRef[])` | Replaces the current content. For a caller that needs to push new data into an **already-mounted** instance (e.g. `ChordChangesExerciseFormComponent`'s "Cargar desde progresión" while already in Fixed mode — `initialValue` alone won't do, since the component isn't remounting). Access via `@ViewChild(ChordSequenceEditorComponent)`. |

## Types

```typescript
interface ChordRef {
  chordId: string
  fingeringId: string | null
}
```

(Same domain type as `domain/chord-progression.ts`.)

## State (internal)

- `chordSearchResults = signal<Chord[]>([])` — autocomplete results
- `paletteChords: Chord[]` — unique chords in the palette (draggable chips)
- `orderedChords: ChordRef[]` — the sequence itself; may contain repeated `chordId`s, each with its own `fingeringId`
- `searchQuery: Chord | null` — bound to the single-mode autocomplete; cleared after each selection

## Template

```
// Single-mode search: clears after each selection
p-autocomplete [id]: fieldId
  [suggestions]: chordSearchResults()
  field: "name"
  [multiple]: false
  [(ngModel)]: searchQuery
  (completeMethod): searchChords($event)
  (onSelect): onChordSelected($event)
  placeholder: i18n: 'library.chord_progression.field.chords_placeholder'
  ng-template #item let-chord → {{ chord.name }}

@if paletteChords.length > 0
  app-ordered-chip-list
    [items]: paletteItems
    [connectedTo]: [sequenceList]
    [removeAriaLabel]: 'action.remove' | translate
    (remove): removeChord($event.data)

  p.progression-label → i18n: 'library.chord_progression.progression_label'

  // Sequence grid: accepts drops from palette + reorderable; repeats allowed
  div #sequenceList="cdkDropList" cdkDropList cdkDropListOrientation="mixed"
      [cdkDropListData]: orderedChords
      (cdkDropListDropped): onDrop($event)
      class="chord-drag-list"
    @for ref of orderedChords track $index
      div cdkDrag class="chord-drag-item"
        app-chord-fingering-card
          [chordId]: ref.chordId
          [name]: chordNameById(ref.chordId)
          [fingeringId]: ref.fingeringId
          [showDelete]: true
          (fingeringIdChange): onFingeringChange($index, $event)
          (deleted): removeFromEntry($index)
```

## Interactions

- **searchChords($event)**: `ChordService.search($event.query)` → `chordSearchResults()`
- **onChordSelected($event)**: ignored if the chord is already in the palette; otherwise adds it to `paletteChords` and appends `{ chordId, fingeringId: null }` to `orderedChords`; emits
- **removeChord(chord)**: removes the chord from the palette **and every occurrence** of it from `orderedChords`; emits
- **onDrop($event)**: same-container drop → `moveItemInArray` (reorder); cross-container drop (from the palette) → inserts a **new** `{ chordId, fingeringId: null }` instance at the drop position (repeats allowed); emits
- **removeFromEntry(index)**: removes only that position from `orderedChords` (other occurrences of the same chord are untouched); emits
- **onFingeringChange(index, fingeringId)**: updates the `fingeringId` at that position only — **not** shared across other occurrences of the same chord; emits
- **chordNameById(id)**: local cache lookup, populated by `searchChords`/`seed`

## CSS classes (component-scoped)

```css
.progression-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-color-secondary);
  margin-top: 4px;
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
.chord-drag-item {
  cursor: grab;
  user-select: none;
}
.cdk-drag-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 6px 6px;
  width: 72px;
  background: var(--surface-card);
  border: 1px solid var(--primary-color);
  border-radius: 6px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
  box-sizing: border-box;
}
.cdk-drag-placeholder {
  width: 72px;
  min-height: 96px;
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
  border: 1px dashed var(--primary-color);
  border-radius: 6px;
  opacity: 0.6;
}
.cdk-drag-animating {
  transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
}
.chord-drag-list.cdk-drop-list-dragging .chord-drag-item:not(.cdk-drag-placeholder) {
  transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
}
```

Per-card look (name, delete button, fingering picker sizing) lives in `ChordFingeringCardComponent` — see `specs/ui/chord-fingering-card.spec.md`. This component only owns the search/palette/drop-list wiring.

## Notes for callers

- **Repeats, per-position fingering**: two entries with the same `chordId` are independent — reordering, deleting, or changing the fingering of one does not affect the other. This is a deliberate design choice for `chord_changes` fixed-mode practice (e.g. `G` with one fingering at position 1, a different fingering at position 4).
- **Reseeding**: `[initialValue]` is read once on init only. To reseed declaratively, remount the component (e.g. wrap it in `@if`). To reseed an already-mounted instance, use the `load()` method via `@ViewChild`.
