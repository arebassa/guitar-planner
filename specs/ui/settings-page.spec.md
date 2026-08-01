# SettingsPageComponent

## Metadata

- **Type**: page (existing page, gains a new section — not a create/edit form)
- **Selector**: `app-settings-page`
- **File**: `frontend/src/app/infrastructure/settings/settings-page.component.ts`
- **Route**: `/settings` (existing, no change)

## Purpose

General execution-behavior preferences that don't warrant their own dedicated page (unlike Metronome, which has `/metronome/settings`) — today just Atajos de teclado (keybindings), gaining a second independent section for the Instructions Gate preference (ADR-0068).

## State

### Existing (Atajos de teclado) — unchanged, documented for completeness

- `loading = signal(true)`
- `saving = signal(false)`
- `capturing = signal<KeybindingKey | null>(null)`
- `draft = signal<ExecutionKeybindings>({ ...DEFAULT_KEYBINDINGS })`
- `original = signal<ExecutionKeybindings>({ ...DEFAULT_KEYBINDINGS })`
- `dirty = computed(() => ...)` — `true` when any `draft` key differs from `original`
- `rows = KEYBINDING_ROWS` (readonly, module-level constant)
- Injected: `UserSettingsService`, `MessageService`, `TranslateService`, `ChangeDetectorRef`

### New — Instrucciones antes de empezar (ADR-0068)

Same draft/original/dirty/saving shape as Atajos de teclado, kept entirely independent (its own signals, its own Guardar button, its own service call) — not merged into the keybindings draft, since the two settings are unrelated and a student changing one shouldn't be blocked on, or accidentally also save, the other.

```ts
protected readonly instructionsGateSaving = signal(false)
protected readonly instructionsGateDraft = signal<InstructionsGatePreference>('respect_exercise')
protected readonly instructionsGateOriginal = signal<InstructionsGatePreference>('respect_exercise')

protected readonly instructionsGateDirty = computed(
  () => this.instructionsGateDraft() !== this.instructionsGateOriginal(),
)

protected readonly instructionsGateOptions: { label: string; value: InstructionsGatePreference }[] = [
  { label: 'settings.instructions_gate.option_respect_exercise', value: 'respect_exercise' },
  { label: 'settings.instructions_gate.option_always', value: 'always' },
  { label: 'settings.instructions_gate.option_never', value: 'never' },
]
```

`instructionsGateOptions`' `label` values are translation keys, resolved in the template via `| translate` on `p-selectbutton`'s `optionLabel` binding — same convention `exercise-form-base-fields.component.ts`'s `priorityOptions` already uses (label stored as a key, translated at render time, not `t.instant()`'d into the array itself).

`ngOnInit()` fetches both sections' data from the same single `svc.get()` call already made today — no second HTTP request:

```ts
async ngOnInit(): Promise<void> {
  try {
    const settings = await this.svc.get()
    const resolved = settings.keybindings ?? DEFAULT_KEYBINDINGS
    this.draft.set({ ...resolved })
    this.original.set({ ...resolved })

    const gatePref = settings.instructionsGatePreference ?? 'respect_exercise'
    this.instructionsGateDraft.set(gatePref)
    this.instructionsGateOriginal.set(gatePref)
  } finally {
    this.loading.set(false)
  }
}
```

## Template

```
p-toast position="top-right"

div.page-content
  div.section-header
    h1.page-title: 'settings.title' | translate
    p (subtitle): 'settings.subtitle' | translate

  @if (loading())
    p (loading text): 'common.loading' | translate
  @else
    // ── Existing: Atajos de teclado — unchanged ──────────────────
    div.card
      ... (unchanged: title, subtitle, kb-table, Guardar button)

    // ── New: Instrucciones antes de empezar ──────────────────────
    div.card
      div (header, margin-bottom:16px)
        h2 (settings.instructions_gate.title | translate)
        p (subtitle, settings.instructions_gate.subtitle | translate)

      div.field
        p-selectbutton
          [options]: instructionsGateOptions
          optionLabel: "label"
          optionValue: "value"
          [ngModel]: instructionsGateDraft()
          (ngModelChange): instructionsGateDraft.set($event)

      div (margin-top:20px; display:flex; justify-content:flex-end)
        p-button
          [label]: 'action.save' | translate
          severity="primary"
          [loading]: instructionsGateSaving()
          [disabled]: !instructionsGateDirty()
          (onClick): saveInstructionsGate()
```

`optionLabel="label"` on `p-selectbutton` normally expects the raw display string — since here `label` holds a translation _key_ instead, the template must apply `| translate` per-option. `p-selectbutton` doesn't support a translate pipe inside `optionLabel` directly, so this uses the same workaround already established for `priorityOptions` in `exercise-form-base-fields.component.ts`: a custom `ng-template` for the option content —

```
p-selectbutton
  [options]: instructionsGateOptions
  optionLabel: "label"
  optionValue: "value"
  [ngModel]: instructionsGateDraft()
  (ngModelChange): instructionsGateDraft.set($event)
  ng-template #item let-opt
    span {{ opt.label | translate }}
```

