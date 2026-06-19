# Functional snapshot on practice generation

When a Practice is generated, each PlannedExercise stores a snapshot of the relevant data at that moment: exercise name, variation name, applied difficulty, target BPM, and success criterion text. This is deliberate denormalization.

**Why:** A Practice must remain stable after generation. If the user later edits an Exercise name, changes its difficulty, or modifies a Success Criterion, pending and historical Practices must reflect the data that was true when they were generated — not the current state of the Exercise. Without the snapshot, editing an Exercise would silently corrupt the meaning of past Practices and pending sessions.

**Consequence:** PlannedExercise rows carry both a foreign key to the live Exercise (for linking to history and statistics) and snapshot text/number fields (for display and execution integrity). The snapshot fields are the source of truth during execution; the FK is the source of truth for statistics and history queries.
