-- CreateTable
CREATE TABLE "TriadDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scaleId" TEXT NOT NULL,
    "selectedDegrees" INTEGER[],
    "stringSets" JSONB NOT NULL,
    "inversionMode" TEXT NOT NULL DEFAULT 'fixed',
    "inversion" TEXT,
    "fretFrom" INTEGER NOT NULL DEFAULT 0,
    "fretTo" INTEGER NOT NULL DEFAULT 12,
    "advanceMode" TEXT NOT NULL DEFAULT 'bpm',
    "beatsPerChord" INTEGER NOT NULL DEFAULT 4,
    "source" TEXT NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TriadDrill_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "TriadDrill" ADD CONSTRAINT "TriadDrill_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "Scale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
