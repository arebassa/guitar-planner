# Mastery Level calculator behind a port

The Mastery Level formula is expected to evolve and may need multiple interchangeable implementations. It is defined as an output port so the formula can be swapped without touching use cases.

```
domain/ports/MasteryCalculatorPort.ts           ← interface: calculate(history) → MasteryScore
infrastructure/adapters/mastery/
  WeightedMasteryCalculator.ts                  ← initial formula (rating 40%, criteria 40%, BPM 20%)
  MasteryCalculatorConfig.ts                    ← typed config: weights, minimum executions threshold,
                                                   mastery threshold (default 0.8), N window size
```

The active implementation is selected at wiring time (infrastructure composition root). Changing the formula means writing a new adapter and updating the wiring — no use case or domain code changes.

Initial formula: `mastery = avg_rating/5 * 0.40 + criteria_met_pct * 0.40 + bpm_progress * 0.20`. Result is 0.0–1.0. Mastery Level is not shown until N executions exist (default N = 5). An exercise is considered mastered when mastery ≥ 0.8. All thresholds and weights are in `MasteryCalculatorConfig`, not hardcoded.

Same pattern as ADR-0006 (Selection Algorithm port).
