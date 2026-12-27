# Fretboard zone editor

Written while implementing (delivery 4), not through `/spec-ui`: open to review.

## Where

A card "Zona de práctica" on the `fretboard_notes` exercise form (after the library drill) and variation form.

## Content, top to bottom

1. `p-select` zone: inherit, custom, every zone preset.
2. `p-select` notes: inherit, all, natural, altered, specific (chips), scale, chord (filtered select).
3. `p-select` pace: inherit, every practice preset.
4. Number of positions that will be asked, or the reason the settings are not valid (`p-message`). Save is disabled then.
5. `app-fretboard-picker`: editable only with a custom zone, otherwise it shows the result.
6. Preset name + "Crear preset de zona" (custom zone only) / "Crear preset de ritmo" (only when some pace setting is overridden).

## Picker

Grid of buttons: strings 1 (top) to 6, frets 0–12 (22 when something above 12 is chosen), nut after fret 0, markers in the header (double at 12). Click toggles; string and fret headers toggle a line; mouse drag, Shift+click or "Rectángulo" (two taps) for areas; all, clear, invert, undo; hide note names. Arrows move, Space/Enter toggle. Chosen = filled, bordered and bold (tick without names). Scrolls sideways on narrow screens. Modes `multiple`, `single`, `readonly`.
