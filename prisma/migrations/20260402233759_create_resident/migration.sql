-- CreateTable
CREATE TABLE "Resident" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resident_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Resident_tenantId_idx" ON "Resident"("tenantId");

-- CreateIndex
CREATE INDEX "Resident_tenantId_phone_idx" ON "Resident"("tenantId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "Resident_tenantId_phone_key" ON "Resident"("tenantId", "phone");
