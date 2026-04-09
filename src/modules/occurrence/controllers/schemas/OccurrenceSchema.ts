import { mixed, object, string } from 'yup';
import { OccurrenceCreatedBy, OccurrenceStatus, OccurrenceType } from '../../models/Occurrence';

export const createOccurrenceSchema = object({
  tenantId: string().uuid().required(),
  condominiumId: string().uuid().required(),
  residentId: string().uuid().required(),
  type: mixed<OccurrenceType>()
    .oneOf(['SOLICITACAO_TAG', 'INCIDENTE_SEGURANCA', 'SOLICITACAO_IMAGEM', 'BLOQUEIO_EXCLUSAO'])
    .required(),
  reason: string().min(5).required(),
  createdBy: mixed<OccurrenceCreatedBy>()
    .oneOf(['AGENT', 'OPERATOR', 'QUALITY'])
    .required(),
});

export const updateOccurrenceSchema = object({
  status: mixed<OccurrenceStatus>()
    .oneOf(['OPEN', 'IN_PROGRESS', 'RESOLVED'])
    .optional(),
  reason: string().min(5).optional(),
  resolvedAt: string().optional(),
});
