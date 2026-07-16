-- CreateTable
CREATE TABLE "SpiderwalkDrill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "defaultTechnique" TEXT NOT NULL,
    "steps" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpiderwalkDrill_pkey" PRIMARY KEY ("id")
);
