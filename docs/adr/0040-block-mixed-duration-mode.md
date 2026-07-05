# ADR-0040 — Block mixed duration mode: percent and fixed

## Status

Accepted

## Context

Block duration was always expressed as a percentage of the total Practice duration (`durationPercent: Float`), and all Blocks in a Template were required to sum to exactly 100%. This works well when the user is happy distributing time proportionally, but it prevents precise control: a user who wants a specific warmup block to last exactly 5 minutes regardless of total session length cannot express that without manually recalculating all other percentages every time the total changes.

A second workflow also emerged: a user who doesn't know (or doesn't care about) the total session length but does know how long each exercise should last. In this case, the total duration is a derived value — the sum of the Blocks — not an upfront decision. Forcing an explicit total in this workflow adds friction without value.

The need is to allow per-Block choice between two duration modes without breaking the existing proportional model for Blocks that don't need precision, and to support both the duration-first and exercise-first authoring workflows.

## Decision

Each Block gains a `durationMode` field (`'percent' | 'fixed'`). Depending on the mode, exactly one of `durationPercent` or `durationSeconds` is populated; the other is null.

### Semantics

- **`percent` mode**: duration expressed as a fraction of the total Practice duration. `durationPercent` is set; `durationSeconds` is null.
- **`fixed` mode**: duration expressed as an exact number of seconds (`durationSeconds`). `durationPercent` is null.

Percentages are always relative to the **total** Practice duration (not the remaining time after fixed Blocks). The invariant that must hold at save time:

```
sum(durationSeconds_i / totalSeconds × 100  for fixed blocks)
+ sum(durationPercent_i                      for percent blocks)
= 100
```

The Practice generator computes each Block's actual seconds as:

- fixed: `block.durationSeconds`
- percent: `round(block.durationPercent / 100 × totalDurationSeconds)`

### Two authoring workflows

**Duration-first**: the user sets `totalDurationMinutes` explicitly. Both `percent` and `fixed` modes are available. The invariant `sum(all blocks as %) = 100` must hold at save time. The Practice generator divides time proportionally for `percent` blocks and uses the exact value for `fixed` blocks.

**Exercise-first**: the user leaves `totalDurationMinutes` unset in the UI. Only `fixed` mode is available — the `%` toggle is disabled. The effective total duration is derived at save time as `ceil(sum(durationSeconds) / 60)` and persisted as `totalDurationMinutes`. The Practice generator uses each block's exact `durationSeconds`.

### `totalDurationMinutes` nullability

`totalDurationMinutes` remains `Int` (non-nullable) in the database. The UI treats the field as optional during authoring. On save:

- If the user supplied a value → use it directly.
- If the user left it empty → compute `ceil(sum(fixedSeconds) / 60)` and persist that.

A Template with no explicit total and at least one `percent` Block is invalid and cannot be saved (the UI prevents this by disabling `%` mode when there is no total).

### Defaults and transitions

- New Blocks default to `durationMode: 'percent'` when a total is set; `durationMode: 'fixed'` when no total is set.
- Switching a Block from `percent → fixed`: default `durationSeconds = 120` (2 minutes).
- Switching a Block from `fixed → percent`: default `durationPercent = 0` (user must assign or use distribution buttons). Only available when a total is set.
- Clearing `totalDurationMinutes` after `percent` Blocks exist: auto-convert each `percent` Block to `fixed` using `round(durationPercent / 100 × previousTotalSeconds)`. No data is lost.

### All-fixed Templates

Valid when `sum(durationSeconds) > 0`. The 100% invariant does not apply. The percentage distribution buttons are hidden.

### Distribution buttons with mixed Blocks

Apply only to `percent` Blocks. They distribute the remaining percentage:

```
remaining% = 100 - sum(fixedSeconds / totalSeconds × 100  for fixed blocks)
```

If `totalDurationMinutes` changes after fixed Blocks are set, the remaining% changes and the validation may fail — the distribution buttons let the user rebalance without manual arithmetic.

### Database migration

```prisma
model Block {
  durationMode     String  @default("percent")  // 'percent' | 'fixed'
  durationPercent  Float?                        // set iff mode = 'percent'
  durationSeconds  Int?                          // set iff mode = 'fixed'
}
```

Existing rows migrated with `durationMode = 'percent'`; `durationSeconds` left null.

## Alternatives considered

**Always fixed**: Loses the proportional model entirely. Users who set a 60-min template and later change to 90 min would need to manually update every Block.

**Always percent, with helper to convert**: A read-only "= X min" label next to the % input. Rejected because it does not allow pinning a Block to an exact duration independently of the total.

**Make `totalDurationMinutes` nullable in the DB**: Simpler UI contract, but it would require nullable handling across the entire generation pipeline, reports, and stats queries. Keeping it non-nullable and deriving it on save is equivalent behaviour with zero backend complexity increase.

**Separate `fixedDurationSeconds` alongside `durationPercent`** (additive): A Block could have both set, with fixed duration acting as a floor. More flexible but semantically ambiguous — two sources of truth for the same slot. The exclusive-mode approach (exactly one is set) is unambiguous.

## Consequences

- Backend: one Prisma migration; use case logic for generation updated to branch on `durationMode`; save use case derives `totalDurationMinutes` when not supplied.
- Frontend: `BlockDraft` interface extended; block row gains a duration mode toggle (`%` / `pi pi-clock`); `%` toggle disabled when no total is set; derived total shown in real-time under the duration field; auto-conversion of `%` blocks on total clear; `totalPercent` computed accounts for fixed blocks; distribution buttons distribute `remainingPercent` instead of 100%.
- The `percentageOk` invariant checks `sum(all blocks as %) ≈ 100` only when a total is set; when no total, validation checks `allBlocksFixed && derivedTotalSeconds > 0`.
