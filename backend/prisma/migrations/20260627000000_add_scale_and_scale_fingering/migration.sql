-- CreateTable
CREATE TABLE "Scale" (
    "id" TEXT NOT NULL,
    "root" TEXT NOT NULL,
    "scaleType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScaleFingering" (
    "id" TEXT NOT NULL,
    "scaleId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "startFret" INTEGER NOT NULL,
    "fretSpan" INTEGER NOT NULL DEFAULT 5,
    "positions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScaleFingering_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ScaleFingering" ADD CONSTRAINT "ScaleFingering_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "Scale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
