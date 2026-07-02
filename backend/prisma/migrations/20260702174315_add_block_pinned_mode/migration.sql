-- DropForeignKey
ALTER TABLE "Block" DROP CONSTRAINT "Block_categoryId_fkey";

-- AlterTable
ALTER TABLE "Block" ADD COLUMN     "exerciseId" TEXT,
ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'category',
ALTER COLUMN "categoryId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
