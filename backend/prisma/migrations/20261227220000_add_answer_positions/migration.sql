-- AlterTable
ALTER TABLE "ExerciseAnswer" ADD COLUMN "positions" JSONB,
ALTER COLUMN "string" DROP NOT NULL,
ALTER COLUMN "fret" DROP NOT NULL;
