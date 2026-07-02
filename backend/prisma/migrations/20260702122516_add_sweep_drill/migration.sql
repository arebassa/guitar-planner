-- CreateTable
CREATE TABLE "SweepDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "allowedNotes" JSONB NOT NULL,
    "strings" JSONB NOT NULL,
    "fretFrom" INTEGER NOT NULL DEFAULT 0,
    "fretTo" INTEGER NOT NULL DEFAULT 12,
    "timer" JSONB NOT NULL,
    "noteCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SweepDrill_pkey" PRIMARY KEY ("id")
);
