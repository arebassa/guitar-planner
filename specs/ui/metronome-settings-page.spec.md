# MetronomeSettingsPage

## Metadata

- **Type**: page
- **Selector**: `app-metronome-settings-page`
- **File**: `frontend/src/app/infrastructure/metronome/metronome-settings-page.component.ts`
- **Route**: `/metronome/settings`
- **Nav**: second entry of the "Metrónomo" dropdown (see `metronome-presets-page.spec.md`'s Metadata for the full `buildMenu()` addition).

## Purpose

Lets the user pick which Metronome Preset is used by default (when an Exercise/Variation has no `resolvedMetronomePresetId` of its own — ADR-0064) and set the metronome's default volume/mute state — the same `UserSettings` fields the execution widget's own volume popover reads and writes (`specs/ui/metronome-execution-widget.spec.md`).

## Domain (additions to `UserSettings`)

`frontend/src/app/domain/user-settings.ts`:

```ts
export interface UserSettings {
  // ...existing fields (keybindings, guitarProDisplay, defaultBpmProgressionStep, ...)
  defaultMetronomePresetId: string | null
  metronomeVolume: number // 0–100
  metronomeMuted: boolean
}
```

`defaultMetronomePresetId` is seeded to point at the system default preset ("Click básico") on first install (ADR-0064) — never `null` in practice after that, but the field itself stays nullable in the type since a user could theoretically delete every preset (see `metronome-presets-page.spec.md`'s Empty states note).

## State

Mirrors `SettingsPageComponent`'s existing `draft`/`original`/`dirty`/explicit-save pattern exactly (same file, same conventions — see `frontend/src/app/infrastructure/settings/settings-page.component.ts`):

- `userSettingsService = inject(UserSettingsService)`
- `metronomePresetService = inject(MetronomePresetService)`
- `messageService = inject(MessageService)`, `t = inject(TranslateService)`
- `loading = signal(true)`
- `saving = signal(false)`
- `presets = signal<MetronomePreset[]>([])` — loaded once alongside settings, for the picker's options
- `draft = signal<{ defaultMetronomePresetId: string | null; metronomeVolume: number; metronomeMuted: boolean }>(...)`
- `original = signal<{ ...same shape... }>(...)`
- `dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.original()))`
- `presetOptions = computed(() => this.presets().map((p) => ({ label: p.name, value: p.id })))`

## Template

```
p-toast position="top-right"

div.page-content
  div.section-header
    h1.page-title: 'metronome_settings.title' | translate
    p.page-subtitle: 'metronome_settings.subtitle' | translate

  @if (loading()) {
    p: 'common.loading' | translate
  } @else {
    div.card
      div.section-intro
        h2: 'metronome_settings.default_preset.title' | translate
        p: 'metronome_settings.default_preset.subtitle' | translate

      div.field
        label for="field-default-preset": 'metronome_settings.default_preset.label' | translate
        p-select
          id="field-default-preset"
          [options]="presetOptions()"
          [ngModel]="draft().defaultMetronomePresetId"
          (ngModelChange)="onDraftChange({ defaultMetronomePresetId: $event })"
          [placeholder]="'metronome_settings.default_preset.placeholder' | translate"

      div.field-divider

      div.section-intro
        h2: 'metronome_settings.volume.title' | translate

      div.field-check-row (click)="onMutedToggleRowClick($event)"
        p-toggleswitch [ngModel]="draft().metronomeMuted" (ngModelChange)="onMutedChange($event)"
        span: 'metronome_settings.volume.muted' | translate

      div.field
        label: 'metronome_settings.volume.label' | translate: { value: draft().metronomeVolume }
        p-slider
          [ngModel]="draft().metronomeVolume"
          (ngModelChange)="onDraftChange({ metronomeVolume: $event })"
          [min]="0"
          [max]="100"
          [disabled]="draft().metronomeMuted"

      div.form-actions
        p-button
          [label]: 'action.save' | translate
          [loading]: saving()
          [disabled]: !dirty()
          (onClick): save()
  }
```

**`div.field-check-row` guarded click handler**: same ADR-0062 pattern used throughout — `<div>`, not `<label>`, guarded via `isToggleSwitchTarget`.

## Interactions

- **`onDraftChange(patch)`**: `this.draft.update((d) => ({ ...d, ...patch }))` — no API call yet, just local draft state (matches `SettingsPageComponent`'s keybindings `draft.update(...)` on every keystroke, only persisted on explicit Guardar).
- **`onMutedChange(value)`**: same as `onDraftChange({ metronomeMuted: value })`.
- **`onMutedToggleRowClick(event)`**: `if (isToggleSwitchTarget(event)) return; this.onMutedChange(!this.draft().metronomeMuted)`.
- **`save()`**: `saving.set(true)`, calls `userSettingsService.updateMetronomeSettings(this.draft())` (new service method, mirrors `updateKeybindings`), on success sets both `draft`/`original` to the resolved response and shows a success toast (`metronome_settings.saved`), on error shows an error toast (`common.error`), `finally saving.set(false)`. Identical shape to `SettingsPageComponent.save()`.
- **Load** (`ngOnInit`): `Promise.all([userSettingsService.get(), metronomePresetService.getAll()])` — sets `presets`, and seeds `draft`/`original` from the settings response's three fields (falling back to `{ defaultMetronomePresetId: null, metronomeVolume: 70, metronomeMuted: false }` if the settings row predates this feature, same "resolved ?? DEFAULT" convention `SettingsPageComponent` already uses for `keybindings`).

## Layout

Identical `.page-content`/`.card` outer structure to the existing `/settings` page (same file's own inline styles, not `app-form-page-shell` — this page follows the plain `/settings` page's existing hand-rolled convention rather than the newer shell, since `/settings` itself hasn't been migrated and this is its sibling). `.card` padding 24px, sections separated by a `.field-divider` (thin `border-top`), consistent with the rest of the app's settings-style pages.

## Responsive

| Element           | Mobile (< 768px)       | Desktop (≥ 768px)                         |
| ----------------- | ---------------------- | ----------------------------------------- |
| `.page-content`   | `padding: 16px`        | `padding: 24px`                           |
| Preset `p-select` | Full width             | Full width (single field, no grid needed) |
| Volume `p-slider` | Full width             | Full width                                |
| `.form-actions`   | Save button full width | Save button right-aligned                 |

## Loading state

`@if (loading())` shows a plain `'common.loading' | translate` text line — identical to `SettingsPageComponent`'s own loading state (no skeleton component used there either; this page matches its sibling rather than introducing `p-skeleton` inconsistently).

## Empty states

- **No presets exist yet** (`presetOptions().length === 0`): the `p-select` shows only its placeholder, effectively disabled-by-emptiness — no special empty-state message needed since this is expected to be unreachable in practice (ADR-0064's seeded default preset), and if reached, saving with `defaultMetronomePresetId: null` is valid (the execution widget's own resolution would then have nothing to fall back to, an already-documented edge case).

## CSS classes (component-scoped)

```css
.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
}

.page-title {
  font-size: var(--text-xl);
  font-weight: 700;
}

.page-subtitle {
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
  margin-top: 4px;
}

.card {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-intro h2 {
  font-size: var(--text-lg);
  font-weight: 600;
  margin-bottom: 4px;
}

.section-intro p {
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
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

.field-divider {
  border-top: 1px solid var(--surface-border);
  margin: 4px 0;
}

.field-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }

  .form-actions {
    justify-content: stretch;
  }

  .form-actions p-button {
    width: 100%;
  }
}
```

## i18n keys

| Key                                             | Spanish                                                       |
| ----------------------------------------------- | ------------------------------------------------------------- |
| `metronome_settings.title`                      | Ajustes del metrónomo                                         |
| `metronome_settings.subtitle`                   | Configura el preset y volumen por defecto                     |
| `metronome_settings.default_preset.title`       | Preset por defecto                                            |
| `metronome_settings.default_preset.subtitle`    | Se usa cuando un ejercicio no tiene un preset propio asignado |
| `metronome_settings.default_preset.label`       | Preset                                                        |
| `metronome_settings.default_preset.placeholder` | Selecciona un preset...                                       |
| `metronome_settings.volume.title`               | Volumen                                                       |
| `metronome_settings.volume.muted`               | Silenciar por defecto                                         |
| `metronome_settings.volume.label`               | Volumen: {{value}}%                                           |
| `metronome_settings.saved`                      | Ajustes del metrónomo guardados                               |

## Validation

N/A — no required fields (`defaultMetronomePresetId` may legitimately be `null`, `metronomeVolume`/`metronomeMuted` always have a valid default), no `<app-validation-summary>` on this page, same as `SettingsPageComponent`'s keybindings section (Guardar is only gated on `dirty()`, not on any invalid-state check).
