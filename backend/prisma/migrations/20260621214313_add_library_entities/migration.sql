-- CreateTable
CREATE TABLE "StrummingPattern" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timeSignature" TEXT NOT NULL,
    "subdivision" TEXT NOT NULL,
    "bars" INTEGER NOT NULL,
    "generationMode" TEXT NOT NULL,
    "pattern" JSONB NOT NULL,
    "randomConstraints" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StrummingPattern_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChordProgression" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chords" JSONB NOT NULL,
    "key" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChordProgression_pkey" PRIMARY KEY ("id")
);
