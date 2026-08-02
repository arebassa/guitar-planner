# Metronome Preset moves under Biblioteca; metronome settings absorbed into /settings

## Status

Accepted. Supersedes ADR-0064's nav-placement rationale specifically (the "living at its own top-level nav section... doesn't fit Biblioteca conceptually" paragraph); the rest of ADR-0064 (data model, per-pulse subdivision, Ramp) stands unchanged.

## Context

ADR-0064 kept Metronome Preset out of `/library/*` on conceptual grounds: it configures a cross-cutting execution-shell feature, not a building block embedded in a specific ExerciseType's payload — unlike StrummingPattern, ChordProgression, etc. That ADR itself conceded the CRUD mechanics (`app-index-shell`/`app-row-card`, form page) are identical to any Biblioteca page.

In practice, the "Biblioteca" nav group's own `Recursos` submenu (issue #529) already mixes conceptually dissimilar reference material — Books, ChecklistTemplate, Tips — none of which are ExerciseType-embedded building blocks either. The conceptual line ADR-0064 drew wasn't being maintained by the rest of the nav structure, so it stopped being a meaningful distinction to enforce for Metronome Preset specifically.

Separately, `/metronome/settings` (choosing the _default_ preset, plus volume/mute) only existed as its own page because it happened to share the `/metronome` nav dropdown with Presets. With that dropdown gone, there's no structural reason for it to stay a separate page from the app's one general-purpose `/settings` page — which already establishes the pattern of several unrelated preference sections (keybindings, Instructions Gate preference) sharing one page and one "Guardar" button.

## Decision

**Metronome Preset CRUD moves to Biblioteca → Recursos → "Presets de metrónomo", at `/library/metronome-presets`** (files relocated from `infrastructure/metronome/` to `infrastructure/library/`, matching every other Biblioteca page). Renamed (not just "Presets") because, unlike the old `/metronome` dropdown, "Presets" alone doesn't say what's a preset of once it sits next to Libros/Plantillas de criterios/Consejos.

**Choosing the user's default preset, plus metronome volume/mute, becomes a third section on `/settings`** ("Metrónomo", after Keybindings and Instructions Gate), reusing that page's existing single shared dirty/save pattern rather than `metronome-settings-page.component.ts`'s own parallel page-level CSS and independent save call — that component is deleted, along with the `/metronome/settings` route. The default-preset field keeps a small link over to `/library/metronome-presets`, since picking a default and managing the pool of presets are related but distinct actions now living in different places.

The `/metronome` nav dropdown is removed entirely from `app-shell.component.ts`. `infrastructure/metronome/` keeps only what's genuinely cross-cutting execution-shell material — `MetronomeClickEngine`, the execution widget, `MetronomeScheduler` — not settings or CRUD screens.

No redirects for the old `/metronome/presets` / `/metronome/settings` routes — single-user app, no external links to preserve (ADR-0001).
