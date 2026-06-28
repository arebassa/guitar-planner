-- Fix scheduledDate values stored as UTC date of local midnight (CEST = UTC+2).
-- All existing practices were stored one day early because the frontend used
-- date.toISOString().split('T')[0] which gives the UTC date instead of the local date.
-- For CEST (UTC+2), midnight local time = 22:00 UTC the previous day, so the stored
-- date was always one day before the intended date. This migration corrects all existing rows.
UPDATE "Practice"
SET "scheduledDate" = "scheduledDate" + INTERVAL '1 day'
WHERE "scheduledDate" IS NOT NULL;
