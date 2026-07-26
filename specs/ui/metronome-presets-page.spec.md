# MetronomePresetsPage

## Metadata

- **Type**: page (list)
- **Selector**: `app-metronome-presets-page`
- **File**: `frontend/src/app/infrastructure/metronome/metronome-presets-page.component.ts`
- **Route (list)**: `/metronome/presets`
- **Route (create)**: `/metronome/presets/new`
- **Route (view)**: `/metronome/presets/:id` (same form component as edit, `data: { viewOnly: true }` — mirrors `LibraryStrummingPatternFormPageComponent`'s existing convention, no separate read-only component)
- **Route (edit)**: `/metronome/presets/:id/edit`
- **Nav**: new top-level dropdown "Metrónomo" in `app-shell.component.ts`'s `buildMenu()`, alongside Inicio/Practicar/Planificar/Biblioteca/Ajustes — not nested under Biblioteca (see ADR-0064). Two entries: `nav.metronome_presets` → `/metronome/presets`, `nav.metronome_settings` → `/metronome/settings`. Active-group highlighting via `groupActive('/metronome')`, same mechanism already used for Practicar/Planificar/Biblioteca.
- **Field-level spec**: this page only covers the list/CRUD-list behavior. The create/edit form's own fields (rhythm grid editor, sound picker, ramp section) belong to a separate `specs/ui/metronome-preset-form.spec.md` (not yet written) — same delegation convention `library-strumming-patterns-page.spec.md` uses for `strumming-pattern-form.spec.md`.

## Purpose

Lists existing Metronome Presets and lets the user create, view, edit, and delete them — same list/CRUD shell every other reusable-entity page uses (`app-index-shell` + `app-row-card`/`app-grid-card`), adapted with filters and meta chips specific to a preset's rhythm shape (ADR-0064).

## Domain model (new)

`frontend/src/app/domain/metronome-preset.ts` (mirrors `backend/src/domain/model/metronome-preset.entity.ts`), only the fields this list page reads — full shape (per-pulse `beats[]`, ramp fields) is the form spec's concern:

```ts
export interface MetronomePreset {
  id: string
  name: string
  mode: 'basic' | 'advanced'
  timeSignature: string // '2/4' .. '12/8', catalog per ADR-0064
  rampEnabled: boolean
  // ...beats[], rampMode, rampOffsetBpm, startBpm, maxBpm, rampTrigger,
  // rampInterval, rampIncrementBpm — see metronome-preset-form.spec.md
  createdAt: string
  updatedAt: string
}
```

## State

- `router = inject(Router)`
- `metronomePresetService = inject(MetronomePresetService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`
- `viewMode = signal<'list' | 'grid'>('list')`
- `allPresets = signal<MetronomePreset[]>([])`
- `loading = signal(true)`
- `searchQuery = signal('')`
- `selectedTimeSignatures = signal<Set<string>>(new Set())`
- `selectedModes = signal<Set<'basic' | 'advanced'>>(new Set())`
- `rampOnly = signal(false)` — the "con rampa" boolean filter
- `timeSignatures = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8']` (ADR-0064 catalog)
- `modes: { value: 'basic' | 'advanced'; labelKey: string }[] = [{ value: 'basic', labelKey: 'metronome_preset.mode.basic' }, { value: 'advanced', labelKey: 'metronome_preset.mode.advanced' }]`
- `filteredPresets = computed<MetronomePreset[]>(...)` — same filter-chain shape as `filteredPatterns` in `library-strumming-patterns-page.component.ts`: search by name, then AND-combine `timeSignature ∈ selectedTimeSignatures` (if non-empty), `mode ∈ selectedModes` (if non-empty), `rampEnabled === true` (if `rampOnly()`).
- `hasActiveFilters = computed(() => selectedTimeSignatures().size > 0 || selectedModes().size > 0 || rampOnly())`

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="metronome_preset.title"
  subtitleKey="metronome_preset.subtitle"
  searchPlaceholderKey="metronome_preset.search_placeholder"
  emptyKey="metronome_preset.empty"
  emptyFilteredKey="metronome_preset.empty_filtered"
  clearFiltersKey="metronome_preset.filter.clear"
  newLabelKey="metronome_preset.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredPresets().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  skeletonHeight="48px"
  (viewModeChange)="viewMode.set($event)"
  (searchQueryChange)="searchQuery.set($event)"
  (clearFilters)="clearFilters()"
  (create)="router.navigate(['/metronome/presets/new'])"

  div[filters]
    app-filter-section
      storageNamespace="metronome.presets"
      sectionKey="time-signature"
      labelKey="metronome_preset.filter.time_signature"
      [summary]="selectedTimeSignatures().size || null"

      div.filter-chips
        @for (ts of timeSignatures; track ts)
          button.filter-chip [class.filter-chip--active]="selectedTimeSignatures().has(ts)" (click)="onTimeSignatureToggle(ts)"
            {{ ts }}

    app-filter-section
      storageNamespace="metronome.presets"
      sectionKey="mode"
      labelKey="metronome_preset.filter.mode"
      [summary]="selectedModes().size || null"

      div.filter-chips
        @for (m of modes; track m.value)
          button.filter-chip [class.filter-chip--active]="selectedModes().has(m.value)" (click)="onModeToggle(m.value)"
            {{ m.labelKey | translate }}

    div.filter-divider

    div.filter-check-row (click)="onRampToggleRowClick($event)"
      p-toggleswitch [ngModel]="rampOnly()" (ngModelChange)="rampOnly.set($event)"
      span: 'metronome_preset.filter.ramp_only' | translate

  ng-container[index-content]
    @if (viewMode() === 'list')
      div.card-list
        @for (preset of filteredPresets(); track preset.id)
          app-row-card
            [title]="preset.name"
            [metaChips]="presetMetaChips(preset)"
            [actions]="presetActions(preset)"
            (rowClick)="router.navigate(['/metronome/presets', preset.id])"
    @else
      div.preset-grid
        @for (preset of filteredPresets(); track preset.id)
          app-grid-card
            [title]="preset.name"
            [metaChips]="presetMetaChips(preset)"
            [actions]="presetActions(preset)"
            (cardClick)="router.navigate(['/metronome/presets', preset.id])"
```

**`div.filter-check-row` guarded click handler** — same pattern as the CAGED-completion filter (ADR-0062) and the issue #444 fixes: not a `<label>` wrapper, a `<div>` with `(click)="onRampToggleRowClick($event)"` that skips clicks whose target is inside `p-toggleswitch` (via `isToggleSwitchTarget` from `toggle-switch.util.ts`).

## Interactions

- **`onTimeSignatureToggle(ts)` / `onModeToggle(mode)`**: toggle membership in the respective `Set` signal, same shape as `onTimeSignatureToggle`/`onSubdivisionToggle` in `library-strumming-patterns-page.component.ts`.
- **`onRampToggleRowClick(event)`**: `if (isToggleSwitchTarget(event)) return; this.rampOnly.update((v) => !v)`.
- **`clearFilters()`**: resets all three filter signals plus `searchQuery`.
- **`presetMetaChips(preset)`**: `[{ label: preset.timeSignature, severity: 'secondary' }, { label: t.instant('metronome_preset.mode.' + preset.mode) }, ...(preset.rampEnabled ? [{ label: t.instant('metronome_preset.filter.ramp_only') }] : [])]` — same chips for both list and grid mode (no separate `*GridMetaChips` needed, matching `library-chords-page`'s "both card modes share one `metaChips` function" convention, since 2–3 short chips fit comfortably in both).
- **`presetActions(preset)`**: 4 actions, identical shape/order to `patternActions` in `library-strumming-patterns-page.component.ts` — `pi-eye` (view, navigates to `/metronome/presets/:id`), `pi-pencil` (edit), `pi-copy` (duplicate), `pi-trash` severity danger (delete).
- **`onDuplicate(preset)`**: `metronomePresetService.create({ ...preset, name: \`${t.instant('metronome_preset.duplicate_prefix')} ${preset.name}\` })`(strips`id`/`createdAt`/`updatedAt`), reload list, navigate to the copy's edit route. On error: `messageService.add({ severity: 'error', ... 'metronome_preset.duplicate_error' })`.
- **`confirmDelete(preset)`**: `p-confirmdialog` with `metronome_preset.delete_confirm` message (interpolating `{ name: preset.name }`). On accept: `metronomePresetService.delete(preset.id)`, reload list. On a 409/in-use error from the backend (preset referenced by an Exercise or Variation — deletion is blocked, not silently allowed, per ADR-0064's delete-in-use decision): `messageService.add({ severity: 'error', detail: t.instant('metronome_preset.delete_in_use') })`, same convention as `library_strumming_pattern.delete_in_use`.
- **Load**: `ngOnInit` calls a private `load()` — `loading.set(true)`, `allPresets.set(await metronomePresetService.getAll())`, `loading.set(false)`, toast `metronome_preset.load_error` on failure. Identical shape to `library-strumming-patterns-page.component.ts`'s own `load()`.

## Layout

Identical outer shell to every other `/library/*`-style index page: `.page-layout` (flex row, filter panel + main area), `.filter-panel` (240px, sticky), `.main-area` (flex column, 24px padding). No page-specific layout beyond what `app-index-shell` already provides — see `index-shell.spec.md`.

## Responsive

Same as every other `app-index-shell` consumer: `.page-layout` stacks to `flex-direction: column` under 768px, filter panel becomes static full-width, `.main-area` padding drops to 16px. No page-specific responsive behavior beyond the shared shell (see `index-shell.spec.md`'s own Responsive section).

## Loading state

`app-index-shell`'s built-in skeleton (`[loading]="loading()"`, `skeletonHeight="48px"`) — this page implements no loading UI of its own.

## Empty states

- **No presets at all**: `app-index-shell`'s built-in empty state, `emptyKey="metronome_preset.empty"`.
- **No presets matching filters/search**: built-in filtered-empty state, `emptyFilteredKey="metronome_preset.empty_filtered"`.

Note: per ADR-0064 there is always at least the seeded default preset in a fresh install, so the true "zero presets" empty state is reachable only if the user later deletes it too (allowed — the seed only sets the _default pointer_ in Settings, not an undeletable row).

## CSS classes

Same `.filter-panel`/`.filter-chips`/`.filter-chip`/`.filter-chip--active`/`.filter-divider`/`.main-area`/`.card-list`/`.filter-check-row` classes as `library-strumming-patterns-page.component.ts` and `library-chords-page.component.ts` (verbatim — no new visual pattern introduced), plus:

```css
.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.filter-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  user-select: none;
}
```

## i18n keys

| Key                                      | Spanish                                          |
| ---------------------------------------- | ------------------------------------------------ |
| `nav.metronome_presets`                  | Presets                                          |
| `nav.metronome_settings`                 | Ajustes                                          |
| `metronome_preset.title`                 | Presets de metrónomo                             |
| `metronome_preset.subtitle`              | Gestiona tus configuraciones de metrónomo        |
| `metronome_preset.new`                   | Nuevo preset                                     |
| `metronome_preset.search_placeholder`    | Buscar preset...                                 |
| `metronome_preset.empty`                 | No hay presets de metrónomo. Crea el primero.    |
| `metronome_preset.empty_filtered`        | No hay presets que coincidan con los filtros.    |
| `metronome_preset.filter.clear`          | Limpiar filtros                                  |
| `metronome_preset.filter.time_signature` | Compás                                           |
| `metronome_preset.filter.mode`           | Modo                                             |
| `metronome_preset.filter.ramp_only`      | Con rampa de tempo                               |
| `metronome_preset.mode.basic`            | Básico                                           |
| `metronome_preset.mode.advanced`         | Avanzado                                         |
| `metronome_preset.duplicate_prefix`      | Copia de                                         |
| `metronome_preset.duplicate_error`       | Error al duplicar el preset                      |
| `metronome_preset.delete_confirm`        | ¿Eliminar el preset «{{name}}»?                  |
| `metronome_preset.delete_in_use`         | Este preset está usado por ejercicios existentes |
| `metronome_preset.delete_error`          | Error al eliminar el preset                      |
| `metronome_preset.load_error`            | Error al cargar los presets de metrónomo         |

## Validation

N/A on this list page — no form here. Create/edit field validation belongs to `metronome-preset-form.spec.md`.
