-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "metronomePresetId" TEXT;

-- AlterTable
ALTER TABLE "PlannedExercise" ADD COLUMN     "snapshotMetronomePresetId" TEXT,
ADD COLUMN     "snapshotVariationMetronomePresetId" TEXT;

-- AlterTable
ALTER TABLE "Variation" ADD COLUMN     "metronomePresetId" TEXT;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_metronomePresetId_fkey" FOREIGN KEY ("metronomePresetId") REFERENCES "MetronomePreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variation" ADD CONSTRAINT "Variation_metronomePresetId_fkey" FOREIGN KEY ("metronomePresetId") REFERENCES "MetronomePreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
