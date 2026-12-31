# Spec: `app-chord-progression-screen-renderer`

Static view for the exercise detail panel and the print page (`print/exercise/:id`). Input: `payload`.

- By degrees: mode row and degree chips (roman numerals, no concrete key). By chords: chord chips; names and chosen fingering diagrams are loaded from the library.
- Each chip shows `label · pulses` (own, else `overrides.beatsPerChord`, else 4).
- Skeleton while the pattern loads; then its name and `app-progression-bars` for one whole turn, next-turn pulses dimmed.
- No tempo: it belongs to the exercise and its variations.
