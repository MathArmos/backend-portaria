-- CreateEnum
CREATE TYPE "VisitorPreregistrationType" AS ENUM ('VISITOR', 'SERVICE_PROVIDER');

-- CreateTable
CREATE TABLE "VisitorPreregistration" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "situatorPersonId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" "VisitorPreregistrationType" NOT NULL,
    "document" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitorPreregistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisitorPreregistration_tenantId_idx" ON "VisitorPreregistration"("tenantId");

-- CreateIndex
CREATE INDEX "VisitorPreregistration_residentId_idx" ON "VisitorPreregistration"("residentId");

-- CreateIndex
CREATE UNIQUE INDEX "VisitorPreregistration_tenantId_situatorPersonId_key" ON "VisitorPreregistration"("tenantId", "situatorPersonId");

-- AddForeignKey
ALTER TABLE "VisitorPreregistration" ADD CONSTRAINT "VisitorPreregistration_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitorPreregistration" ADD CONSTRAINT "VisitorPreregistration_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitorPreregistration" ADD CONSTRAINT "VisitorPreregistration_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
