# Chord Changes Screen Renderer

## Metadata

- **Type**: component (static screen renderer, plugin `screenComponent`)
- **Selector**: `app-chord-changes-screen-renderer`
- **File**: `frontend/src/app/infrastructure/exercises/chord-changes-screen-renderer.component.ts`
- **Registered as**: the `chord_changes` plugin's `screenComponent` in `ExerciseTypeRegistryService` (sibling of `ChordProgressionScreenRendererComponent`).
- **Used by**: `exercise-detail.component` (via `ngComponentOutlet` with `{ payload: exercise.payload }`). Not used in execution (that is the interactive `chord-changes-execution`). PDF target is out of scope.

## Purpose

Statically summarise a `chord_changes` exercise — its generation config and the concrete chords it practises (the ordered change sequence when fixed, the chord pool when random) — for the exercise detail page.

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // ngComponentOutlet contract

private readonly chordService = inject(ChordService)
private readonly fingeringService = inject(ChordFingeringService)

readonly loading = signal(true)
private readonly chordNames = signal<Map<string, string>>(new Map())          // chordId → name
private readonly fingeringData = signal<Map<string, ChordFingeringData>>(new Map()) // fingeringId → data
```

Derived directly from `payload` (constant `@Input`):

```ts
get generationMode(): 'fixed' | 'random' { return (this.payload['generationMode'] as 'fixed' | 'random') ?? 'random' }
get sequenceType(): 'sequential' | 'random' { return (this.payload['sequenceType'] as 'sequential' | 'random') ?? 'sequential' }
get pool(): { chordId: string; fingeringId: string | null }[] { return (this.payload['chords'] as { chordId: string; fingeringId: string | null }[]) ?? [] }
get sequence(): string[] { return (this.payload['sequence'] as string[]) ?? [] }   // chordIds, ordered, repeats; [] when random
get sequenceLength(): number | null { return ((this.payload['randomConstraints'] as { sequenceLength?: number })?.sequenceLength) ?? null }
```

`poolFingeringByChord` — a map `chordId → fingeringId | null` built once from `pool` (used to attach a diagram to a sequence entry, which is just a chordId).

**Display cards** (what the strip renders), a `computed`:

```ts
readonly cards = computed<{ chordId: string; name: string; fingeringData: ChordFingeringData | null }[]>(() => {
  const useSequence = this.generationMode === 'fixed' && this.sequence.length > 0
  const refs = useSequence
    ? this.sequence.map((chordId) => ({ chordId, fingeringId: poolFingeringByChord.get(chordId) ?? null }))
    : this.pool
  return refs.map((ref) => ({
    chordId: ref.chordId,
    name: this.chordNames().get(ref.chordId) ?? ref.chordId,
    fingeringData: ref.fingeringId ? (this.fingeringData().get(ref.fingeringId) ?? null) : null,
  }))
})
```

## Template

```
div.renderer

  div.renderer-grid
    div.renderer-row
      span.renderer-label  {{ 'exercise.strumming.generation_mode' | translate }}
      span.renderer-value  {{ ('exercise.generation.' + generationMode) | translate }}
    div.renderer-row
      span.renderer-label  {{ 'exercise.chord_changes.sequence_type' | translate }}
      span.renderer-value  {{ (sequenceType === 'sequential' ? 'exercise.chord_changes.sequential' : 'exercise.chord_changes.random_order') | translate }}
    @if (generationMode === 'random' && sequenceLength)
      div.renderer-row
        span.renderer-label  {{ 'exercise.chord_changes.sequence_length' | translate }}
        span.renderer-value  {{ sequenceLength }}

  span.strip-label
    {{ (generationMode === 'fixed' && sequence.length > 0
        ? 'exercise.chord_changes.sequence'
        : 'exercise.chord_changes.chords') | translate }}

  @if (loading())
    p-skeleton height="90px" styleClass="w-full"
  @else
    div.chord-strip
      @for (card of cards(); track $index)
        div.chord-card
          span.chord-card__name  {{ card.name }}
          @if (card.fingeringData)
            div.chord-card__diagram
              app-chord-diagram [fingeringData]="card.fingeringData"
