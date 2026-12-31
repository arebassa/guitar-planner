# Spec: `app-chord-progression-execution`

See ADR-0085. Plays a frozen payload (or an older one, loading the library pattern).

**Clock.** One `PulseClock`: the grid cell is derived from elapsed time without pauses. Chord, bar and stroke come from it. A pulse is one beat of the pattern grid (6/8: one eighth). BPM: `bpm` input, else 60.

**Preparation.** Title; `chord_progression.execution.overview` (chords, pulses, bpm); key selector only by degrees (initial: `payload.key`, else C major / A minor); chips `chord · pulses`; first two bars.

**Executing**, top to bottom:

- `.pos-counter` `n / total`; key selector only by degrees.
- `.chord-main` current chord (smaller from 9 characters), `.chord-roman` degree, `.remaining`, chosen fingering diagram, `.next-preview`.
- `.beat-dots`: one per pulse of the chord, up to 16.
- `app-progression-bars`: current and next bar, stacked, with the active cell.
- Pattern name; `.sequence-strip`.

Shell behaviour (pause, resume, start without countdown, maximized, finish) as for other types; `completed` emits `null`.

The metronome widget keeps its own audio clock and is not driven by this one.
