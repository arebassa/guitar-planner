-- AlterTable
ALTER TABLE "Book" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "ChecklistTemplate" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "Chord" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "ChordFingering" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "ChordProgression" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "DegreesDrill" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "FretboardDrill" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "MetronomePreset" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "PracticeTemplate" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "Scale" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "ScaleFingering" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "ScaleType" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "SpiderwalkDrill" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "StrummingPattern" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "SweepDrill" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

-- AlterTable
ALTER TABLE "Tip" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';
