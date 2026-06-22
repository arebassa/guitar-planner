-- CreateTable
CREATE TABLE "ChordFingering" (
    "id" TEXT NOT NULL,
    "chordId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fingeringData" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChordFingering_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ChordFingering" ADD CONSTRAINT "ChordFingering_chordId_fkey" FOREIGN KEY ("chordId") REFERENCES "Chord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
