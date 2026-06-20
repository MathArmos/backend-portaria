// Meta Cloud API — WhatsApp webhook payload types

export interface MetaWebhookPayload {
  object: string; // 'whatsapp_business_account'
  entry: MetaWebhookEntry[];
}

export interface MetaWebhookEntry {
  id: string;
  changes: MetaWebhookChange[];
}

export interface MetaWebhookChange {
  field: string; // 'messages'
  value: MetaWebhookChangeValue;
}

export interface MetaWebhookChangeValue {
  messaging_product: string;
  metadata: MetaMetadata;
  contacts?: MetaContact[];
  messages?: MetaMessage[];
  statuses?: MetaStatus[];
}

export interface MetaMetadata {
  display_phone_number: string;
  phone_number_id: string;
}

export interface MetaContact {
  profile: { name: string };
  wa_id: string;
}

export type MetaMessageType =
  | 'text'
  | 'image'
  | 'audio'
  | 'document'
  | 'interactive'
  | 'button'
  | 'sticker'
  | 'reaction';

export interface MetaMessage {
  from: string;
  id: string;
  timestamp: string;
  type: MetaMessageType;
  text?: { body: string };
  image?: { caption?: string; mime_type: string; sha256: string; id: string };
  audio?: { mime_type: string; sha256: string; id: string; voice: boolean };
  document?: { caption?: string; filename: string; mime_type: string; sha256: string; id: string };
  interactive?: { type: string; [key: string]: unknown };
  button?: { payload: string; text: string };
}

export interface MetaStatus {
  id: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
  recipient_id: string;
}
