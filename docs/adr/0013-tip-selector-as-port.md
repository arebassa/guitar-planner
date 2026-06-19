# Tip selector behind a port

The Tip selection formula follows the same pattern as the Selection Algorithm (ADR-0006) and Mastery Calculator (ADR-0009): defined as an output port so the formula is swappable without touching use cases.

```
domain/ports/TipSelectorPort.ts              ← interface: select(tips: Tip[]) → Tip
infrastructure/adapters/tips/
  WeightedRandomTipSelector.ts               ← initial formula: weight = 1 / (times_shown + 1)
```

The active implementation is selected at wiring time. No config parameters needed for the initial formula, but the pattern allows future implementations (e.g. category-weighted, recency-penalised) to be added and selected without modifying any other layer.
