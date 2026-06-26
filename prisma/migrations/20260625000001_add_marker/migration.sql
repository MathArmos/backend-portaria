-- CreateTable
CREATE TABLE "Marker" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Marker_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Marker_tenantId_idx" ON "Marker"("tenantId");

-- CreateIndex
CREATE INDEX "Marker_expiresAt_idx" ON "Marker"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Marker_tenantId_key_key" ON "Marker"("tenantId", "key");

-- AddForeignKey
ALTER TABLE "Marker" ADD CONSTRAINT "Marker_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
