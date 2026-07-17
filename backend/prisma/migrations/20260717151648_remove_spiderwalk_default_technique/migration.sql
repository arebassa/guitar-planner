-- Remove SpiderwalkDrill.defaultTechnique (ADR-0050 decision 4): every Step
-- now carries its own explicit technique, so the drill-level default/fallback
-- is no longer needed. No backfill — existing rows are disposable (dev/test
-- data only, per the issue's decision).
ALTER TABLE "SpiderwalkDrill" DROP COLUMN "defaultTechnique";
