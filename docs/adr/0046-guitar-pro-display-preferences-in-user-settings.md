# Guitar Pro display preferences (size, zoom, chord diagrams) live in UserSettings, not the Exercise

## Status

Accepted.

## Context

`guitar_pro` execution renders a full musical score via AlphaTab inside a fixed-width, auto-height
panel. For long pieces this panel grows tall enough to push `ExerciseExecutionShellComponent`'s
footer (Terminar/Saltar) far below the fold (see issue #358's follow-up bug report). Independently,
the user wants real control over how the score displays: whether to show AlphaTab's chord-diagram
grid, how much vertical space the score panel occupies before it scrolls internally, and how
zoomed-in the notation is.

Three places could plausibly own these preferences:

- **The Exercise's own payload** — consistent with how `fretboard_notes`/`scales` store
  per-exercise display config (e.g. `displayMode` on Scale, ADR-0034). Rejected: these are display
  choices about _how the player prefers to read any score_, not properties of a specific piece —
  storing them per-exercise would mean re-configuring zoom/size on every single Guitar Pro exercise
  in the library.
- **Browser `localStorage`** — simplest, no backend change. Rejected: this project has no
  per-device state anywhere else (single-user, no auth, ADR-0001); a setting that silently resets
  on a new browser/device would be inconsistent with how every other preference in the app behaves,
  and harder to reason about during Playwright verification and support.
- **The existing `UserSettings` entity** — already holds `ExecutionKeybindings` as a nullable JSON
  column (`keybindings Json?`), the only precedent for a persisted, cross-session player
  preference. Chosen.

`UserSettings` was previously generic (one keybindings object, applicable to every exercise type
uniformly). This is the first time it holds preferences specific to a single `ExerciseType`.

## Decision

Add `guitarProDisplay Json?` to `UserSettings`, storing:

```ts
interface GuitarProDisplayPreferences {
  size: 'compact' | 'comfortable' | 'full' // panel height + AlphaTab stretchForce; layout stays 'Page'
  zoom: 75 | 100 | 125 | 150 // AlphaTab display.scale, as a percentage
  showChordDiagrams: boolean // NotationElement.ChordDiagrams
}
```

Unlike keybindings (read-only during execution, only editable on the Ajustes page),
`guitar-pro-execution.component.ts` exposes these as chips inside a collapsible "Ajustes de
vista" panel and saves on every change via a new `UserSettingsService.updateGuitarProDisplay()`
(mirroring `updateKeybindings()`) — the last choice made during any execution becomes the default
for every future one, with no need to visit Ajustes. Defaults (`comfortable` / `100` /
`showChordDiagrams: true`) reproduce pre-feature behavior exactly, so existing users see no change
until they open the panel.

The footer-visibility bug is fixed independently (sticky footer, issue to follow) — these
preferences do not guarantee the footer stays in view at every size, since `full` is explicitly
"no height cap."

## Consequences

- `UserSettings` is no longer purely generic; a future ExerciseType with its own display
  preferences should follow the same shape (`Json?` column, `Partial<T>` PATCH endpoint) rather
  than inventing a new preferences mechanism.
- Changing AlphaTab's rendering (`display.scale`, `stretchForce`, `notation.elements`) after the
  score is already loaded requires calling `api.updateSettings()` followed by `api.render()` —
  these are runtime API calls, not constructor-only options.
