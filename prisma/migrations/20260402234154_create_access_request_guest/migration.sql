-- CreateEnum
CREATE TYPE "AccessRequestType" AS ENUM ('VISITOR', 'SERVICE_PROVIDER', 'GUEST_LIST', 'REAL_ESTATE_AGENT');

-- CreateEnum
CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "AccessRequest" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "actionId" TEXT,
    "type" "AccessRequestType" NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "scheduledEndAt" TIMESTAMP(3),
    "allowReentry" BOOLEAN,
    "status" "AccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "situatorRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccessRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guest" (
    "id" TEXT NOT NULL,
    "accessRequestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "document" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Guest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AccessRequest_actionId_key" ON "AccessRequest"("actionId");

-- CreateIndex
CREATE INDEX "AccessRequest_tenantId_idx" ON "AccessRequest"("tenantId");

-- CreateIndex
CREATE INDEX "AccessRequest_residentId_idx" ON "AccessRequest"("residentId");

-- CreateIndex
CREATE INDEX "AccessRequest_tenantId_status_idx" ON "AccessRequest"("tenantId", "status");

-- CreateIndex
CREATE INDEX "AccessRequest_tenantId_scheduledAt_idx" ON "AccessRequest"("tenantId", "scheduledAt");

-- CreateIndex
CREATE INDEX "Guest_accessRequestId_idx" ON "Guest"("accessRequestId");