## Interactions

- **`saveInstructionsGate()`** (new):
  ```ts
  protected async saveInstructionsGate(): Promise<void> {
    this.instructionsGateSaving.set(true)
    try {
      const settings = await this.svc.updateInstructionsGatePreference(this.instructionsGateDraft())
      const resolved = settings.instructionsGatePreference ?? 'respect_exercise'
      this.instructionsGateDraft.set(resolved)
      this.instructionsGateOriginal.set(resolved)
      this.msg.add({
        severity: 'success',
        summary: this.t.instant('settings.instructions_gate.saved'),
        life: 3000,
      })
    } catch {
      this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), life: 4000 })
    } finally {
      this.instructionsGateSaving.set(false)
    }
  }
  ```
  Exact same success/error/finally shape as the existing `save()` for keybindings — same toast durations (3000ms success, 4000ms error), same `common.error` fallback key.
- **`UserSettingsService` gains**:
  ```ts
  updateInstructionsGatePreference(
    instructionsGatePreference: InstructionsGatePreference,
  ): Promise<UserSettings> {
    return firstValueFrom(
      this.http.patch<UserSettings>('/settings', { instructionsGatePreference }),
    )
  }
  ```
  Single-field `PATCH /settings`, same shape as `updateMetronomeMuted`/`updateMetronomeVolume` — the backend's existing generic partial-update endpoint (`UpdateSettingsData`) already applies whichever fields are present in the body independently, no new backend route needed beyond adding the field to that type (see `specs/ui/instructions-gate.spec.md`'s Prerequisites).
- Existing keybindings interactions (`startCapture`, `cancelCapture`, `save`, `onKeydown`, `removeKeyListener`) — unchanged.

## Layout

Two independent `div.card` blocks stacked vertically inside `.page-content` (`display: flex; flex-direction: column; gap: 24px` — the existing container, unchanged). The new card follows the exact same internal structure as the keybindings card: a header block (`h2` + subtitle `p`, `margin-bottom: 16px`), the section's own control(s), then a right-aligned Guardar button (`margin-top: 20px; display: flex; justify-content: flex-end`) — copy-pasted structure, not a new shared "settings section" component (the existing keybindings card isn't factored into one either; introducing that abstraction now, for a second usage, is out of scope for this change).

### `p-selectbutton` row

`div.field` — no special width constraint; the three short option labels fit comfortably inline on both mobile and desktop (unlike the Quick Practice duration dialog's 6-option row, which needed `flex-wrap`). No `flex-wrap` override needed here.

## Responsive

| Element          | Mobile (< 768px)                                                                                                                                                                                                                 | Desktop (≥ 768px) |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Cards            | Full-width, stacked (unchanged from today's single-card layout)                                                                                                                                                                  | Same              |
| `p-selectbutton` | Same 3 inline options — labels are short enough to never need wrapping at any width tested (`320px` and up)                                                                                                                      | Same              |
| Guardar button   | Same right-aligned position (unchanged existing convention — this page doesn't follow the app-wide "full-width stacked mobile footer" convention used by dialogs; it was never applied to the keybindings Guardar button either) | Same              |

## Loading state

Shared with the existing page-level `loading()` signal — both cards are gated behind the same `@else` block as today; there is no separate loading state for just the new section (both fetch from the same single `svc.get()` call in `ngOnInit`, per `## State` above). No new skeleton — matches the existing plain-text `'common.loading' | translate` treatment (this page predates the `p-skeleton` convention used elsewhere; not retrofitted here, out of scope).

## Empty states

N/A — `p-selectbutton` always has exactly 3 options, none of which can be empty/unavailable; there is no list that can render with zero items on this page.

## CSS classes

No new CSS classes — the new card reuses `.card`, `.field` (existing global/page classes already used by the keybindings section's own layout, per `DESIGN.md`'s card/field conventions) and inline styles matching the exact inline-style approach the existing keybindings section header/subtitle/save-row already use (this file doesn't use scoped classes for those, e.g. `style="font-size:var(--text-lg);font-weight:600;margin-bottom:4px"` directly on the `h2` — the new section's header follows the identical inline-style pattern, not a refactor to scoped CSS).

## i18n keys

| Key                                                  | Spanish                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| `settings.instructions_gate.title`                   | Instrucciones antes de empezar                                                 |
| `settings.instructions_gate.subtitle`                | Cuándo mostrar las instrucciones completas de un ejercicio antes de empezarlo. |
| `settings.instructions_gate.option_respect_exercise` | Solo si el ejercicio lo recomienda                                             |
| `settings.instructions_gate.option_always`           | Siempre                                                                        |
| `settings.instructions_gate.option_never`            | Nunca                                                                          |
| `settings.instructions_gate.saved`                   | Preferencia guardada                                                           |

Reused unchanged: `settings.title`, `settings.subtitle`, `common.loading`, `common.error`, `action.save`.

## Validation

N/A — no form validation; `p-selectbutton` always holds one of exactly 3 valid values (default `'respect_exercise'` if unset), and the Guardar button's only gate is `instructionsGateDirty()`, not field-level validity.
