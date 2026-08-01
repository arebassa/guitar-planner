-- CreateTable
CREATE TABLE "TriadShape" (
    "id" TEXT NOT NULL,
    "quality" TEXT NOT NULL,
    "stringSet" TEXT NOT NULL,
    "inversion" TEXT NOT NULL,
    "notes" JSONB NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TriadShape_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TriadShape_quality_stringSet_inversion_key" ON "TriadShape"("quality", "stringSet", "inversion");
