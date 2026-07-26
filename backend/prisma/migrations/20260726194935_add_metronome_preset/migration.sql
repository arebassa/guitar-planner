-- CreateTable
CREATE TABLE "MetronomePreset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "timeSignature" TEXT NOT NULL,
    "beats" JSONB NOT NULL,
    "rampEnabled" BOOLEAN NOT NULL DEFAULT false,
    "rampMode" TEXT,
    "rampOffsetBpm" INTEGER,
    "startBpm" INTEGER,
    "maxBpm" INTEGER,
    "rampTrigger" TEXT,
    "rampInterval" INTEGER,
    "rampIncrementBpm" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetronomePreset_pkey" PRIMARY KEY ("id")
);
