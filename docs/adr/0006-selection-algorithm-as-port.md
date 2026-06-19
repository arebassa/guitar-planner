# Selection algorithm behind a port (output port in hexagonal architecture)

The exercise selection algorithm is the core value of the application and is expected to evolve as real usage data accumulates. To keep it replaceable without touching the rest of the system, it is defined as an output port in `domain/ports/` and implemented as a driven adapter in `infrastructure/adapters/`.

```
domain/ports/ExerciseScoringPort.ts        ← interface: score(exercise, context) → number
infrastructure/adapters/scoring/
  WeightedScoringAdapter.ts                ← initial formula with configurable weights
application/usecases/GeneratePractice.ts   ← depends on the port, not the adapter
```

The initial formula uses weighted factors (criterion fulfillment 30, spaced repetition 25, rating 20, frequency 15, difficulty fit 10) multiplied by a manual priority multiplier and a variety gate. All numeric parameters — weights, the spaced repetition ideal interval (default 7 days), the variety gate window, priority multipliers — live in a single typed `ScoringConfig` object injected into `WeightedScoringAdapter`. No magic numbers in the code. Changing a parameter means editing the config in one place, not hunting through the adapter.

```
infrastructure/adapters/scoring/
  ScoringConfig.ts          ← typed config interface + default values
  WeightedScoringAdapter.ts ← receives ScoringConfig via constructor injection
```

**Why a port and not a domain service:** the formula is a detail (it will be tuned), not an invariant. Domain services carry invariants. The scoring formula carries heuristics.
