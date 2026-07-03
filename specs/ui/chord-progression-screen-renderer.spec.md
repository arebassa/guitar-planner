# Chord Progression Screen Renderer

## Metadata

- **Type**: component (static screen renderer, plugin `screenComponent`)
- **Selector**: `app-chord-progression-screen-renderer`
- **File**: `frontend/src/app/infrastructure/exercises/chord-progression-screen-renderer.component.ts`
- **Registered as**: the `chord_progression` plugin's `screenComponent` in `ExerciseTypeRegistryService` (sibling of `FretboardNotesScreenRendererComponent`).
- **Used by**: `exercise-detail.component` (via `ngComponentOutlet` with `{ payload: exercise.payload }`). Not used in execution (that is the interactive `chord-progression-execution`). PDF target is out of scope.

## Purpose

Statically summarise a `chord_progression` exercise — its mode, its transposable degree progression (Roman numeral + quality), and its strumming pattern — for the exercise detail page.

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // ngComponentOutlet contract

private readonly strummingSvc = inject(StrummingPatternService)

readonly strummingPattern = signal<StrummingPattern | null>(null)
readonly strummingLoading = signal(false)
```

Derived directly from `payload` (no signals needed — the payload is a constant `@Input`):

```ts
get mode(): string { return (this.payload['mode'] as string) ?? 'major' }
get modeLabel(): string { return MODE_OPTIONS.find((m) => m.value === this.mode)?.label ?? this.mode }
get degrees(): { degree: number; quality: string }[] {
  return (this.payload['degrees'] as { degree: number; quality: string }[]) ?? []
}
get strummingRef(): string | null { return (this.payload['strummingPatternRef'] as string) ?? null }
```

Reused from `infrastructure/exercises/forms/degree-resolver.utils.ts` (**do not reimplement**):

- `toRoman(degree): string` — `I…VII`.
- `MODE_OPTIONS` — `{ label, value }[]` for the mode label.
- **`qualitySuffix(quality): string`** — **add and export** this helper: `return QUALITY_SUFFIX[quality] ?? ''` (`major → ''`, `minor → 'm'`, `diminished → 'dim'`, `dominant7 → '7'`, `major7 → 'maj7'`, `minor7 → 'm7'`). `QUALITY_SUFFIX` already exists in that file but is not exported.

`chipLabel(d)` in the template = `toRoman(d.degree) + qualitySuffix(d.quality)` → `I`, `IIm`, `V7`, `VIIdim`.

## Template

```
div.renderer

  div.renderer-grid
    div.renderer-row
      span.renderer-label  {{ 'exercise.chord_progression.mode' | translate }}
      span.renderer-value  {{ modeLabel }}

    div.renderer-row
      span.renderer-label  {{ 'exercise.chord_progression.degrees' | translate }}
      div.progression-chips
        @for (d of degrees; track $index)
          span.degree-chip  {{ toRoman(d.degree) + qualitySuffix(d.quality) }}

  @if (strummingLoading())
    p-skeleton height="60px" styleClass="w-full"
  @else if (strummingPattern())
    div.strumming-section
      span.renderer-label
        {{ 'exercise.chord_progression.strumming_pattern' | translate }}: {{ strummingPattern()!.name }}
      app-strumming-pattern-diagram [pattern]="strummingPattern()!"
```

## Interactions

- **`ngOnInit()`**:
  - Mode + degrees are read from `payload` and render immediately (no async).
  - If `strummingRef` is non-null: `strummingLoading.set(true)`; `strummingSvc.getById(strummingRef)` → `strummingPattern.set(result)`; on error, leave `strummingPattern` null (silently omit the section — no toast, matching `fretboard-notes-screen-renderer`); `strummingLoading.set(false)` in `finally`.
  - If `strummingRef` is null: skip the load; no strumming section.

No user interactions — the component is read-only and emits nothing.

## Layout

- `.renderer`: `display: flex; flex-direction: column; gap: 12px`.
- `.renderer-grid`: `display: flex; flex-direction: column; gap: 6px` (compact key/value rows, same as `fretboard-notes-screen-renderer`).
- `.renderer-row`: `display: flex; align-items: baseline; gap: 8px; font-size: 0.85rem`.
- `.renderer-label`: uppercase muted label, `min-width: 110px; flex-shrink: 0`.
- `.progression-chips`: `display: flex; flex-wrap: wrap; gap: 4px`.
- `.strumming-section`: `display: flex; flex-direction: column; gap: 6px`.

## Responsive

| Element                         | Mobile (< 768px)                                             | Desktop (≥ 768px) |
| ------------------------------- | ------------------------------------------------------------ | ----------------- |
| `.progression-chips`            | wraps to multiple rows                                       | wraps as needed   |
| `app-strumming-pattern-diagram` | scrolls horizontally inside its own `.diagram-wrap`          | fits container    |
| `.renderer-row`                 | label + value stay inline (label `min-width` may wrap value) | inline            |

## Loading state

While the strumming pattern loads: a single `p-skeleton height="60px" styleClass="w-full"` in place of the strumming section. Mode + progression are always shown immediately. No global spinner.

## Empty states

- **No `strummingPatternRef`**: the strumming section is omitted; only mode + progression show.
- **Strumming load failed**: silently omitted (no error UI in the detail context).
- **No degrees** (should not occur — min 1 enforced at creation): the chip row renders empty; no crash.

## CSS classes (component-scoped)

```css
.renderer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.renderer-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.renderer-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 0.85rem;
}

.renderer-label {
  color: var(--text-color-secondary);
  text-transform: uppercase;
  font-size: 0.72rem;
  letter-spacing: 0.04em;
  min-width: 110px;
  flex-shrink: 0;
}

.renderer-value {
  color: var(--text-color);
}

.progression-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.degree-chip {
  background: var(--primary-pale, #164e63);
  color: var(--primary-color, #22d3ee);
  border-radius: 4px;
  padding: 1px 8px;
  font-size: 0.82rem;
  font-weight: 600;
  font-family: var(--font-mono);
}

.strumming-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
```

## i18n keys

No new keys. All reused from the existing `exercise.chord_progression` block:

| Key                                            | Spanish           |
| ---------------------------------------------- | ----------------- |
| `exercise.chord_progression.mode`              | Modo              |
| `exercise.chord_progression.degrees`           | Grados            |
| `exercise.chord_progression.strumming_pattern` | Patrón de rasgueo |

The mode value (Mayor/Menor) comes from `MODE_OPTIONS` labels; the chip text (`I`, `IIm`, `V7`) is generated, not translated.

## Validation

None — no form fields.
