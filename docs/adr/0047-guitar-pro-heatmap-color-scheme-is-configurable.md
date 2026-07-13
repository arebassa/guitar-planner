# Fretboard Heatmap gets a configurable color scheme; single-accent opacity is no longer the only option

## Status

Accepted. Amends ADR-0045 (specifically the Fretboard Heatmap section and its "Multi-color
(cold→warm) heatmap gradient: Rejected" line under Considered Options) — not a full reversal, see
below.

## Context

ADR-0045 deliberately rejected a multi-color heatmap gradient in favor of single-hue opacity, to
keep the same single-accent visual language used everywhere else in the app. In practice, users
report the opposite problem that opacity alone was meant to solve: with real pieces, the
difference between "used 3 times" and "used 8 times" is hard to perceive as a shade of the same
color, especially at the lower end of the range. A genuine multi-color gradient (the option ADR-0045
rejected) reads faster, at the cost of departing from the single-accent language.

Asked directly which color treatment to use, the answer was "no tengo ni idea de qué opción es
mejor" — there is no single objectively-correct scheme, and different pieces/users may find
different treatments easier to read. Rather than picking one fixed replacement (which just
relitigates the same trade-off ADR-0045 already made once), the color scheme becomes a persisted,
user-facing preference.

## Decision

Add `heatmapColorScheme` to `GuitarProDisplayPreferences` (the same `UserSettings.guitarProDisplay`
JSON object from ADR-0046, edited via the same "Ajustes de vista" panel, issue #363), with four
selectable values:

- `singleAccent` (**default** — reproduces ADR-0045's original behavior exactly: opacity of
  `--primary-color`, 25%–100%). No existing user sees a change until they open the panel.
- `cyanRed` — 2-stop gradient, `--primary-color` (rare) → a new red (frequent), interpolated
  continuously via CSS `color-mix()`.
- `cyanAmberRed` — 3-stop gradient reusing existing design tokens as the two endpoints beyond
  cyan: `--warning-color` (mid) → `--danger-color` (frequent). No new colors introduced.
- `categorical` — 5 fixed, non-interpolated colors assigned by quintile of `count/maxCount`
  (not a smooth blend) — addresses the "hard to perceive gradual differences" complaint most
  directly, since discrete categories are easier to tell apart at a glance than nearby shades of
  a continuous gradient.

ADR-0045's underlying reasoning ("don't introduce a new palette without cause") is preserved for
the default: a user who never opens the settings panel sees exactly what ADR-0045 specified. The
option to deviate now exists, but it's opt-in.

## Consequences

- `heatmapColorScheme` follows the exact same persistence/UI mechanism as the other Guitar Pro
  display preferences (ADR-0046) — no new settings infrastructure.
- `buildHeatmapMarkers()` (or its caller) needs a color-resolution step keyed on the active
  scheme, replacing the single `color-mix(..., transparent)` call with one of: a single
  color-mix-to-transparent (singleAccent), a two- or three-stop color-mix interpolation
  (cyanRed / cyanAmberRed), or a quintile-to-fixed-color lookup (categorical).
