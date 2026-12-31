# Spec: `app-chord-progression-exercise-form`

Create and edit a `chord_progression` exercise (ADR-0085) inside `app-form-page-shell`, after the base fields.

1. **Definition.** `p-selectbutton` harmony: Por grados (default) / Por acordes. Both lists stay while editing; a warning says which one saving drops.
   - _Degrees_: mode; rows (numeral, quality, preview chord, pulses, delete); add degree; preview key; optional initial key.
   - _Chords_: `app-progression-chords-editor`: copy from a library progression (appends); rows with position, name, fingering select, pulses (placeholder `4 (hered.)`, reset), move up/down, duplicate, insert before, change chord, delete; chord picker (`p-select` over the whole library, filtered by prefix). Icon buttons have `aria-label`.
2. **Strumming pattern.** Library autocomplete or inline creation (required).
3. **Pulses per chord** (`app-config-overrides`), also when creating.
4. **Preview.** `cycle` line (pulses, seconds, BPM) and `app-progression-bars` for one turn.
5. **Variations** (edit only). Card: effective pattern and BPM, marked inherited. Form: name, initial key (degrees only), BPM and pattern, both clearable to inherit; only patterns of the same time signature.

**Saved payload.** Degrees without own pulses or key keep version 1; otherwise version 2 with `harmony`.

**Validation.** name, difficulty, category, at least one chord or degree, pattern. API errors show the API's field and position.
