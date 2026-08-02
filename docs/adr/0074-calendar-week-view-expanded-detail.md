# Practice Calendar week view shows expanded practice detail, narrowing ADR-0057

ADR-0057 excluded `snapshotTemplateName` from the Practice Calendar's day-cell chips entirely, judging it clutter for "a view that's deliberately compact." That exclusion now applies to month view only. Week view renders exactly one row of 7 cells instead of up to 6, so the vertical space a chip can use without disturbing the rest of the page is no longer scarce — the original "deliberately compact" premise doesn't hold for week view the way it does for month view, which still needs to fit up to 6 rows in the same space.

In week view, each practice chip always shows: label (if set) → `snapshotTemplateName` → duration + exercise count (compact icon format, unchanged) → `overallRating` as `★ N/5` (only when the practice is completed/partially completed), with no adaptive truncation — issue #337's adaptive degradation (label > duration > exercise count, dropping fields as space is squeezed) still applies to month view, where cells stay small regardless of view mode. Month view is otherwise untouched by this change: same chip content, same "no template name" exclusion from ADR-0057.

A day with multiple scheduled practices lets the week's table row grow to fit every chip at full detail — no separate compact mode for busy days. This is plain `<table>` row-height behavior, not new logic: keeping every day in week view visually consistent (always full detail) was preferred over conditionally compacting only the cells that share a row with a busy day.

The existing hover/click popover (practice detail + start/resume/reschedule/regenerate/delete actions) is unchanged in both views, including its now-partial info redundancy with the week-view chip — kept as the one place action buttons live, not worth special-casing.

## Follow-up: per-category exercise breakdown, and full page width

Screenshot feedback after the initial redesign shipped showed two more problems worth resolving in
the same ADR, since both are refinements of the same still-unmerged week-view chip, not new
decisions: the week grid was scrolling horizontally on desktop with wasted space in the page's side
margins, and the chip's duration/count summary alone wasn't enough — the user wanted to see which
exercises a practice actually contained, not just how many.

**Full width.** The page was wrapping its content in the global `.page-content` class (`max-width:
1200px; margin: 0 auto`), the same cap most single-column pages use. That's the wrong precedent for
a 7-column grid: `exercises-page` already establishes that a page whose content is inherently wide
(a table/grid, not prose) should use the full viewport width instead. Calendar-page now uses a
page-local `.calendar-page-content` class replicating `.page-content`'s useful properties (flex
column, `24px` gap) minus the width cap. This incidentally also fixed the horizontal-scroll
symptom from the screenshot — the scrollbar was a real bug (`.calendar-grid-wrapper--week`'s
`overflow-x: auto` had leaked outside its intended `@media (max-width: 767px)` block and was
applying at every viewport width), fixed by correctly scoping it back to mobile only, independent
of the width-cap change.

**Exercise-level detail.** Two designs were tried and rejected before landing on the shipped one.
First, a single joined line per practice (`"6 Técnica · 4 Repertorio · 4 Calentamiento"`) plus a
capped list of exercise names ("+N más" beyond 5) — rejected because a category breakdown and an
exercise list answer different questions and conflating them into one truncated line under-served
both, and because the "+N más" cap defeated the actual goal (seeing every exercise, not a sample of
five). Second, one line per category and one line per exercise as a flat bullet list — closer, but
with practices carrying a dozen-plus exercises (a real case in the screenshot that prompted this
change), a flat always-expanded list made the chip taller than useful most of the time, for
practices the user wasn't currently inspecting.

The shipped design: exercises are grouped by `snapshotCategoryName` into a `chipCategoryGroups()`
list (name, count, exercise names — sorted by count descending), rendered as one row per category,
each collapsed by default behind a chevron toggle. Expanding a category reveals every exercise in
it as a bulleted line — no cap, since the count is now bounded by "one category's worth" rather
than "the whole practice's worth," which is small enough in practice not to need one. A category
with only one exercise is still worth collapsing by default — a practice's category _count_ is
useful at a glance without needing every category open. When a practice has more than one category,
an icon-only expand-all/collapse-all toggle sits next to the exercise-count metric (not on its own
line — screen space in the chip is worth conserving even after the width fix, and it reads
naturally as "acting on" the number right before it); a single-category practice omits the control
since the one category's own toggle already does the job.

This still respects the "no adaptive truncation, always full detail" premise from the original
decision above — nothing here truncates or drops fields under space pressure; collapsing is a
user-driven disclosure choice (defaulted collapsed for chip-height economy), not a
space-constrained fallback.
