# RepertoireExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-repertoire-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/repertoire-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/repertoire`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'repertoire'`)

## Purpose

Placeholder page for the `repertoire` Exercise type. **This is not the full-featured form** a previous version of this spec described (título/artista/sección/estado/BPM fields, variations) — the real component is currently a bare "coming soon" screen with no form, no base fields, and no save action. Whether/when the full form gets built is a product decision outside the scope of the shell-unification work that touched this file (issue #418) — this spec only documents what exists today so an implementation agent doesn't invent fields that aren't there.

## State

```ts
router = inject(Router)
```

No signals, no form, no services beyond `Router`.

## Template

```
app-form-page-shell
  titleKey="exercise.type_repertoire"
  contentWidth="fluid"
  (back): navigateBack()

  ng-template formPageShellContent
    p-message severity="info" [text]="'exercise.form_coming_soon' | translate"
```

`titleKey` uses the generic type label (`exercise.type_repertoire`) — there's no dedicated `new_title`/`edit_title` pair, since there's no edit mode to distinguish (no exercise is ever loaded). `showSaveButton` is left at its default `false`: there is nothing to save yet.

## Interactions

- **navigateBack()**: `router.navigate(['/exercises'])`.

## Layout

Whatever `contentWidth="fluid"` gives by default from `app-form-page-shell` — a single `p-message` inside it, no custom CSS.

## Responsive

Nothing type-specific — the shell's own responsive behavior applies (see `specs/ui/_template-page-form.spec.md`).

## Loading state

None — there's no data to load (no `[loading]`/`[loadError]` bound on the shell).

## Empty states

The `p-message` itself _is_ the empty/placeholder state — it's shown unconditionally.

## CSS classes

None — no `styles` array on this component.

## i18n keys

| Key                         | Spanish                                    |
| --------------------------- | ------------------------------------------ |
| `exercise.type_repertoire`  | Repertorio                                 |
| `exercise.form_coming_soon` | Este formulario todavía no está disponible |
| `action.back`               | Volver                                     |

## Validation

None — there is no form and no save action.
