-- CreateEnum
CREATE TYPE "OperatorRole" AS ENUM ('OPERATOR', 'QUALITY');

-- AlterTable
ALTER TABLE "Operator" ADD COLUMN     "role" "OperatorRole" NOT NULL DEFAULT 'OPERATOR';
