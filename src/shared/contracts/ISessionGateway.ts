import type {
  Session,
  CreateSessionDTO,
  SessionStatus,
} from '../../modules/session/models/Session';

export interface ISessionGateway {
  findById(id: string, tenantId: string): Promise<Session>;
  findOpenByPhone(tenantId: string, phone: string): Promise<Session | null>;
  create(data: CreateSessionDTO): Promise<Session>;
  updateStatus(id: string, tenantId: string, status: SessionStatus): Promise<Session>;
}
