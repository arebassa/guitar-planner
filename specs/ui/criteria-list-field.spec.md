# CriteriaListFieldComponent

## Metadata

- **Type**: component (shared field)
- **Selector**: `app-criteria-list-field`
- **File**: `frontend/src/app/infrastructure/shared/criteria-list-field.component.ts`
- **Interface**: `ControlValueAccessor` — se usa con `[(ngModel)]` o `[formControl]` internamente desde `app-success-criterion-field`
- **Usado desde**: `app-success-criterion-field` en el `@case 'checklist'`

## Purpose

Campo reutilizable para definir la lista de ítems de un criterio de éxito de tipo `checklist`. Permite añadir y eliminar ítems de texto de forma dinámica (mín. 1, sin límite superior).

## Inputs / Outputs

Implementa `ControlValueAccessor`. El valor que lee y escribe es `string[]`:

```ts
// Desde el padre (success-criterion-field):
;[ngModel] = 'checklistItems'
// donde checklistItems es un signal<string[]> puente hacia buildValue()
```

No tiene `@Input()` ni `@Output()` propios más allá del CVA.

## State (interno)

- `items = signal<string[]>([''])` — lista de textos; inicializado con un ítem vacío
- `canRemove = computed(() => items().length > 1)` — controla visibilidad del botón eliminar
- `showPicker = signal(false)` — controla visibilidad del dialog `app-checklist-template-picker`
- `onChange: (value: string[]) => void` — callback CVA
- `onTouched: () => void` — callback CVA

## Template

```
div.criteria-list-field

  @for (item, i) of items(); track i
    div.criteria-item-row

      p-floatlabel
        input pInputText [id]="'field-criterion-' + i"
          [value]: item
          (input): updateItem(i, $event.target.value)
          (blur): onTouched()
        label [for]="'field-criterion-' + i"
          → 'exercise.criterion.checklist.item_label' | translate: { n: i + 1 }

      p-button [text] severity="danger" icon="pi pi-times"
        [attr.aria-label]: 'action.remove' | translate
        [style.visibility]: canRemove() ? 'visible' : 'hidden'
        (onClick): removeItem(i)

  p-button [text] icon="pi pi-plus"
    [label]: 'exercise.criterion.checklist.add_item' | translate
    (onClick): addItem()

  p-button [text] severity="secondary" icon="pi pi-download"
    [label]: 'exercise.criterion.checklist.import_template' | translate
    (onClick): showPicker.set(true)

  app-checklist-template-picker
    [(visible)]: showPicker
    (imported): onTemplateImported($event)
```

## ControlValueAccessor

```typescript
writeValue(items: string[] | null): void {
  this.items.set(items?.length ? [...items] : [''])
}

registerOnChange(fn: (value: string[]) => void): void {
  this.onChange = fn
}

registerOnTouched(fn: () => void): void {
  this.onTouched = fn
}
```

Cada vez que cambia `items` (vía `updateItem`, `addItem`, `removeItem`), el componente llama `this.onChange(this.items())`.

## Interactions

- **updateItem(i, value)**: `this.items.update(list => list.map((v, idx) => idx === i ? value : v))`. Llama `onChange`.
- **addItem()**: `this.items.update(list => [...list, ''])`. Llama `onChange`. Hace focus en el nuevo input: `setTimeout(() => document.getElementById('field-criterion-' + (items().length - 1))?.focus(), 0)`.
- **removeItem(i)**: guard: `if (!canRemove()) return`. `this.items.update(list => list.filter((_, idx) => idx !== i))`. Llama `onChange`.
- **onTemplateImported(items: string[])**: `this.items.set([...items])`. Llama `onChange(this.items())`.

## Layout

```
┌─────────────────────────────────┬───────┐
│ Criterio 1                      │  ✕   │
├─────────────────────────────────┼───────┤
│ Criterio 2                      │  ✕   │
├─────────────────────────────────┼───────┤
│ + Añadir criterio               │       │
└─────────────────────────────────┴───────┘
```

Cuando solo hay 1 ítem, el botón ✕ está presente pero invisible (`visibility: hidden`) para mantener el ancho consistente.

`div.criteria-list-field`: columna con `gap: 8px`.

`div.criteria-item-row`: fila con `display: flex; align-items: center; gap: 8px`. El `p-floatlabel` ocupa `flex: 1`. El botón eliminar tiene ancho fijo.

El botón "+ Añadir criterio" aparece debajo de la lista, alineado a la izquierda (`justify-content: flex-start`).

## Responsive

| Elemento             | Móvil (< 768px) | Escritorio (≥ 768px) |
| -------------------- | --------------- | -------------------- |
| `.criteria-item-row` | `flex` fila     | `flex` fila          |
| Botón "+ Añadir"     | Ancho completo  | Ancho automático     |

## CSS classes

```css
.criteria-list-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.criteria-item-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.criteria-item-row p-floatlabel {
  flex: 1;
}

@media (max-width: 767px) {
  .criteria-item-row :deep(.p-button.add-btn) {
    width: 100%;
    justify-content: center;
  }
}
```

## Accessibility

- Cada `input` tiene `id` único (`field-criterion-0`, `field-criterion-1`…) enlazado con su `<label>`.
- El botón eliminar tiene `[attr.aria-label]="'action.remove' | translate"`.
- El botón "+ Añadir criterio" tiene label visible — no necesita `aria-label` adicional.

## Usage example

```html
<!-- Dentro de success-criterion-field, @case 'checklist' -->
<app-criteria-list-field [(ngModel)]="checklistItemsModel" />
```

El padre (`success-criterion-field`) es responsable de:

- Mantener `checklistItems = signal<string[]>([''])` como estado puente
- Pasar el valor a `buildValue()` cuando cambie:
  ```ts
  // buildValue() cuando type === 'checklist':
  return { version: 1, type: 'checklist', items: this.checklistItems() }
  ```
- Inicializar `checklistItems` en `writeValue()` cuando `criterion.type === 'checklist'`:
  ```ts
  this.checklistItems.set([...criterion.items])
  ```

## i18n keys

| Key                                            | Spanish            |
| ---------------------------------------------- | ------------------ |
| `exercise.criterion.checklist.item_label`      | Criterio {{ n }}   |
| `exercise.criterion.checklist.add_item`        | + Añadir criterio  |
| `exercise.criterion.checklist.import_template` | Importar plantilla |
| `action.remove`                                | Eliminar           |
