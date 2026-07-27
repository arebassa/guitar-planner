-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "defaultMetronomePresetId" TEXT,
ADD COLUMN     "metronomeMuted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "metronomeVolume" INTEGER NOT NULL DEFAULT 70;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_defaultMetronomePresetId_fkey" FOREIGN KEY ("defaultMetronomePresetId") REFERENCES "MetronomePreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: point existing UserSettings rows at the seeded "Click básico"
-- preset (issue #449) so the metronome is never silent by default. A no-op
-- when that preset hasn't been seeded yet (fresh install, migrate-before-seed
-- ordering) — DatabaseSettingsAdapter.get()'s lazy-create path applies the
-- same lookup for any UserSettings row created after this migration runs.
UPDATE "UserSettings"
SET "defaultMetronomePresetId" = (SELECT id FROM "MetronomePreset" WHERE name = 'Click básico' LIMIT 1)
WHERE "defaultMetronomePresetId" IS NULL;
