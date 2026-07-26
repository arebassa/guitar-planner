# Fully typed data model shared by `app-library-grid-card` and `app-library-row-card`

ADR-0059 unified the grid-mode card across all `/library/*` pages, but kept `title`/`metaLines` as typed inputs while leaving `[badges]` and `[actions]` as projected content (`<ng-content>`) — each page still wrote its own `p-tag`/`p-button` markup for those slots. That gap turned out to be exactly where drift crept back in: list-mode rows (never covered by ADR-0059, since it scoped to grid mode only) show the same copy-paste problem grid mode had — `library-strumming-patterns-page` and `library-chord-progressions-page`'s row actions were missing `severity="secondary"`, rendering their view/edit/duplicate icons in the primary cyan color instead of the muted gray every other page uses. Nothing in the component prevented this; it relied on each page remembering to type the right prop on every projected button.

**Every visual property — typography, size, color — is now owned by the component, not the page.** `app-library-grid-card` and `app-library-row-card` share one data model:

```ts
title: string
description: string | null
metaChips: { label: string; severity?: 'secondary' | 'info' | 'contrast' }[]
actions: CardAction[]   // { icon, ariaLabel, onClick, severity?: 'secondary' | 'danger', disabled?, tooltip? }
```

`app-library-row-card` additionally takes `leadingImageUrl?: string | null` (undefined = no leading column at all; null = placeholder icon; string = image) — `library-books-page`'s row is the only consumer with a cover thumbnail today, and its grid mode has never shown one. Adding it to `app-library-grid-card` too would be typed API surface with zero current callers, contrary to CLAUDE.md's "don't design for hypothetical future requirements." If a grid page ever needs a leading visual, it gets added then, against a real caller.

No `<ng-content>` remains in either component. A page can no longer render an inconsistent icon color, chip style, or truncation rule — there is no markup left for it to write. `severity` on a `metaChips` entry is optional: present renders a colored `p-tag`-equivalent pill (matching today's `p-tag` usage for root/quality/timer-mode/tags), absent renders plain muted text (matching today's plain `<span>` usage for difficulty stars, bar counts, key labels) — this single field replaces both `p-tag` and plain-`<span>` meta content without losing the distinction pages already relied on.

**`app-library-grid-card`'s `[badges]`/`[actions]` projected content and its `metaLines: string[]` input are retired in favor of this same model, even though it already shipped and was already visually verified.** Keeping two data shapes for what is conceptually the same "secondary info + actions" concern (one typed, one projected; one line-based, one chip-based) would mean two places to get the rendering right instead of one, and would leave the grid's `[actions]` slot exposed to the exact class of bug this ADR exists to close. The migration cost (touching the 10 grid-mode call sites again) was judged smaller than carrying that permanent inconsistency and residual risk forward.

**Two sibling components, not one with a `layout` input.** Grid and row differ enough in actual layout mechanics — grid's actions overlay `position: absolute` on hover with a fixed card height (ADR-0059's follow-up fix), row's actions sit inline in normal flow at a natural `min-height` — that a single component branching on layout would mix two CSS/template concerns with only their data shape in common. Each keeps a single reason to change; the data types (`CardAction`, `MetaChip`) are the only shared surface.

**`app-library-row-card` covers all 10 `app-library-grid-card` pages plus `library-scale-types-page`.** Scale types have no detail page, so they project only `edit`/`delete` through `actions` (no `view`, no `duplicate` — same category of domain exception as `Scale` omitting `duplicate` in ADR-0059) and `rowClick` navigates to edit instead of view, since edit is the only real navigation target that page has.

**Row height is `min-height`, not fixed.** Unlike the grid — arranged in a matrix where uneven card heights read as visual chaos across columns — a vertical list of rows with naturally varying height (e.g. `library-checklist-templates-page`'s description line) doesn't produce that same effect; forcing a fixed height would mean truncating content that today displays in full for no corresponding visual-coherence gain. `metaChips` are hidden below the `md` (768px) breakpoint on both components, standardizing a hide-on-mobile rule several row pages already applied ad hoc and others didn't.
