-- AlterTable
ALTER TABLE "Practice" ADD COLUMN     "snapshotTemplateName" TEXT;

-- DataMigration: one-time backfill for existing rows, which predate this
-- column and never had a generation-time snapshot to take (ADR-0057). Uses
-- each row's CURRENT template.name as a bootstrap substitute — every Practice
-- generated after this migration gets a true generation-time snapshot
-- instead. Rows with no templateId stay NULL (same conditional-render
-- convention already used for `label`).
UPDATE "Practice" p
SET "snapshotTemplateName" = t."name"
FROM "PracticeTemplate" t
WHERE p."templateId" = t."id"
  AND p."snapshotTemplateName" IS NULL;
