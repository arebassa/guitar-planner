# Spec: `app-progression-bars`

Bars of a chord progression over its strumming pattern (ADR-0085). Presentational.

| Input                 | Type                                            | Use                                                   |
| --------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| `chords`              | `TimelineChord[]` (`label`, `detail?`, `beats`) | the progression                                       |
| `pattern`             | `ProgressionPattern \| null`                    | strokes; `null` draws an empty 4/4 eighth grid        |
| `fromBar`, `barCount` | number                                          | window of bars, counted from the start, never wrapped |
| `activeCell`          | `number \| null`                                | grid cell sounding now                                |
| `stacked`             | boolean                                         | one bar per row                                       |
| `large`               | boolean                                         | maximized execution                                   |
| `dimNextCycle`        | boolean                                         | dim what belongs to the next turn                     |

- `.bar[data-bar]`: a grid of one bar's cells; 3px side borders are the bar lines, a 1px left border starts each pulse.
- `.segment[data-pulse]` above the cells: the chord in force at the start of the bar (`--held`, dashed, if it comes from before) and each interior change over its pulse. Ellipsis plus `title` when it does not fit.
- `.cell--active` marks the sounding cell; `data-stroke` carries the stroke.
- The pattern repeats by its own number of bars, independently of the progression.
- No sideways scroll from 390px up.
- i18n: `chord_progression.bar`.
