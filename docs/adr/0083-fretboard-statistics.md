# Fretboard statistics

`GET /answers/stats` computes everything from `ExerciseAnswer` on each read (ADR-0005); nothing is stored.

- **Attempts** = correct + wrong + timeout. Skipped and interrupted questions count as presented only.
- **Accuracy** = correct / attempts. **Mean, median, p90** (linear interpolation) use answered questions only, correct or wrong.
- A `locate_all` question counts once per position asked: found = correct, missed = the question's failure. It has no time per position, and wrong picks are `falseSelections` on the position picked, not attempts.
- **Coverage** = positions with an attempt over positions in scope (frets 0–12, further if practised or asked). "Practised" includes every position of a `locate_all` question (found, missed and wrongly picked) and a wrong pick in location mode.
- A position is `unpractised`, `insufficient` (attempts < `minSample`, 5), `difficulty` (accuracy < `minAccuracy`, 0.8, or median > `slowMs`, 4000) or `ok`. These are stated thresholds the caller can change, not a mastery estimate; adaptive learning is left for later.
- Days are UTC.

## Whole question results (issue #607)

Per-position accuracy answers "was this position found when it was a target", and reads as 100 % for a `locate_all` player who finds both positions and picks a third. So `questions` judges each answer record once, independently; nothing is added to attempts.

| Field                                                    | Definition                                                                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `evaluated`                                              | correct + wrong + timeout                                                                                                                   |
| `correct` / `accuracy`                                   | nothing missing, nothing extra; `correct / evaluated`. Immediate mode with one wrong pick is not correct, even if everything was then found |
| `partial`                                                | not correct, at least one target found                                                                                                      |
| `incorrect`                                              | evaluated, neither correct nor partial                                                                                                      |
| `targets`, `targetsFound`, `targetsMissed`, `targetRate` | positions to be found on the neck: every one in `locate_all`, one in location mode, none when naming notes                                  |
| `falseSelections`                                        | positions picked that were not an answer (`locate_all`, and a wrong pick in location mode)                                                  |
| `skipped`, `interrupted`                                 | counted apart; nothing of them is evaluated                                                                                                 |

- Under `block_until_correct` only the first try is recorded, so later corrections do not count.
- **Filters.** Date, exercise and mode select answers. Strings, frets and note select a question when any of its targets is inside them, and it is then judged whole, with all its targets and picks. Per-position figures and the neck are cut position by position, so their sums can be lower.
- **Skipped or interrupted `locate_all`.** Unchanged in the per-position figures: targets already found count as correct attempts, the rest only as presented. That makes per-position accuracy lean upwards; `questions` is not affected.
- A position picked by mistake and never asked about stays `unpractised`, and carries `falseSelections`; the web marks it apart from one without information.
