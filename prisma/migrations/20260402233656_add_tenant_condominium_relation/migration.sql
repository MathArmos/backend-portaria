-- AddForeignKey
ALTER TABLE "Condominium" ADD CONSTRAINT "Condominium_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
