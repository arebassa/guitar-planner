# ADR-0081 — Fretboard practice zones and presets

The positions a `fretboard_notes` exercise may ask about are resolved by the API and frozen in the Practice. A drill alone can only describe one strings × frets rectangle of at least two frets.

## Zones

- `zone = { include: Selector[], exclude?: Selector[] }`, `Selector = { strings?, frets? }`; frets are numbers or `{from,to}`. Defaults: every string, frets 0-12. A single position is a selector with one string and one fret.
- Eligible positions = union of `include` − union of `exclude`, without duplicates, then narrowed by the notes.
- `zone`, `zonePresetId`, `noteFilter`, `visibleFrets`, `practicePresetId` are overrides (ADR-0080), on the Exercise or a Variation.
- The highest level with a zone wins. `strings`, `fretFrom`, `fretTo` stated at that level or above narrow it; lower ones, and the drill's, are ignored. Without a zone, behaviour is unchanged.
- Notes: `noteFilter` (all, natural, altered, listed, of a library scale, of a library chord) is another way to write `allowedNotes`; the highest level wins and stating both at one level is refused. A chord's notes are those of its fingerings.
- A configuration with no eligible position, or whose `visibleFrets` leaves one out, is refused (422).

## Presets

Factory presets live in code: stable ids, nothing to seed, not editable. Custom ones are `FretboardPreset` rows (`POST`, `PUT /fretboard/presets`), with a name unique within its kind, factory ones included, and no delete yet so no reference can dangle. `GET /fretboard/presets` lists both. An exercise keeps the preset id, so editing a custom preset changes what is generated afterwards. A practice preset sets `timer`, `noteCount`, `endCondition`, `onTimeUp`; fields stated at the same level win. Editing or adding factory presets never reaches generated Practices.

## One resolution

`resolveFretboardConfig` serves `POST /fretboard/preview`, `effective-config` and Practice generation. The snapshot carries `positions`; execution only draws from them, every position once before any repeats. Older snapshots keep computing the rectangle.

## Considered

- Presets as database rows seeded into each instance: rejected for factory ones, since it writes into the user's library for data that is really part of the program.
