# FilterSectionComponent

## Metadata

- **Type**: component
- **Selector**: `app-filter-section`
- **File**: `frontend/src/app/infrastructure/shared/filter-section.component.ts`
- **Used by**: `exercises-page` (categories, difficulty, type, priority, intensity), `library-chords-page` (root, quality, difficulty, tags), `library-scales-page` (root, scale type), `library-chord-progressions-page` (length), `library-strumming-patterns-page` (time signature, subdivision, bars), `library-books-page` (categories), `library-fretboard-drills-page` (timer mode), `library-sweep-drills-page` (timer mode), `library-degrees-drills-page` (advance mode), `library-spiderwalk-drills-page` (fret range, string count), `library-checklist-templates-page` (tags), `templates-page` (duration, block count, show-archived)

## Purpose

Componente reutilizable que encapsula por completo el "chrome" de una sección de filtro plegable: cabecera con label + chevron, plegado/expandido, y persistencia de ese estado en `localStorage` — completamente autocontenido, sin que el padre gestione ningún signal de estado ni escriba a `localStorage` por su cuenta. El contenido real del filtro (chips, árbol, checkboxes...) se proyecta dentro vía `<ng-content>` y sigue siendo responsabilidad de cada página. Sustituye a `filter-section-header.component.ts` (que exponía `[collapsed]`/`(toggled)` y dejaba toda la lógica de estado y persistencia en cada página). Ver ADR-0058.

## Inputs / Outputs

```ts
storageNamespace = input.required<string>() // p.ej. "library.chords", "exercises", "templates"
sectionKey = input.required<string>() // p.ej. "root", "difficulty", "categories"
labelKey = input.required<string>() // clave i18n del label base de la sección
summary = input<string | number | null>(null) // recuento o nombre a mostrar cuando está plegada
```

Sin outputs — no hay nada que el padre necesite saber; el propio componente reacciona al click y persiste su estado.

## State (interno)

```ts
readonly collapsed = signal(false)

// Only shown while collapsed — expanded, the content itself is right there,
// so the count/name would be redundant with what's already visible.
readonly hasSummary = computed(() => {
  const s = this.summary()
  return this.collapsed() && s !== null && s !== undefined && s !== '' && s !== 0
})

private storageKey(): string {
  return `filter-section.${this.storageNamespace()}.${this.sectionKey()}`
}

ngOnInit(): void {
  // Lee el localStorage aquí, no en un inicializador de campo — los signal
  // inputs required aún no están garantizados disponibles en el momento en
  // que se evalúan los inicializadores de campo de la clase.
  this.collapsed.set(localStorage.getItem(this.storageKey()) === 'true')
}

toggle(): void {
  const next = !this.collapsed()
  this.collapsed.set(next)
  localStorage.setItem(this.storageKey(), String(next))
}
```

## Template

```
div.filter-section
  div.filter-section-header
    role="button" tabindex="0"
    [attr.aria-expanded]: !collapsed()
    (click): toggle()
    (keydown.enter): toggle()

    span.filter-section-title
      {{ labelKey() | translate }}
      @if hasSummary()
        span.filter-section-summary  ({{ summary() }})

    i.pi.section-chevron
      [class.pi-chevron-right]: collapsed()
      [class.pi-chevron-down]: !collapsed()

  @if !collapsed()
    ng-content
```

No hay interpolación de una traducción dentro de otra clave de traducción en ningún punto — `{{ labelKey() | translate }}` se resuelve de forma reactiva vía el pipe, y `(summary)` es texto plano entre paréntesis (puntuación, no una frase — no necesita traducción). Evita por completo el patrón `TranslateService.instant()` dentro de un `computed()` que causó el bug corregido en el PR #430 (formulario CAGED).

## Interactions

- **Click o Enter en la cabecera**: `toggle()` — invierte `collapsed` y persiste el nuevo valor en `localStorage` bajo `filter-section.${storageNamespace}.${sectionKey}`.
- **`ngOnInit`**: lee el valor persistido (si existe) y ajusta `collapsed` en consecuencia. Si no hay valor guardado (primera visita), `collapsed` se queda en `false` — toda sección empieza expandida.
- El padre no escucha ningún evento ni mantiene ningún estado de plegado — el `@if (!collapsed())` que envuelve el `<ng-content>` es interno al componente, así que el contenido proyectado (incluidos sus propios componentes hijos, p.ej. un árbol de categorías) no se instancia mientras la sección está plegada, igual que hoy hace cada página con su propio `@if` inline.

