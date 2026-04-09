export type OccurrenceType =
  | 'SOLICITACAO_TAG'
  | 'INCIDENTE_SEGURANCA'
  | 'SOLICITACAO_IMAGEM'
  | 'BLOQUEIO_EXCLUSAO';

export type OccurrenceStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export type OccurrenceCreatedBy = 'AGENT' | 'OPERATOR' | 'QUALITY';

export type AttachmentFileType = 'image' | 'video' | 'text';

export interface OccurrenceAttachment {
  id: string;
  occurrenceId: string;
  url: string;
  fileType: AttachmentFileType;
  sizeBytes: number;
  createdAt: Date;
}

export interface Occurrence {
  id: string;
  tenantId: string;
  condominiumId: string;
  residentId: string;
  type: OccurrenceType;
  reason: string;
  status: OccurrenceStatus;
  createdBy: OccurrenceCreatedBy;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  attachments?: OccurrenceAttachment[];
}

export type CreateOccurrenceDTO = {
  tenantId: string;
  condominiumId: string;
  residentId: string;
  type: OccurrenceType;
  reason: string;
  createdBy: OccurrenceCreatedBy;
};

export type CreateOccurrenceRepositoryDTO = CreateOccurrenceDTO & {
  status: OccurrenceStatus;
};

export type UpdateOccurrenceDTO = Partial<Pick<Occurrence, 'status' | 'reason' | 'resolvedAt'>>;

export type CreateAttachmentDTO = {
  occurrenceId: string;
  url: string;
  fileType: AttachmentFileType;
  sizeBytes: number;
};
