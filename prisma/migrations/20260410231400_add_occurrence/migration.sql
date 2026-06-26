-- CreateEnum
CREATE TYPE "OccurrenceType" AS ENUM ('SOLICITACAO_TAG', 'INCIDENTE_SEGURANCA', 'SOLICITACAO_IMAGEM', 'BLOQUEIO_EXCLUSAO');

-- CreateEnum
CREATE TYPE "OccurrenceStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "OccurrenceCreatedBy" AS ENUM ('AGENT', 'OPERATOR', 'QUALITY');

-- CreateTable
CREATE TABLE "Occurrence" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "type" "OccurrenceType" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "OccurrenceStatus" NOT NULL DEFAULT 'OPEN',
    "createdBy" "OccurrenceCreatedBy" NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Occurrence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Occurrence_tenantId_idx" ON "Occurrence"("tenantId");

-- CreateIndex
CREATE INDEX "Occurrence_tenantId_status_idx" ON "Occurrence"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Occurrence_tenantId_type_idx" ON "Occurrence"("tenantId", "type");

-- CreateIndex
CREATE INDEX "Occurrence_residentId_tenantId_idx" ON "Occurrence"("residentId", "tenantId");

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
