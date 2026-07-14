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

## Amendment: configurable marker labels + tonic source

Requested next: showing text inside each heatmap marker (not just color) — the raw usage count,
the note name, or a scale-degree interval — so the heatmap doubles as a note/interval reference,
not just an intensity map.

Note/interval labeling already has a precedent: `ScaleFingeringDiagramComponent`'s `displayMode`
(`empty`/`finger`/`note`/`interval`) computes exactly this via `noteAtPosition()` /
`intervalFromRoot()` (EADGBE tuning, sharps-only chromatic names, ADR-0034). That logic is
duplicated locally in `guitar-pro-execution.component.ts` rather than extracted into a shared
utility — this codebase already independently duplicates the same small computation in 4 other
fretboard-related components, and extracting a 5th call site into a shared utility is out of this
feature's scope.

Interval labels need a tonic, which the heatmap has no independent source for (it isn't backed by
a library `Scale`). Three options existed: read it from the Guitar Pro file's embedded
`keySignature`/`keySignatureType` (automatic, but only as accurate as the tab's own metadata — many
tabs leave this at the default C major regardless of the piece's actual key); let the user pick a
tonic manually (always accurate, one more manual step); or guess it from the heatmap's own
usage-count histogram via a key-detection algorithm (fully automatic, but a new, unproven
algorithm with no precedent in this codebase, likely to misfire on chromatic/modal pieces).
Decided to offer both of the first two as a configurable choice — `auto` and `manual` — rather
than commit to one, for the same reason `heatmapColorScheme` is configurable: no single answer is
right for every file.

Added to `GuitarProDisplayPreferences`:

- `heatmapLabelMode: 'none' | 'count' | 'note' | 'interval'` (**default `none`** — today's
  color-only behavior, unchanged for existing users)
- `heatmapRootSource: 'auto' | 'manual'` (**default `auto`**), only consulted when
  `heatmapLabelMode === 'interval'`
- `heatmapManualRoot: ChromaticRoot` (**default `'C'`**), only consulted when
  `heatmapRootSource === 'manual'`

`auto` reads `Bar.keySignature` / `Bar.keySignatureType` off the first bar of the selected track
(AlphaTab deprecated these at `MasterBar` level in favor of per-`Bar` values). The major tonic's
semitone is `((7 * keySignature) % 12 + 12) % 12` (circle-of-fifths stepping, anchored at C=0); for
`Minor`, the relative minor is 3 semitones below that. No key-detection algorithm — this is exact
music theory over data the file itself declares, not a guess.
