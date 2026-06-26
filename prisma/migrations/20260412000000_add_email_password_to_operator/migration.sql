-- Add email and passwordHash columns to Operator table
-- Using DEFAULT for backfill of existing rows, then dropping the defaults

ALTER TABLE "Operator" ADD COLUMN "email" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Operator" ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '';

-- Drop the temporary defaults (new rows must supply these values)
ALTER TABLE "Operator" ALTER COLUMN "email" DROP DEFAULT;
ALTER TABLE "Operator" ALTER COLUMN "passwordHash" DROP DEFAULT;

-- Add unique constraint on tenantId + email
CREATE UNIQUE INDEX "Operator_tenantId_email_key" ON "Operator"("tenantId", "email");
