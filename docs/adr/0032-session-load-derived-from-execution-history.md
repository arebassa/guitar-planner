# ADR-0032 — Session Load derived on demand from Execution history

Cross-session physical fatigue is modelled as a calculated metric ("Session Load") derived from recent Execution records rather than stored as a separate entity. It influences the Selection Algorithm and is shown as a simple indicator on the dashboard.

## Context

ADR-0030 addresses within-session intensity (budget cap, exercise ordering). A complementary problem exists across sessions: if the user has practiced high-intensity material for several consecutive days, the next generated Practice should lean lighter — regardless of how many days since each exercise was last practiced (spaced repetition) or its rating.

Two modelling approaches were considered:

1. **Stored load entity** — a daily or per-session record tracking intensity consumed, updated at Practice completion. Acts as the authoritative source for cross-session load.
2. **Derived metric** — calculated on demand from existing Execution records, using the `physicalIntensity` of each executed Exercise. No new table; the data is already there.

## Decision

Session Load is derived on demand from Execution history. No new table is introduced.

### Calculation

```
load_score = Σ exercise.physicalIntensity × decay(days_ago)
  where physicalIntensity is 0–5 (0 contributes nothing)
  and   decay: linear, 0 at windowDays (default 7, configurable in ScoringConfig)
```

The result is bucketed into three display tiers: **low** (0–30%), **moderate** (30–70%), **high** (70–100%) relative to a `maxSessionLoad` parameter in `ScoringConfig`.

### Influence on generation

The Selection Algorithm receives Session Load as an input signal. When load is in the **high** tier, the per-exercise penalty scales with `physicalIntensity` value (parameter: `highLoadPenaltyMultiplier` in `ScoringConfig`). Exercises with `physicalIntensity = 0` are always unaffected.

### Dashboard display

A compact indicator (low / moderate / high) on the dashboard makes the user aware of accumulated effort. No action is required; it is informational only.

## Alternatives considered

- **Stored load entity (per-day or per-session)** — rejected. It adds a table that must be kept in sync with Practice completions and is redundant given that Execution records already capture which exercises were done and when. Deriving the metric is cheaper and always consistent with actual history.
- **Rest day recommendation** — considered as an extension: when Session Load is high, suggest skipping practice or doing a `none`-only session. Deferred — the current scope covers influencing generation and displaying the indicator; explicit rest-day recommendations can be added later without model changes.
- **Per-muscle-group tracking** — rejected. Distinguishing fretting-hand vs picking-hand load requires tagging exercises at a granularity the user would not realistically maintain. `physicalIntensity` at the exercise level is the practical ceiling.

## Consequences

- No new database table.
- `ScoringConfig` gains: `sessionLoadWindowDays` (default 7), `maxSessionLoad`, `highLoadPenaltyMultiplier`.
- The Selection Algorithm use case queries recent Executions (within the window) to compute Session Load before scoring exercises.
- Dashboard gains a Session Load indicator component.
- `GET /practices/session-load` endpoint (or included in an existing dashboard endpoint) returns the current load tier and the raw score for display.
