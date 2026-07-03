-- CreateTable
CREATE TABLE "DegreesDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scaleId" TEXT NOT NULL,
    "selectedDegrees" INTEGER[],
    "sequenceLength" INTEGER NOT NULL DEFAULT 8,
    "advanceMode" TEXT NOT NULL DEFAULT 'bpm',
    "beatsPerChord" INTEGER NOT NULL DEFAULT 4,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DegreesDrill_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DegreesDrill" ADD CONSTRAINT "DegreesDrill_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "Scale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
