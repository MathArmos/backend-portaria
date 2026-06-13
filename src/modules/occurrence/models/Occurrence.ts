import { ActorRole } from '../../../shared/types/ActorRole';

export type OccurrenceType =
  | 'SOLICITACAO_CONTROLE'
  | 'SOLICITACAO_TAG_PEDESTRE'
  | 'PROBLEMA_CONTROLE'
  | 'PROBLEMA_TAG_VEICULAR'
  | 'SOLICITACAO_SINDICO'
  | 'ADMINISTRATIVO_INTERNO'
  | 'ADMINISTRATIVO_EXTERNO'
  | 'CHAMADO_TECNICO'
  | 'RECLAMACAO_BARULHO'
  | 'SOLICITACAO_IMAGEM'
  | 'BLOQUEIO_EXCLUSAO';

export interface ControlRequestMetadata {
  beneficiaryName: string;
  hasExistingDevice: boolean;
  blockExisting: boolean;
  vehicleModel: string;
  vehicleBrand: string;
  vehiclePlate: string;
  vehicleColor: string;
}

export interface PedestrianTagMetadata {
  beneficiaryName: string;
  hasExistingTag: boolean;
  blockExisting: boolean;
}

export type OccurrenceStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export type AttachmentFileType = 'image' | 'video' | 'text';

export interface OccurrenceAttachment {
  id: string;
  occurrenceId: string;
  url: string;
  fileType: AttachmentFileType;
  sizeBytes: number;
  createdAt: Date;
}

export interface OccurrenceResident {
  name: string;
  unit: string;
  condominium: { name: string };
}

export interface Occurrence {
  id: string;
  tenantId: string;
  condominiumId: string;
  residentId: string;
  type: OccurrenceType;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  status: OccurrenceStatus;
  createdBy: ActorRole;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  attachments?: OccurrenceAttachment[];
  resident?: OccurrenceResident;
}

export type CreateOccurrenceDTO = {
  tenantId: string;
  condominiumId: string;
  residentId: string;
  type: OccurrenceType;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  createdBy: ActorRole;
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
