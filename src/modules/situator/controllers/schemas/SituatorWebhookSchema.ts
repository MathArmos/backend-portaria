import * as yup from 'yup';

const KNOWN_EVENT_TYPES = [
  'access',
  'occurrence',
  'person',
  'scheduling',
  'visitorScheduling',
  'personUnit',
  'personCredencial',
  'unit',
  'zone',
  'vehicle',
  'personVehicle',
  'credential',
] as const;

const situatorEventBaseSchema = yup
  .object({
    type: yup.string().oneOf(KNOWN_EVENT_TYPES).required(),
    accountId: yup.number().required(),
  })
  .noUnknown(true, 'Unknown fields are not allowed');

export const situatorWebhookSchema = yup
  .object({
    name: yup.string().required(),
    token: yup.string().required(),
    events: yup
      .array()
      .of(situatorEventBaseSchema)
      .max(500, 'Payload exceeds maximum of 500 events per request')
      .required(),
  })
  .noUnknown(true, 'Unknown fields are not allowed');
