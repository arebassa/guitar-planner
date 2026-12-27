-- CreateTable
CREATE TABLE "ExerciseAnswer" (
    "id" TEXT NOT NULL,
    "plannedExerciseId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "questionNumber" INTEGER NOT NULL,
    "string" INTEGER NOT NULL,
    "fret" INTEGER NOT NULL,
    "expectedNote" TEXT NOT NULL,
    "answerNote" TEXT,
    "outcome" TEXT NOT NULL,
    "responseTimeMs" INTEGER,
    "limitMs" INTEGER,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExerciseAnswer_plannedExerciseId_idx" ON "ExerciseAnswer"("plannedExerciseId");

-- CreateIndex
CREATE INDEX "ExerciseAnswer_answeredAt_idx" ON "ExerciseAnswer"("answeredAt");

-- AddForeignKey
ALTER TABLE "ExerciseAnswer" ADD CONSTRAINT "ExerciseAnswer_plannedExerciseId_fkey" FOREIGN KEY ("plannedExerciseId") REFERENCES "PlannedExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
