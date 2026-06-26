-- CreateEnum
CREATE TYPE "AttachmentFileType" AS ENUM ('image', 'video', 'text');

-- CreateTable
CREATE TABLE "OccurrenceAttachment" (
    "id" TEXT NOT NULL,
    "occurrenceId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "fileType" "AttachmentFileType" NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OccurrenceAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OccurrenceAttachment_occurrenceId_idx" ON "OccurrenceAttachment"("occurrenceId");

-- AddForeignKey
ALTER TABLE "OccurrenceAttachment" ADD CONSTRAINT "OccurrenceAttachment_occurrenceId_fkey" FOREIGN KEY ("occurrenceId") REFERENCES "Occurrence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
