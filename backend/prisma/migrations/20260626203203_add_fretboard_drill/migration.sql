-- CreateTable
CREATE TABLE "FretboardDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fretFrom" INTEGER NOT NULL,
    "fretTo" INTEGER NOT NULL,
    "strings" JSONB NOT NULL,
    "allowedNotes" JSONB NOT NULL,
    "noteCount" INTEGER,
    "timer" JSONB NOT NULL,
    "answerMode" JSONB NOT NULL,
    "onWrongAnswer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FretboardDrill_pkey" PRIMARY KEY ("id")
);
