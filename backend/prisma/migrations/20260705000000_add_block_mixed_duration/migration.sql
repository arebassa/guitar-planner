ALTER TABLE "Block" ADD COLUMN "durationMode" TEXT NOT NULL DEFAULT 'percent';
ALTER TABLE "Block" ADD COLUMN "durationSeconds" INTEGER;
ALTER TABLE "Block" ALTER COLUMN "durationPercent" DROP NOT NULL;
