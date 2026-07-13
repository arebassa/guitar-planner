/*
  Warnings:

  - You are about to drop the column `repertoireStatusKey` on the `Exercise` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Exercise" DROP COLUMN "repertoireStatusKey",
ADD COLUMN     "pieceStatusKey" TEXT;