```

## Interactions

- **`ngOnInit()`** (async, read-only):
  1. `loading.set(true)`.
  2. Load names: `chordService.search('')` → `chordNames.set(new Map(all.map((c) => [c.id, c.name])))`.
  3. Load fingerings only for pool chords with a non-null `fingeringId`: for each distinct such `chordId`, `fingeringService.getAll(chordId)` (via `Promise.all`); for every returned fingering push `fingeringId → fingeringData` into the map. (A sequence entry reuses its pool chord's fingering, so repeats need no extra loads.)
  4. `loading.set(false)` in `finally`. On any load error, leave the maps as-is (cards fall back to raw chordId / name-only) — no toast, matching the sibling renderers.

No user interactions; the component emits nothing.

## Layout

- `.renderer`: `display: flex; flex-direction: column; gap: 12px`.
- `.renderer-grid` / `.renderer-row` / `.renderer-label`: compact key/value rows (identical to `chord-progression-screen-renderer`).
- `.strip-label`: the section label above the strip (uppercase muted, same style as `.renderer-label`).
- `.chord-strip`: `display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px`.
- `.chord-card`: `display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 60px; padding: 6px 10px; border: 1px solid var(--surface-border); border-radius: 6px; background: var(--surface-ground)`.
- `.chord-card__diagram`: `width: 90px` (the `app-chord-diagram` SVG scales to the container, as in `chord-fingering-picker`).

## Responsive

| Element         | Mobile (< 768px)                                                       | Desktop (≥ 768px)        |
| --------------- | ---------------------------------------------------------------------- | ------------------------ |
| `.chord-strip`  | scrolls horizontally (overflow-x: auto); never overflows the page body | fits / scrolls as needed |
| `.renderer-row` | label + value inline                                                   | inline                   |
| `.chord-card`   | same fixed card                                                        | same                     |

## Loading state

`loading()` true from `ngOnInit` until names + fingerings resolve → the strip area shows a single `p-skeleton height="90px" styleClass="w-full"`. The meta grid + strip label render immediately (derived from `payload`, no async).

## Empty states

- **`generationMode === 'fixed'` but `sequence` empty** (should not happen): the `cards` computed falls back to the `chords` pool.
- **Empty pool** (should not happen — min 2 chords enforced at creation): empty strip, no crash.
- **chordId unresolved** (chord deleted): card shows the raw `chordId` as its name.
- **`fingeringId` set but fingering missing** (fingering deleted): card shows name only, no diagram.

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

.renderer-label,
.strip-label {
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

.chord-strip {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.chord-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 60px;
  padding: 6px 10px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-ground);
}

.chord-card__name {
  font-weight: 600;
  font-family: var(--font-mono);
  color: var(--primary-color);
  font-size: 0.9rem;
}

.chord-card__diagram {
  width: 90px;
}
```

## i18n keys

One new key (`sequence_type` — referenced by the chord-changes form spec but currently absent from `es.json`); the rest are reused.

| Key                                      | Spanish               | Status  |
| ---------------------------------------- | --------------------- | ------- |
| `exercise.chord_changes.sequence_type`   | Tipo de secuencia     | **add** |
| `exercise.strumming.generation_mode`     | Modo de generación    | reused  |
| `exercise.generation.fixed`              | Definida              | reused  |
| `exercise.generation.random`             | Aleatoria             | reused  |
| `exercise.chord_changes.sequential`      | Secuencial            | reused  |
| `exercise.chord_changes.random_order`    | Orden aleatorio       | reused  |
| `exercise.chord_changes.sequence_length` | Longitud de secuencia | reused  |
| `exercise.chord_changes.chords`          | Acordes               | reused  |
| `exercise.chord_changes.sequence`        | Secuencia de cambios  | reused  |

Chord names are data (not translated).

## Validation

None — no form fields.
