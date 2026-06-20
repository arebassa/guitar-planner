-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "payload" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "url" TEXT,
ALTER COLUMN "type" SET DEFAULT 'free';

-- AlterTable
ALTER TABLE "Variation" ADD COLUMN     "payload" JSONB NOT NULL DEFAULT '{}';

-- DataMigration: migrate existing exercises to free type with version payload
UPDATE "Exercise" SET "type" = 'free', "payload" = '{"version": 1}' WHERE "type" = 'general';
UPDATE "Exercise" SET "payload" = '{"version": 1}' WHERE "payload" = '{}';
