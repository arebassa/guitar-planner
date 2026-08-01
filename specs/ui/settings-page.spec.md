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

**Delta (post-implementation feedback):** originally specced with its own independent draft/dirty/saving/Guardar, kept entirely separate from the keybindings section. Shipped that way, then reverted — two "Guardar" buttons stacked on one page reads as a mistake, not a deliberate design ("no le veo sentido... la página tiene que tener un único botón"). The Instructions Gate section now shares the page's single `dirty`/`saving`/Guardar with Atajos de teclado — one combined save action for the whole page, even though the two settings remain otherwise unrelated (no shared validation, no shared meaning — just one button because a settings page having two independent, simultaneously-visible save buttons is confusing regardless of whether the underlying data happens to be related).

```ts
protected readonly instructionsGateDraft = signal<InstructionsGatePreference>('respect_exercise')
protected readonly instructionsGateOriginal = signal<InstructionsGatePreference>('respect_exercise')

// One shared dirty for the whole page — true if EITHER section's draft
// differs from its loaded value. No separate instructionsGateDirty.
protected readonly dirty = computed(() => {
  const d = this.draft()
  const o = this.original()
  const keybindingsDirty = (Object.keys(d) as KeybindingKey[]).some((k) => d[k] !== o[k])
  return keybindingsDirty || this.instructionsGateDraft() !== this.instructionsGateOriginal()
})

protected readonly instructionsGateOptions: { label: string; value: InstructionsGatePreference }[] = [
  { label: 'settings.instructions_gate.option_respect_exercise', value: 'respect_exercise' },
  { label: 'settings.instructions_gate.option_always', value: 'always' },
  { label: 'settings.instructions_gate.option_never', value: 'never' },
]
```

No `instructionsGateSaving` — the page has one `saving` signal, reused by both sections.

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
    // ── Existing: Atajos de teclado — its own Guardar button REMOVED ──
    div.card
      ... (unchanged: title, subtitle, kb-table)
      // no Guardar button here anymore — see the single shared one below

    // ── New: Instrucciones antes de empezar — no Guardar button either ──
    div.card
      div (header, margin-bottom:16px)
        h2 (settings.instructions_gate.title | translate)
        p (subtitle, settings.instructions_gate.subtitle | translate)

      div.field
        p-selectbutton
          [options]: instructionsGateOptions
          optionLabel: "label"
          optionValue: "value"
          [allowEmpty]: false
          [ngModel]: instructionsGateDraft()
          (ngModelChange): instructionsGateDraft.set($event)

    // ── One shared Guardar, below both cards, outside either of them ──
    div (display:flex; justify-content:flex-end)
      p-button
        [label]: 'action.save' | translate
        severity="primary"
        [loading]: saving()
        [disabled]: !dirty() || capturing() !== null
        (onClick): save()
```

The single Guardar button lives outside both `div.card`s, as its own row at the bottom of `.page-content` — visually reads as "save everything above", not attached to either section specifically. `[disabled]` keeps the existing `capturing() !== null` guard from the old keybindings-only save (still correct: don't allow saving mid-keybinding-capture, regardless of which section's field triggered `dirty()`).

`optionLabel="label"` on `p-selectbutton` normally expects the raw display string — since here `label` holds a translation _key_ instead, the template must apply `| translate` per-option. `p-selectbutton` doesn't support a translate pipe inside `optionLabel` directly, so this uses the same workaround already established for `priorityOptions` in `exercise-form-base-fields.component.ts`: a custom `ng-template` for the option content —

```
p-selectbutton
  [options]: instructionsGateOptions
  optionLabel: "label"
  optionValue: "value"
  [allowEmpty]: false
  [ngModel]: instructionsGateDraft()
  (ngModelChange): instructionsGateDraft.set($event)
  ng-template #item let-opt
    span {{ opt.label | translate }}
