# Recording each fretboard answer

One `ExerciseAnswer` row per question, tied to the PlannedExercise, whose frozen `snapshotPayload` is the effective configuration; deleting a Practice deletes its answers.

The execution screen sends answers as they happen (`POST /practices/:id/planned-exercises/:pexId/answers`), not with the registration, so a skipped exercise or a closed tab keeps them. Ids come from the client, which makes a retry harmless.

Outcomes: `correct`, `wrong`, `timeout`, `skipped` (the student's "skip question") and `interrupted` (the exercise ended with the question on screen, not an error). Only the first answer to a question counts: corrections under `block_until_correct` are not recorded. `responseTimeMs` runs from the question appearing to the answer, without pauses, feedback or animations. Nothing is backfilled and nothing aggregated: statistics are calculated on reading (ADR-0005).

In location mode (`questionMode: location`) a question is a string and a note, asked once however many positions of the zone answer it, and any of them is right; a position outside the zone is wrong even with the right note. The record keeps the right position picked, or else the first of them, plus `answerString` and `answerFret`.

In `locate_all` a question is a note, and its answer is every position of the zone with it. `checkMode` corrects `on_confirm` (default) or `immediate`; immediate closes the question once all are found. It is `correct` only with nothing wrong or missed; the record has no single `string`/`fret` but `positions` with `hits`, `wrong` and `missed`. Under `block_until_correct` only the first try is recorded.
