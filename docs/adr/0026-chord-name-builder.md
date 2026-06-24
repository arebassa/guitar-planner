# ADR-0026 — Chord name via interactive root + quality builder

## Status

Accepted

## Context

The `Chord` entity needs a `name` field (e.g. "Am7", "G#maj7", "Bb"). Three approaches were evaluated:

1. **Free text input** — user types the name directly.
2. **Auto-parsing** — user types and the system infers root + quality from the string.
3. **Interactive builder** — user picks root and quality from structured pickers; the system assembles the name; the user can override the result.

The name is the primary key users will search and filter by across the library. Inconsistent naming ("Amin7" vs "Am7" vs "A min 7") makes the library hard to navigate. Auto-parsing is fragile across enharmonic and spelling variations. Free text gives no structural data for filtering.

## Decision

**Use an interactive builder** to construct the chord name from structured picks.

### Builder flow

1. **Root picker** — a button grid of 12 chromatic notes, enharmonics listed as separate options:
   `C · C#/Db · D · D#/Eb · E · F · F#/Gb · G · G#/Ab · A · A#/Bb · B`
   — user picks one, yielding a canonical root string (e.g. `"C#"` or `"Db"` depending on which button they tap).

2. **Quality picker** — three labeled groups:
   - **Basic**: major (no suffix) · minor (`m`) · dominant 7th (`7`) · major 7th (`maj7`) · minor 7th (`m7`) · diminished (`dim`) · augmented (`aug`) · sus2 · sus4
   - **Extended**: m9 · 9 · 11 · 13 · add9 · 6 · m6 · 7sus4
   - **Altered**: 7b5 · 7#5 · 7b9 · 7#9 · 7#11 · 13b9 · 13#9

3. **Assembled name** — displayed in real time as `root + quality` (e.g. root `"A"` + quality `"m7"` → `"Am7"`). Major quality produces no suffix (`"C"`, not `"Cmaj"`).

4. **Editable override** — the assembled name is shown in an editable `p-inputtext`. If the user is happy with the result they leave it; if not (e.g. they need an unusual spelling or extension not in the picker), they type their own value. The override is what gets saved.

The builder yields **structured root + quality** fields stored as separate columns alongside the final `name` string. This enables filtering by root or quality independent of the textual name.

### Enharmonic policy

Enharmonics (`C#` / `Db`, etc.) are separate selectable options. The system does not normalise them — the user's pick is canonical. This avoids imposing a sharp-vs-flat convention that depends on the musical context (key, style, teacher preference).

## Consequences

- `Chord` table gains `root` (nullable string) and `quality` (nullable string) columns in addition to `name`.
- Both fields are nullable to support manually-typed overrides where parsing back to root/quality is not guaranteed.
- The chord create/edit form contains the builder widget above the name field.
- Filter panel on the chord library page can filter by root and/or quality using these stored columns.
- `name` remains the user-visible label everywhere (list rows, badges, references from exercise payloads).

## Considered options

- **Free text**: simple but produces naming inconsistencies that make filtering unreliable. Rejected.
- **Auto-parsing free text**: fragile — "Amin7", "Am7", "A-7", "A min 7" all refer to the same chord; mapping them back to structured data requires a complex parser with poor error UX. Rejected.
- **Interactive builder with override** (chosen): structured data from day one, override handles edge cases. Slightly more UI work but yields a searchable, filterable library.