## Layout

`:host { display: block; margin-bottom: 20px; }` — el propio componente asume el espaciado entre secciones que hoy replica cada página en su propia clase `.filter-section`; las páginas consumidoras eliminan esa regla de su CSS local.

Sin padding interno propio — el padre (el panel `<aside class="filter-panel">` de cada página, ya con `padding: 24px 20px` según la convención global de "Filter panel") sigue definiendo el espaciado exterior del panel completo.

```
┌─────────────────────────────────┐
│ DIFICULTAD (2)               ⌄ │  ← cabecera, click/Enter alterna
├─────────────────────────────────┤
│ [★] [★★] [★★★] [★★★★] [★★★★★]     │  ← contenido proyectado, oculto si colapsada
└─────────────────────────────────┘
```

## Responsive

No aplica — el componente no tiene comportamiento propio por breakpoint; hereda el ancho del panel padre (240px en todas las páginas salvo el picker dialog, que no usa este componente — ver ADR-0058).

## CSS classes (component-scoped)

Calcado del `filter-section-header.component.ts` actual, más la nueva regla para el summary:

```css
:host {
  display: block;
  margin-bottom: 20px;
}

.filter-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
}

.filter-section-title {
  display: block;
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-color-secondary);
  margin-bottom: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-section-summary {
  text-transform: none;
  font-weight: 400;
  letter-spacing: normal;
  margin-left: 2px;
}

.section-chevron {
  font-size: 11px;
  color: var(--text-color-secondary);
  flex-shrink: 0;
}
```

## i18n keys

| Key | Spanish |
| --- | ------- |

Ninguna clave nueva — el componente solo traduce el `labelKey()` que recibe de cada página consumidora, ya existente. El `(summary)` no pasa por el pipe `translate` (ver Template).

Claves existentes que quedan sin uso tras la migración de `exercises-page` y se eliminan de `es.json`: `exercise.filter.section_with_count`, `exercise.filter.categories_with_selection`.

## Consumers — required changes

Para cada una de las 12 páginas listadas en "Used by": envolver cada sección de filtro existente (`div.filter-section` + su propio `h4`/`span` de título + el contenido) en un único `<app-filter-section storageNamespace="..." sectionKey="..." labelKey="..." [summary]="...">`, eliminando de cada página:

- El signal `collapsedSections` (o equivalente) y su inicialización desde `localStorage`.
- El método `onToggleSection` / cualquier `localStorage.setItem` manual.
- Los computeds `*SectionLabel` que hoy construyen el texto con `t.instant()` (p.ej. `difficultySectionLabel`, `categoriesSectionLabel` en `exercises-page.component.ts`) — el `summary` que se pasa a `app-filter-section` es ahora un valor crudo (`selectedDifficulties().size`, el nombre de la categoría seleccionada...), no una cadena ya traducida.
- La regla CSS local `.filter-section { margin-bottom: 20px }` (la asume el propio componente).
- El `@if (!collapsedSections().has(...))` que envolvía manualmente el contenido de cada sección (lo hace `app-filter-section` internamente).

`storageNamespace` es fijo por página (p.ej. `"exercises"`, `"library.chords"`, `"templates"`); `sectionKey` identifica la sección dentro de esa página (p.ej. `"root"`, `"difficulty"`) — ambos son texto plano, no requieren tabla de valores porque son arbitrarios por página, no un enum compartido.

`exercises-page.component.ts` pierde su archivo `filter-section-header.component.ts` local (se elimina) y dejan de existir las claves i18n `exercise.filter.section_with_count` / `exercise.filter.categories_with_selection`.

Fuera de esta migración: `exercise-picker-dialog.component.ts` (mantiene su patrón de mostrar/ocultar el panel entero) y `categories-page.component.ts` (una sola fila de chips, sin secciones que plegar) — ver ADR-0058.
