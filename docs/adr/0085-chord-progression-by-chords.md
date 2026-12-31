# ADR-0085 — A chord progression can be written with chords, and Practices copy it whole

## Status

Accepted.

## Context

A `chord_progression` Exercise only held scale degrees, every chord lasted the same, and execution read the library pattern live. Practising the changes of a real song needs real chords, each with its own duration, and the same harmony with several patterns and tempos.

## Decision

- Payload version 2 states its `harmony`: `chords` (library `chordId` / `fingeringId`, one entry per appearance with its own `id`) or `degrees` (mode, degrees, optional initial `key`). Version 1 stays valid and means degrees.
- Every entry may state `beats` (whole pulses, 1–64). Without it, it inherits `overrides.beatsPerChord` (default 4).
- A **pulse** is one beat of the Strumming Pattern grid: the quarter note in 2/4, 3/4 and 4/4; in 6/8 each of the six counted eighths. BPM counts pulses (60 when neither Exercise nor Variation state one).
- A Variation may replace the pattern (`strummingPatternId`), the BPM and, with degrees, the initial key. It never changes chords; with chords it cannot override `beatsPerChord`. Base and alternate patterns share the time signature, and a library pattern in use cannot change its own (409).
- Execution has a single time reference: chord, bar and stroke are derived from the pulses elapsed since the start, pauses excluded. The pattern loops by its own length and the progression by its own; neither restarts the other.
- A Planned Exercise keeps the effective sequence with chord names and fingerings, the whole pattern, the durations and the initial key (ADR-0004). Practices generated earlier keep reading the live pattern.
- The library Chord Progression is only a source: loading it copies its chords into the Exercise.

## Consequences

- A chord or fingering used by an active Exercise cannot be deleted, as for `chord_changes`.
- `GET /exercises/:id/effective-config` also returns each appearance with its duration and start, the pattern, BPM and total pulses.
- The MCP server holds no rules of its own; it only refuses to report as created a chord progression item whose name exists with another configuration (`conflict`).
