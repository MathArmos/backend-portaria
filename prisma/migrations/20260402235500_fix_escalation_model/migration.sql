-- CreateEnum
CREATE TYPE "EscalationReason" AS ENUM ('HIGH_FRUSTRATION', 'CRITICAL_SITUATION', 'OUT_OF_FLOW', 'FRAUD_SUSPICION', 'REQUIRES_APPROVAL');

-- AlterEnum
BEGIN;
CREATE TYPE "EscalationStatus_new" AS ENUM ('PENDING', 'IN_PROGRESS', 'RESOLVED');
ALTER TABLE "public"."Escalation" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Escalation" ALTER COLUMN "status" TYPE "EscalationStatus_new" USING ("status"::text::"EscalationStatus_new");
ALTER TYPE "EscalationStatus" RENAME TO "EscalationStatus_old";
ALTER TYPE "EscalationStatus_new" RENAME TO "EscalationStatus";
DROP TYPE "public"."EscalationStatus_old";
ALTER TABLE "Escalation" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- DropForeignKey
ALTER TABLE "Escalation" DROP CONSTRAINT "Escalation_condominiumId_fkey";

-- DropForeignKey
ALTER TABLE "Escalation" DROP CONSTRAINT "Escalation_residentId_fkey";

-- AlterTable
ALTER TABLE "Escalation" DROP COLUMN "condominiumId",
DROP COLUMN "residentId",
DROP COLUMN "trigger",
ADD COLUMN     "contextSummary" TEXT NOT NULL,
ADD COLUMN     "learning" TEXT,
DROP COLUMN "reason",
ADD COLUMN     "reason" "EscalationReason" NOT NULL;

-- DropEnum
DROP TYPE "EscalationTrigger";
