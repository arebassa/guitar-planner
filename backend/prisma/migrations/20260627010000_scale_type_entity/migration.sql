-- CreateTable: ScaleType
CREATE TABLE "ScaleType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "intervals" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScaleType_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: ScaleType.name unique
CREATE UNIQUE INDEX "ScaleType_name_key" ON "ScaleType"("name");

-- Add scaleTypeId column to Scale (nullable initially)
ALTER TABLE "Scale" ADD COLUMN "scaleTypeId" TEXT;

-- Drop old unique constraint if any
-- (previous schema had no unique constraint on Scale)

-- Drop old scaleType string column after migration (done after FK setup)

-- We cannot drop scaleType and add FK in one step cleanly without data migration.
-- Since this is applied with --force-reset (dev), we do it in order:

-- Drop old scaleType column
ALTER TABLE "Scale" DROP COLUMN "scaleType";

-- Make scaleTypeId NOT NULL
ALTER TABLE "Scale" ALTER COLUMN "scaleTypeId" SET NOT NULL;

-- CreateIndex: Scale unique on [root, scaleTypeId]
CREATE UNIQUE INDEX "Scale_root_scaleTypeId_key" ON "Scale"("root", "scaleTypeId");

-- AddForeignKey
ALTER TABLE "Scale" ADD CONSTRAINT "Scale_scaleTypeId_fkey" FOREIGN KEY ("scaleTypeId") REFERENCES "ScaleType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
