# Fretboard statistics

`GET /answers/stats` computes everything from `ExerciseAnswer` on each read (ADR-0005); nothing is stored.

- **Attempts** = correct + wrong + timeout. Skipped and interrupted questions count as presented only.
- **Accuracy** = correct / attempts. **Mean, median, p90** (linear interpolation) use answered questions only, correct or wrong.
- A `locate_all` question counts once per position asked: found = correct, missed = the question's failure. It has no time per position, and wrong picks are `falseSelections` on the position picked, not attempts.
- **Coverage** = positions with an attempt over positions in scope (frets 0–12, further if practised or asked). "Practised" includes every position of a `locate_all` question (found, missed and wrongly picked) and a wrong pick in location mode.
- A position is `unpractised`, `insufficient` (attempts < `minSample`, 5), `difficulty` (accuracy < `minAccuracy`, 0.8, or median > `slowMs`, 4000) or `ok`. These are stated thresholds the caller can change, not a mastery estimate; adaptive learning is left for later.
- Days are UTC.
