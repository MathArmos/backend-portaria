/*
  Warnings:

  - Made the column `residentId` on table `Escalation` required. This step will fail if there are existing NULL values in that column.
  - Made the column `escalationId` on table `Review` required. This step will fail if there are existing NULL values in that column.
  - Made the column `rating` on table `Review` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Condominium" ADD COLUMN     "personalityJson" JSONB;

-- AlterTable
ALTER TABLE "Escalation" ALTER COLUMN "residentId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Review" ALTER COLUMN "escalationId" SET NOT NULL,
ALTER COLUMN "rating" SET NOT NULL;
