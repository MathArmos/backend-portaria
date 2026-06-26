-- Rename enum OccurrenceCreatedBy to ActorRole (preserves Occurrence.createdBy data)
ALTER TYPE "OccurrenceCreatedBy" RENAME TO "ActorRole";
