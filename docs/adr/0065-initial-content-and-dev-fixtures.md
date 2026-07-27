# Initial Content and Dev Fixtures: two seed tiers, traceable but unprotected

`backend/prisma/seed.ts` had grown into one 2680-line script mixing two very different concerns: a modest, curated starter set (Categories, a Chord library, a handful of Exercises per type, a couple of Practice Templates) and dev-scale bulk volume (400 combinatorially-generated StrummingPatterns, a full month of scheduled Practices pre-filling the calendar). Both ran identically against Development and Real Use (ADR-0043) via `docker compose ... --profile maintenance run --rm seed`, meaning a first-time Real Use setup would also get the calendar flooded with a month of fake Practices.

## Two tiers, not one script

**Initial Content** — modest, curated, runs against both Development and Real Use. Exists so a freshly created database is never empty and a new install can see the app's range of capabilities at a glance: some Categories, as complete a Chord/ChordFingering library as the `chords-db` source allows (all 12 roots × all 63 suffixes it provides, not the previous 47-name subset), a small sample of every other library entity (Scale/ScaleFingering/ScaleType, StrummingPattern, ChecklistTemplate, MetronomePreset, FretboardDrill, SweepDrill, DegreesDrill, SpiderwalkDrill, Book, ChordProgression), one Exercise per ExerciseType, and at least two Practice Templates — "Un ejercicio de cada" (one pinned Block per ExerciseType — already existed but had drifted stale, missing `looper`, and needs a `looper` example Exercise created for it) and a new "Un ejercicio de cada categoría" (one pinned Block per root Category, `pinned` mode so a specific example always appears rather than leaving it to the Selection Algorithm).

**Dev Fixtures** — bulk volume, runs only against Development. The 400 StrummingPatterns and the month of calendar-filling Practices move here. Development is already safe to reset per ADR-0043, so there's no need to keep this tier modest or to protect it in any way — it exists purely so a developer validating a new feature (pagination, bulk listing, calendar rendering) doesn't have to hand-craft data every time.

See CONTEXT.md's Initial Content / Dev Fixtures entries for the conceptual definitions.

## Traceable, not protected

The obvious next question once Initial Content exists is: how does it survive the developer revising `seed.ts` later without breaking whatever the user has since built on top of it (an Exercise referencing a seed Chord, a Practice Template built from a seed Category)? The tempting answer — mark seed-created rows, detect when the user edits one, and resync the untouched ones when the curated definition changes — was considered and rejected as solving a problem neither tier actually has:

- **Deletion is the real risk, not staleness**, and it's addressed at the source: `DeleteChord` and `DeleteChordFingering` had no reference guard at all (unlike `DeleteStrummingPattern`/`DeleteMetronomePreset`/`DeleteScaleType`, which already return 409 when something depends on them). Adding the same guard there means any Chord/ChordFingering in use — seed-created or not — simply can't be deleted out from under a reference, full stop. No marker needed to know when that matters.
- **The seed script becomes purely additive.** Every `seed*()` function used to guard on "does _any_ row already exist in this table" — meaning once seeded, adding a new definition to the array and re-running did nothing, the function returned at the first line. Each now checks existence per item by its natural key (name), so re-running after adding new definitions only inserts what's missing. It never updates or deletes a row that already exists, so there is no "did the user edit this" question to answer — the seed simply never touches existing rows, ever.

With both of those true, a resync mechanism has nothing left to protect against. A row created by the seed is, from the instant it's created, exactly as editable and deletable as anything the user makes by hand.

What remains is a `source: 'seed' | 'user'` column (default `'user'`) added to every table Initial Content touches (Category, Exercise, PracticeTemplate, Tip, StrummingPattern, ChecklistTemplate, MetronomePreset, Chord, ChordFingering, Scale, ScaleFingering, ScaleType, FretboardDrill, SweepDrill, SpiderwalkDrill, DegreesDrill, Book, ChordProgression) — `CatalogValue` excluded, since it's a separate, already-idempotent structural mechanism (ADR-0014), not user-creatable content. The seed script passes `source: 'seed'` explicitly on every row it creates; every other creation path in the app is untouched and gets the default. It is not exposed via any API or UI — pure internal traceability for the developer's own future reference, nothing more.

## Consequences

- Real Use no longer risks a calendar full of fake Practices on first setup.
- Both Development and Real Use are wiped and reseeded from scratch once this ships — no backfill migration for the `source` column, since starting clean makes every existing row's marker accurate by construction rather than inferred.
- If a curated Initial Content value later turns out to be wrong, fixing it means editing the already-created row directly (same as any user edit) or wiping and reseeding a Development instance to see the corrected definition — `seed.ts` itself will never propagate that fix to a row it already created.
