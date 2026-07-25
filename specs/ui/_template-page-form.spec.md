# [PageName]

## Metadata

- **Type**: page
- **Selector**: app-[component-name]
- **File**: frontend/src/app/infrastructure/[module]/[component-name].component.ts
- **Route (create)**: /[resource]/new (omit if not applicable)
- **Route (edit)**: /[resource]/:id/edit (omit if not applicable)

## Purpose

One sentence describing exactly what this page does.

## State

- `resource = signal<Type | null>(null)` — null on create, populated on edit
- `isEditMode = computed(() => this.resource() !== null)`
- `form: FormGroup` — reactive form
- `isTouched = signal(false)` — set to true on first user interaction
- `pendingValidations = computed<ValidationItem[]>(...)` — validation summary items
- `[otherSignal] = signal<Type>(initialValue)` — describe purpose
- `[service] = inject([ServiceName])` — list all injected services

## Template

### Page shell

Use the shared `app-form-page-shell` (`frontend/src/app/infrastructure/shared/form-page-shell.component.ts`) instead of a hand-rolled sticky header. The shell owns the back button, title, loading skeleton, load-error message, Guardar button (with tooltip + skeleton-while-loading) and validation bar — none of that is implemented in this component.

```
app-form-page-shell
  [titleText]: isEditMode() ? ([dynamic title expression]) : null
  titleKey="[resource].new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="[resource].load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: [canSave() computed, or an inline boolean expression]
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    // Sections, see below
```

Notes on the shell's inputs:

- `contentWidth` — default to `"fluid"` for any page whose content includes `ExerciseFormBaseFieldsComponent` or another component embedding a rich-text/Quill editor: its toolbar wraps into two rows below ~720-800px, so `"narrow"` (640px) never fits and a fixed intermediate width (e.g. 720px) is unreliable too (see ADR-0055). For pages with no such editor, `"narrow"` or `"default"` may be appropriate — check `form-page-shell.component.ts` for the exact breakpoints before picking one.
- `showSaveButton` defaults to `false` on the shell (for the handful of pre-existing consumers whose own projected content renders its own Guardar/Cancelar row instead — see e.g. `specs/ui/degrees-drill-form.spec.md`). Set it to `true` here whenever this page wants the shell's own Guardar button rather than a hand-rolled one.
- `[canSave]`/`[saveTooltip]`/`[validationItems]` only need to be bound when `showSaveButton` is `true`.
- If there is no data to load (a page with no `:id` route ever, nothing to fetch), omit `[loading]`/`[loadError]`/`loadErrorKey` entirely rather than binding them to constants.

### Section [N] — [Section name] [base | type-specific]

```
p-card
  header: i18n: '[resource].section.[name]'

  [element].[css-class] [condition: @if expression]
    prop: value | i18n: 'key' | [binding]: signal() | (event): method()

    [child-element]
      ...
```

> Repeat for each section. Mark each section as `[base]` (shared by all exercise types)
> or `[type-specific]` (only for this type). Base sections always appear before type-specific ones.

## Interactions

- **navigateBack()**: `router.navigate(['/[resource]'])`
- **onSave()**: calls `[service].create(payload)` or `[service].update(id, payload)`. On success: navigate to `/[resource]`. On error: `p-toast severity="error"`.
- **[otherMethod()]**: describe exactly what it does, what service it calls, what signal it updates.

## Layout

### Page structure

The shell's content area provides the outer padding and max-width (governed by `contentWidth`) — describe here only what this page adds inside it: gap between sections, and any section-specific width constraints.

### Section cards

Describe: width, internal padding, field gap.

### Field layout per breakpoint

- **mobile (< 768px)**: single column, fields at 100% width.
- **desktop (≥ 768px)**: describe which fields go 2-column and which stay full-width.

## Responsive

Page padding is the shell's responsibility (varies by `contentWidth` — see `form-page-shell.component.ts`); only list this page's own responsive elements below.

| Element         | Mobile (< 768px)  | Desktop (≥ 768px)  |
| --------------- | ----------------- | ------------------ |
| [Other element] | [mobile behavior] | [desktop behavior] |

## Loading state

If `[loading]`/`[loadError]` are bound on the shell: state that `app-form-page-shell` shows its own built-in skeleton (and error message) — this component does not implement its own. Only describe additional in-component loading states here (e.g. a nested list/select still fetching while the page itself has already loaded).

## Empty states

List each list or panel that can be empty and what it shows:

- **[List name]**: `p-message severity="info"` with `i18n: '[key]'` + optional CTA button.

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content`-style CSS belongs here — that layout lives entirely in `app-form-page-shell`. Define every other CSS class referenced in the Template section:

```css
/* Add all classes used in this component's own sections */

@media (max-width: 767px) {
  /* Mobile overrides */
}
```

## i18n keys

All keys used in this component and their Spanish translations:

| Key                 | Spanish        |
| ------------------- | -------------- |
| `[namespace].[key]` | [Spanish text] |

## Validation

Items for `<app-validation-summary>`. Visible when `isTouched() && form.invalid`:

- `{ key: 'validation.[entity].[rule]', fieldId: '[field-id]' }` — condition that activates it
