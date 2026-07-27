-- Rename FretboardDrill.timer's silent auto-advance "metronome" mode to
-- "beat_pulse" (issue #448). It was never audible (a plain setInterval
-- pulsing a beatActive signal) — freeing "metronome" to mean only the real,
-- audible Metrónomo feature (ADR-0063).
UPDATE "FretboardDrill"
SET "timer" = jsonb_set("timer", '{mode}', '"beat_pulse"'::jsonb)
WHERE "timer"->>'mode' = 'metronome';
