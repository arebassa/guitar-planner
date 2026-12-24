-- AlterTable
ALTER TABLE "Block" ADD COLUMN     "variationId" TEXT;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_variationId_fkey" FOREIGN KEY ("variationId") REFERENCES "Variation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
