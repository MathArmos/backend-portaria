import { mixed, number, object, string } from 'yup';
import { OccurrenceStatus, OccurrenceType } from '../../models/Occurrence';
import { ActorRole } from '../../../../shared/types/ActorRole';

export const createOccurrenceSchema = object({
  condominiumId: string().uuid().required(),
  residentId: string().uuid().required(),
  type: mixed<OccurrenceType>()
    .oneOf([
      'SOLICITACAO_CONTROLE',
      'SOLICITACAO_TAG_PEDESTRE',
      'PROBLEMA_CONTROLE',
      'PROBLEMA_TAG_VEICULAR',
      'SOLICITACAO_SINDICO',
      'ADMINISTRATIVO_INTERNO',
      'ADMINISTRATIVO_EXTERNO',
      'CHAMADO_TECNICO',
      'RECLAMACAO_BARULHO',
      'SOLICITACAO_IMAGEM',
      'BLOQUEIO_EXCLUSAO',
    ])
    .required(),
  reason: string().min(5).optional().nullable(),
  metadata: object().optional().nullable(),
  createdBy: mixed<ActorRole>()
    .oneOf(['AGENT', 'OPERATOR', 'QUALITY'])
    .required(),
}).noUnknown(true);

export const updateOccurrenceSchema = object({
  status: mixed<OccurrenceStatus>()
    .oneOf(['OPEN', 'IN_PROGRESS', 'RESOLVED'])
    .optional(),
  reason: string().min(5).optional(),
  resolvedAt: string().optional(),
}).noUnknown(true);

export const executeBlockSchema = object({
  situatorPersonId: number().integer().positive().required(),
}).noUnknown(true);
