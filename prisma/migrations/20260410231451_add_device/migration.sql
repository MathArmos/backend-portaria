-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('TAG', 'TAG_VEHICLE', 'GATE_CONTROL');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('REQUESTED', 'SEPARATING', 'SHIPPED', 'DELIVERED', 'ACTIVE', 'BLOCKED', 'LOST', 'RETURNED');

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "apartmentId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "serial" TEXT NOT NULL,
    "type" "DeviceType" NOT NULL,
    "status" "DeviceStatus" NOT NULL DEFAULT 'REQUESTED',
    "deliverySLADays" INTEGER NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL,
    "estimatedDeliveryAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Device_tenantId_idx" ON "Device"("tenantId");

-- CreateIndex
CREATE INDEX "Device_residentId_tenantId_idx" ON "Device"("residentId", "tenantId");

-- CreateIndex
CREATE INDEX "Device_condominiumId_tenantId_idx" ON "Device"("condominiumId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Device_serial_condominiumId_key" ON "Device"("serial", "condominiumId");
