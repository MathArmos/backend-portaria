-- CreateTable
CREATE TABLE "CondominiumRules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "requiresVisitorDocument" BOOLEAN NOT NULL DEFAULT false,
    "requiresProviderDocument" BOOLEAN NOT NULL DEFAULT true,
    "allowsRemoteAuthorization" BOOLEAN NOT NULL DEFAULT true,
    "maxSimultaneousVisitors" INTEGER,
    "customProcedures" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CondominiumRules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CondominiumRules_condominiumId_key" ON "CondominiumRules"("condominiumId");

-- CreateIndex
CREATE INDEX "CondominiumRules_tenantId_idx" ON "CondominiumRules"("tenantId");

-- AddForeignKey
ALTER TABLE "CondominiumRules" ADD CONSTRAINT "CondominiumRules_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CondominiumRules" ADD CONSTRAINT "CondominiumRules_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominium"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
