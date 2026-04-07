// Enums
export enum SituatorPersonType {
  EMPLOYEE = 1,
  RESIDENT = 2,
  VISITOR = 3,
  SERVICE_PROVIDER = 4,
}

// RF-01 — Procedimentos do condomínio
export interface SituatorCondominiumProcedures {
  requiresVisitorDocument: boolean;
  requiresProviderDocument: boolean;
  allowsRemoteAuthorization: boolean;
  maxSimultaneousVisitors: number | null;
  customProcedures: string | null;
  serviceProviderAllowedHours: { start: string; end: string } | null;
  realEstateAgentAllowedHours: { start: string; end: string } | null;
}

// RF-02 — Registro de acesso
export interface RegisterAccessDTO {
  condominiumAccountId: string;
  eventCode: string;
  residentSituatorPersonId?: number;
  message: string;
  description?: string;
  priority?: 0 | 1 | 2 | 3;
}

export interface RegisterAccessResult {
  situatorRef: string;
}

// RF-03 — Sincronização de pessoa
export interface CreateSituatorPersonDTO {
  name: string;
  personType: SituatorPersonType;
  integrationId: string;
  active: boolean;
  accessPermission: boolean;
  phone?: string;
  email?: string;
  cpf?: string;
}

export interface SituatorPersonResult {
  situatorPersonId: number;
}

// ─── Webhook types ────────────────────────────────────────────────────────────

export enum SituatorAccessDirection {
  NONE = 0,
  ENTRY = 1,
  EXIT = 2,
}

export interface SituatorAccessEvent {
  type: 'access';
  dateTime: string;
  id: number;
  accountId: number;
  zoneId: number;
  serverId: number;
  doorId: number;
  personId?: number;
  vehicleId?: number;
  direction: SituatorAccessDirection;
  authorized: boolean;
  duress?: boolean;
  openingType?: number;
  visitorId?: number;
}

export interface SituatorOccurrenceEvent {
  type: 'occurrence';
  subtype: number;
  id: number;
  accountId: number;
  eventId: number;
  zoneId?: number;
  personId?: number;
  visitorId?: number;
}

export interface SituatorPersonEvent {
  type: 'person';
  subtype: number;
  accountId: number;
  personId: number;
}

export interface SituatorOtherEvent {
  type: 'scheduling' | 'visitorScheduling' | 'personUnit' | 'personCredencial' | 'unit' | 'zone' | 'vehicle' | 'personVehicle' | 'credential';
  subtype: number;
  accountId: number;
}

export type SituatorWebhookEvent =
  | SituatorAccessEvent
  | SituatorOccurrenceEvent
  | SituatorPersonEvent
  | SituatorOtherEvent;

export interface SituatorWebhookPayload {
  name: string;
  token: string;
  events: SituatorWebhookEvent[];
}