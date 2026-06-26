/*
  Warnings:

  - You are about to drop the column `unit` on the `Resident` table. All the data in the column will be lost.
  - Added the required column `apartmentId` to the `Resident` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ApartmentType" AS ENUM ('APARTMENT', 'HOUSE', 'COMMERCIAL');

-- AlterTable
ALTER TABLE "Device" ALTER COLUMN "residentId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Resident" DROP COLUMN "unit",
ADD COLUMN     "apartmentId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "Apartment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "block" TEXT,
    "floor" INTEGER,
    "type" "ApartmentType" NOT NULL DEFAULT 'APARTMENT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Apartment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Apartment_tenantId_idx" ON "Apartment"("tenantId");

-- CreateIndex
CREATE INDEX "Apartment_tenantId_condominiumId_idx" ON "Apartment"("tenantId", "condominiumId");

-- CreateIndex
CREATE UNIQUE INDEX "Apartment_condominiumId_identifier_key" ON "Apartment"("condominiumId", "identifier");

-- CreateIndex
CREATE INDEX "Resident_tenantId_apartmentId_idx" ON "Resident"("tenantId", "apartmentId");

-- AddForeignKey
ALTER TABLE "Apartment" ADD CONSTRAINT "Apartment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apartment" ADD CONSTRAINT "Apartment_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resident" ADD CONSTRAINT "Resident_apartmentId_fkey" FOREIGN KEY ("apartmentId") REFERENCES "Apartment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_apartmentId_fkey" FOREIGN KEY ("apartmentId") REFERENCES "Apartment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