```

**`[allowEmpty]="false"` is mandatory, not cosmetic.** `p-selectbutton` defaults `allowEmpty` to `true`, meaning clicking the _currently-selected_ option deselects it, setting the bound model to `null` — confirmed live via a real browser: with `instructionsGatePreference` already `'always'`, clicking "Siempre" again (the already-active option) set `instructionsGateDraft()` to `null`, which then reached the backend as `PATCH /settings { instructionsGatePreference: null }` and failed with a 400 (the column is non-nullable). `instructionsGatePreference` must always hold one of the 3 valid values — `allowEmpty: false` makes clicking the active option a no-op instead of a deselect, matching that invariant. (`priorityOptions` in `exercise-form-base-fields.component.ts`, a `p-select` dropdown not `p-selectbutton`, doesn't have this failure mode — a dropdown has no "click the same option to deselect" gesture.)

## Interactions

- **`save()`** (existing method, now covers both sections):
  ```ts
  protected async save(): Promise<void> {
    this.saving.set(true)
    try {
      const settings = await this.svc.updateSettingsPage({
        keybindings: this.draft(),
        instructionsGatePreference: this.instructionsGateDraft(),
      })
      const resolvedKeybindings = settings.keybindings ?? DEFAULT_KEYBINDINGS
      this.draft.set({ ...resolvedKeybindings })
      this.original.set({ ...resolvedKeybindings })
      const resolvedGatePref = settings.instructionsGatePreference ?? 'respect_exercise'
      this.instructionsGateDraft.set(resolvedGatePref)
      this.instructionsGateOriginal.set(resolvedGatePref)
      this.msg.add({ severity: 'success', summary: this.t.instant('settings.saved'), life: 3000 })
    } catch {
      this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), life: 4000 })
    } finally {
      this.saving.set(false)
    }
  }
  ```
  One toast for the whole page (`settings.saved`, "Ajustes guardados") — not two separate section-specific messages. Same 3000ms/4000ms durations and `common.error` fallback as before.
- **No `saveInstructionsGate()`** — folded into `save()` above.
- **`UserSettingsService` gains `updateSettingsPage()`, replacing the two single-purpose methods this delta originally added**:
  ```ts
  updateSettingsPage(data: {
    keybindings: Partial<ExecutionKeybindings>
    instructionsGatePreference: InstructionsGatePreference
  }): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', data))
  }
  ```
  One `PATCH /settings` call with both fields in the body, same bundled shape as the Metronome settings page's own `updateMetronomeSettings()` (which already sends 3 fields together in one request) — not two separate single-field PATCHes. `updateKeybindings()` (pre-existing) and `updateInstructionsGatePreference()` (this delta's first draft) are both removed — neither has any other caller.
- Existing keybindings interactions (`startCapture`, `cancelCapture`, `onKeydown`, `removeKeyListener`) — unchanged.

## Layout

Two independent `div.card` blocks stacked vertically inside `.page-content` (`display: flex; flex-direction: column; gap: 24px` — the existing container, unchanged), **followed by one shared Guardar row** (`display: flex; justify-content: flex-end`) as a third, non-card element in that same flex column — not inside either card. Each card keeps its own header block (`h2` + subtitle `p`, `margin-bottom: 16px`) and its own control(s), but neither renders its own save button anymore.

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
| `settings.saved`                                     | Ajustes guardados                                                              |
| `settings.instructions_gate.title`                   | Instrucciones antes de empezar                                                 |
| `settings.instructions_gate.subtitle`                | Cuándo mostrar las instrucciones completas de un ejercicio antes de empezarlo. |
| `settings.instructions_gate.option_respect_exercise` | Solo si el ejercicio lo recomienda                                             |
| `settings.instructions_gate.option_always`           | Siempre                                                                        |
| `settings.instructions_gate.option_never`            | Nunca                                                                          |

`settings.saved` is new — the combined save uses it instead of the old section-specific `settings.keybindings.saved` (removed, no other caller) and this delta's original `settings.instructions_gate.saved` (removed, never shipped independently). Both said essentially the same thing ("Ajustes guardados" / "Preferencia guardada"); one page-level message replaces both.

Reused unchanged: `settings.title`, `settings.subtitle`, `common.loading`, `common.error`, `action.save`.

## Validation

N/A — no form validation; `p-selectbutton` always holds one of exactly 3 valid values (default `'respect_exercise'` if unset), and the single Guardar button's only gate is `dirty()` (now covering both sections) plus the pre-existing `capturing() !== null` guard, not field-level validity.
