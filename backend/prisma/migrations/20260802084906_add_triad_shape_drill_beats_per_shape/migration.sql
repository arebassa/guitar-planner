-- AlterTable
ALTER TABLE "TriadShapeDrill" ADD COLUMN     "beatsPerShape" INTEGER NOT NULL DEFAULT 4;

-- Drop the timer-local bpm (issue #523) — metronome mode now drives its
-- BeatCursorService cursor from the Exercise's own bpm field, like every
-- other BPM-driven ExerciseType, not a drill-local value.
UPDATE "TriadShapeDrill"
SET "timer" = "timer" - 'bpm'
WHERE "timer"->>'mode' = 'metronome';
