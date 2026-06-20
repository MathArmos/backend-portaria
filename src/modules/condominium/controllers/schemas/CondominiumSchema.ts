import { object, string, boolean, number, mixed } from 'yup';

export const createCondominiumSchema = object({
  name: string().required(),
  address: string().nullable().optional(),
  active: boolean().optional(),
})
  .strict(true)
  .noUnknown(true);

const personalityProfileSchema = object({
  agentName: string().required(),
  tone: mixed<'formal' | 'friendly' | 'casual'>()
    .oneOf(['formal', 'friendly', 'casual'])
    .required(),
  useEmojis: boolean().required(),
  typingSpeedCps: number().positive().required(),
  askBeforeAnswering: boolean().required(),
  maxMessagesPerResponse: number().min(2).max(5).required(),
})
  .strict(true)
  .noUnknown(true)
  .optional();

export const updateCondominiumSchema = object({
  name: string().optional(),
  address: string().nullable().optional(),
  active: boolean().optional(),
  personalityProfile: personalityProfileSchema,
})
  .strict(true)
  .noUnknown(true);
