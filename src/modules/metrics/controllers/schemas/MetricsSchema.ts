import { object, string } from 'yup';

export const metricsQuerySchema = object({
  period: string().oneOf(['day', 'week']).required(),
})
  .strict(true)
  .noUnknown(true);
