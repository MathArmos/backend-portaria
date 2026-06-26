-- Add situatorAccountId to Condominium
ALTER TABLE "Condominium" ADD COLUMN "situatorAccountId" TEXT;

-- Add faqContent to CondominiumRules
ALTER TABLE "CondominiumRules" ADD COLUMN "faq_content" TEXT;

-- Add EXPIRED to EscalationStatus enum
ALTER TYPE "EscalationStatus" ADD VALUE 'EXPIRED';

-- Add residentId to Escalation (nullable first to handle potential existing rows)
ALTER TABLE "Escalation" ADD COLUMN "residentId" TEXT;

-- CreateIndex for Escalation.residentId
CREATE INDEX "Escalation_residentId_idx" ON "Escalation"("residentId");

-- AddForeignKey for Escalation.residentId
ALTER TABLE "Escalation" ADD CONSTRAINT "Escalation_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Redesign Review: drop old FKs
ALTER TABLE "Review" DROP CONSTRAINT IF EXISTS "Review_tenantId_fkey";
ALTER TABLE "Review" DROP CONSTRAINT IF EXISTS "Review_residentId_fkey";
ALTER TABLE "Review" DROP CONSTRAINT IF EXISTS "Review_sessionId_fkey";

-- Redesign Review: drop old indexes
DROP INDEX IF EXISTS "Review_tenantId_idx";
DROP INDEX IF EXISTS "Review_sessionId_idx";

-- Redesign Review: drop old columns
ALTER TABLE "Review"
    DROP COLUMN IF EXISTS "tenantId",
    DROP COLUMN IF EXISTS "residentId",
    DROP COLUMN IF EXISTS "sessionId",
    DROP COLUMN IF EXISTS "score",
    DROP COLUMN IF EXISTS "collectedAt";

-- Redesign Review: add new columns
ALTER TABLE "Review" ADD COLUMN "escalationId" TEXT;
ALTER TABLE "Review" ADD COLUMN "rating" INTEGER;

-- Redesign Review: unique constraint on escalationId
CREATE UNIQUE INDEX "Review_escalationId_key" ON "Review"("escalationId");

-- Redesign Review: AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_escalationId_fkey" FOREIGN KEY ("escalationId") REFERENCES "Escalation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
