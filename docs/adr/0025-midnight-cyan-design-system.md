# ADR-0025 — Midnight Cyan design system (supersedes ADR-0016)

## Status

Accepted

## Context

ADR-0016 established a "Warm Acoustic" aesthetic: warm beige background (`#fdf7ef`), amber primary (`#c17d3c`), Georgia/serif brand font, light mode default. After implementation the look was considered insufficiently professional and visually inconsistent. A redesign was initiated.

The decision space was: keep warm light aesthetic and refine it, or move to a darker, more modern palette. A "Midnight Cyan" dark palette (inspired by a reference design) was evaluated.

## Decision

**Replace the Warm Acoustic aesthetic with Midnight Cyan.**

| Element        | Previous (ADR-0016)    | New                            |
| -------------- | ---------------------- | ------------------------------ |
| Default mode   | Light (warm off-white) | **Dark only** — no toggle      |
| Background     | `#fdf7ef`              | `#0A0C10` (near-black neutral) |
| Card/panel     | white                  | `#12151C`                      |
| Border         | `#e8ddd0`              | `#1E2530`                      |
| Hover          | `#faf3e8`              | `#181D28`                      |
| Primary color  | `#c17d3c` (amber)      | `#22D3EE` (cyan-400)           |
| Primary text   | dark                   | `#0A0C10`                      |
| Body text      | `#1a1a1a`              | `#F1F5F9` (slate-100)          |
| Secondary text | `#6c757d`              | `#94A3B8` (slate-400)          |
| Typography     | system-ui              | **Montserrat**                 |
| Success        | `#22c55e`              | `#4ADE80`                      |
| Warning        | `#f59e0b`              | `#FBBF24`                      |
| Danger         | `#ef4444`              | `#F87171`                      |
| Info           | `#3b82f6`              | `#60A5FA`                      |

**Dark only** — no light mode toggle. The palette is built around dark backgrounds; a coherent light variant would require a separate full palette definition. Light mode can be added later as an incremental improvement.

**Montserrat over Inter** — Montserrat is a geometric sans-serif that gives the app a stronger visual identity consistent with the dark palette. Inter remains the fallback in the font stack.

## Consequences

- `DESIGN.md` must be updated: theming section, color token table, typography section.
- `frontend/src/styles.css` tokens must be replaced with new values.
- The `ThemeService` dark/light toggle can be removed or simplified to dark-only.
- All scoped component styles using raw hex values from the old palette must be migrated to tokens.
- Montserrat must be loaded (Google Fonts or self-hosted). ~30KB Latin subset.
