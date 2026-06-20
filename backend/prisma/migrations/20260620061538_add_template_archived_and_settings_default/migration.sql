-- AlterTable
ALTER TABLE "PracticeTemplate" ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "longRestEveryNExercises" INTEGER;

-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "defaultOptimalTemplateId" TEXT;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_defaultOptimalTemplateId_fkey" FOREIGN KEY ("defaultOptimalTemplateId") REFERENCES "PracticeTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
