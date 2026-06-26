-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('REGISTER_ACCESS', 'REGISTER_FREQUENT_VISITOR', 'OPEN_TICKET', 'ESCALATE_TO_OPERATOR', 'SEND_HSM_TEMPLATE');

-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('PENDING', 'EXECUTED', 'FAILED');

-- CreateTable
CREATE TABLE "Action" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "type" "ActionType" NOT NULL,
    "payload" JSONB NOT NULL,
    "result" JSONB,
    "status" "ActionStatus" NOT NULL DEFAULT 'PENDING',
    "executedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Action_pkey" PRIMARY KEY ("id")
);
