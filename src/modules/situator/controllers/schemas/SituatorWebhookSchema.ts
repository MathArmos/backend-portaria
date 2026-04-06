import * as yup from 'yup';

export const situatorWebhookSchema = yup.object({
  name: yup.string().required(),
  token: yup.string().required(),
  events: yup.array().required(),
});
