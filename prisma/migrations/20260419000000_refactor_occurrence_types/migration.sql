-- AlterEnum
BEGIN;
CREATE TYPE "OccurrenceType_new" AS ENUM ('SOLICITACAO_CONTROLE', 'SOLICITACAO_TAG_PEDESTRE', 'PROBLEMA_CONTROLE', 'PROBLEMA_TAG_VEICULAR', 'SOLICITACAO_SINDICO', 'ADMINISTRATIVO_INTERNO', 'ADMINISTRATIVO_EXTERNO', 'CHAMADO_TECNICO', 'RECLAMACAO_BARULHO', 'SOLICITACAO_IMAGEM', 'BLOQUEIO_EXCLUSAO');
ALTER TABLE "Occurrence" ALTER COLUMN "type" TYPE "OccurrenceType_new" USING ("type"::text::"OccurrenceType_new");
ALTER TYPE "OccurrenceType" RENAME TO "OccurrenceType_old";
ALTER TYPE "OccurrenceType_new" RENAME TO "OccurrenceType";
DROP TYPE "public"."OccurrenceType_old";
COMMIT;

-- AlterTable
ALTER TABLE "Device" ADD COLUMN     "beneficiaryName" TEXT,
ADD COLUMN     "vehicleBrand" TEXT,
ADD COLUMN     "vehicleColor" TEXT,
ADD COLUMN     "vehicleModel" TEXT,
ADD COLUMN     "vehiclePlate" TEXT;

-- AlterTable
ALTER TABLE "Occurrence" ADD COLUMN     "metadata" JSONB,
ALTER COLUMN "reason" DROP NOT NULL;
