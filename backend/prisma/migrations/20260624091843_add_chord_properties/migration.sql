-- AlterTable
ALTER TABLE "Chord" ADD COLUMN     "difficulty" INTEGER,
ADD COLUMN     "quality" TEXT,
ADD COLUMN     "root" TEXT,
ADD COLUMN     "tags" TEXT[];
