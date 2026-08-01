-- CreateTable
CREATE TABLE "TriadShapeDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roots" JSONB NOT NULL,
    "qualities" JSONB NOT NULL,
    "stringSets" JSONB NOT NULL,
    "inversions" JSONB NOT NULL,
    "fretFrom" INTEGER NOT NULL DEFAULT 0,
    "fretTo" INTEGER NOT NULL DEFAULT 12,
    "timer" JSONB NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TriadShapeDrill_pkey" PRIMARY KEY ("id")
);
