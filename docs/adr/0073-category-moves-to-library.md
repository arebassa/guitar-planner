# Category moves from Planificar to Biblioteca → Recursos

## Status

Accepted.

## Context

Category CRUD (`/categories`, nav under "Planificar" alongside Calendario/Plantillas) is a hierarchical classification consumed by both Exercise (Biblioteca) and Block/Practice Template (Planificar) — see CONTEXT.md's `Category` entry. Its dual consumption is a genuine reason someone could argue for keeping it in Planificar: "it's what a Block selects from when generating a Practice."

ADR-0072 already established the precedent of moving reference/classification CRUD into Biblioteca → Recursos (Metronome Preset), on the grounds that Recursos already mixes dissimilar reference material (Books, ChecklistTemplate, Tips) and that a page being _consumed_ by another area doesn't mean its CRUD belongs there — Biblioteca already contains plenty of entities Planificar consumes (Exercises themselves, chief among them) without those entities living under Planificar.

## Decision

**Category CRUD moves to Biblioteca → Recursos → "Categorías"**, at `/library/categories` (files relocated from `infrastructure/categories/` to `infrastructure/library/`, matching ADR-0072's own file-relocation convention). No redirect from the old `/categories` route — single-user app, no external links to preserve (ADR-0001).

Planificar shrinks to 2 items (Calendario, Plantillas) — left as-is; a short dropdown is not itself a problem (the old Metrónomo dropdown was 2 items before ADR-0072 emptied it further).

**Recursos switches to alphabetical ordering** (Categorías, Consejos, Libros, Plantillas de criterios, Presets de metrónomo), rather than continuing to append new items at the end. Recursos has no real dependency relationships between its items (unlike Biblioteca's other groups — Acordes y progresiones, Escalas, Tríadas, Drills de mástil — which keep their pedagogical/dependency ordering from issue #529 unchanged), so alphabetical is a more maintainable default than arrival order once the group grows past a handful of items.
