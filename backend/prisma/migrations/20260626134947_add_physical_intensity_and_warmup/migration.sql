-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "isWarmup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "physicalIntensity" INTEGER NOT NULL DEFAULT 3;
