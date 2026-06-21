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

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] [icon: pi-arrow-left]
      aria-label: 'action.back' | translate
      (onClick): navigateBack()

    h1.page-title
      @if isEditMode()  → [dynamic title]
      @else             → i18n: '[resource].new_title'

    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary
    [items]: pendingValidations()
    visible: isTouched() && form.invalid
```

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

Describe: single column or grid, max-width, padding (desktop / mobile), gap between sections.

### Sticky header

Describe: height, rows, flex properties, background, border, shadow.

### Section cards

Describe: width, internal padding, field gap.

### Field layout per breakpoint

- **mobile (< 768px)**: single column, fields at 100% width.
- **desktop (≥ 768px)**: describe which fields go 2-column and which stay full-width.

## Responsive

| Element         | Mobile (< 768px)  | Desktop (≥ 768px)  |
| --------------- | ----------------- | ------------------ |
| Page padding    | 16px              | 24px               |
| [Other element] | [mobile behavior] | [desktop behavior] |

## Loading state

Describe what shows while the page loads in edit mode (skeleton, spinner, etc.) and what shows on load error.

## Empty states

List each list or panel that can be empty and what it shows:

- **[List name]**: `p-message severity="info"` with `i18n: '[key]'` + optional CTA button.

## CSS classes (component-scoped)

Define every CSS class referenced in the Template section:

```css
.sticky-header { ... }
.sticky-header__bar { ... }
.page-content { ... }
/* Add all classes used in this component */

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
