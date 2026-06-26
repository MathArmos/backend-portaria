-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Operator" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
