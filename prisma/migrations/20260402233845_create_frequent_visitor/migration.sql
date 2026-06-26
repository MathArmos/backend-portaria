-- CreateTable
CREATE TABLE "FrequentVisitor" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "alias" TEXT,
    "phone" TEXT,
    "document" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FrequentVisitor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FrequentVisitor_tenantId_idx" ON "FrequentVisitor"("tenantId");

-- CreateIndex
CREATE INDEX "FrequentVisitor_residentId_idx" ON "FrequentVisitor"("residentId");
