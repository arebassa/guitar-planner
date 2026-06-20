# ADR-0016: UI Look & Feel — "Warm Acoustic" aesthetic

## Status

Accepted

## Context

A three-variant UI prototype was built to evaluate the overall look & feel of the application before starting real implementation. The question: _What should the app feel like?_

- **A — Studio Dark**: Left sidebar (240px), dark background (#0f0f0f), indigo/violet primary (#818cf8), DESIGN.md-faithful.
- **B — Warm Acoustic**: Top horizontal nav, warm background (#fdf7ef), amber/wood primary (#c17d3c), serif brand font, light mode default.
- **C — Focus Terminal**: Icon-only rail (56px), dark background (#0a0a0a), green (#4ade80) accent, monospace, dense data display.

## Decision

**Variant B — "Warm Acoustic"** is the chosen aesthetic.

Key characteristics to carry into the real implementation:

| Element        | Decision                                                                      |
| -------------- | ----------------------------------------------------------------------------- |
| Navigation     | Top horizontal bar with section tabs (not sidebar)                            |
| Default mode   | **Light mode** (warm, acoustic feel) — dark mode remains available via toggle |
| Background     | `#fdf7ef` (warm off-white)                                                    |
| Header         | `#2c1505` (dark espresso) with `#f5e6d3` text                                 |
| Primary color  | `#c17d3c` (amber/wood) — replaces indigo from DESIGN.md                       |
| Card style     | White cards, warm borders (`#e8ddd0`), 12px border-radius                     |
| Typography     | Georgia/serif for brand name; system-ui for all body text                     |
| Layout         | Centered, max-width 960px, single-column on mobile, 2-col grid on desktop     |
| Practice cards | Show exercise chips inline                                                    |
| Goal widget    | Ring/donut progress (not linear bar)                                          |

## Consequences

- `DESIGN.md` must be updated to reflect the new color tokens, navigation pattern, and light-mode default.
- The `--primary-color` token changes from `#6366f1 / #818cf8` (indigo) to `#c17d3c / #d4924e` (amber).
- The sidebar navigation described in DESIGN.md is replaced by a top nav bar.
- Prototype files (`app-layout-variant-*.component.ts`, `app-layout.prototype.ts`) can be deleted once DESIGN.md is updated and implementation begins.
