/*
  Warnings:

  - You are about to drop the column `description` on the `Exercise` table. All the data in the column will be lost.
  - You are about to drop the column `snapshotSuccessCriterion` on the `PlannedExercise` table. All the data in the column will be lost.
  - You are about to drop the `SuccessCriterion` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "SuccessCriterion" DROP CONSTRAINT "SuccessCriterion_exerciseId_fkey";

-- DropForeignKey
ALTER TABLE "SuccessCriterion" DROP CONSTRAINT "SuccessCriterion_variationId_fkey";

-- AlterTable
ALTER TABLE "Exercise" DROP COLUMN "description",
ADD COLUMN     "successCriteria" JSONB;

-- AlterTable
ALTER TABLE "PlannedExercise" DROP COLUMN "snapshotSuccessCriterion",
ADD COLUMN     "snapshotSuccessCriteria" JSONB;

-- DropTable
DROP TABLE "SuccessCriterion";
