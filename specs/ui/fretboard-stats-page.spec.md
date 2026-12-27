# Fretboard stats page

Written while implementing (delivery 7), not through `/spec-ui`: open to review.

Route `/history/fretboard`, menu Practice → "Aprendizaje del mástil".

1. Filters: from, to (date inputs), question mode, metric shown on the neck (accuracy, median speed, coverage, errors, days since).
2. Totals card in two groups, each with a line saying what it counts. _Preguntas completas_ (`questions`): correct "n de m", % correct, partial, none found, targets found "n de m", % targets, omitted, wrong picks, skipped or interrupted. _Posiciones_: sample sizes (presented, attempts, timed answers), per-position accuracy, times and coverage.
3. Heat map: `app-fretboard-picker` (`bare`, `heat`), one figure per position. State by border style, not only colour: `·` no information, `✗n` dashed: picked by mistake and never asked, dotted insufficient sample, thick square difficulty, circle none.
   The map fills its panel; each figure sits on an opaque pill above the string line. When frets remain to the right, an edge shade and "Desliza para ver más trastes →" say so, and the string numbers stay fixed while scrolling.
4. Clicking a position shows its figures and why it is flagged.
5. Tables by string, note and day (attempts, accuracy, median).
