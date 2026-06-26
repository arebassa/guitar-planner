-- AlterTable
ALTER TABLE "PlannedExercise" ADD COLUMN     "snapshotExerciseType" TEXT,
ADD COLUMN     "snapshotPayload" JSONB;
