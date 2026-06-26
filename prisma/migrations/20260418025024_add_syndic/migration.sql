-- CreateEnum
CREATE TYPE "SyndicRole" AS ENUM ('SYNDIC', 'SUBSYNDIC', 'COUNCIL_MEMBER');

-- CreateTable
CREATE TABLE "Syndic" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "residentId" TEXT,
    "phoneNumber" TEXT NOT NULL,
    "role" "SyndicRole" NOT NULL,
    "mandateStart" TIMESTAMP(3) NOT NULL,
    "mandateEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Syndic_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Syndic_tenantId_idx" ON "Syndic"("tenantId");

-- CreateIndex
CREATE INDEX "Syndic_tenantId_phoneNumber_idx" ON "Syndic"("tenantId", "phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Syndic_tenantId_condominiumId_phoneNumber_key" ON "Syndic"("tenantId", "condominiumId", "phoneNumber");

-- AddForeignKey
ALTER TABLE "Syndic" ADD CONSTRAINT "Syndic_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Syndic" ADD CONSTRAINT "Syndic_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Syndic" ADD CONSTRAINT "Syndic_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE SET NULL ON UPDATE CASCADE;
