import { object, string, boolean } from 'yup';

export const createTenantSchema = object({
  name: string().required(),
  document: string().required(),
  email: string().email().lowercase().trim().required(),
  slug: string().required(),
  password: string()
    .min(12)
    .max(72)
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{12,72}$/,
      'Password must have 12-72 chars, uppercase, lowercase, digit and special character',
    )
    .required(),
  active: boolean().default(true),
})
  .strict(true)
  .noUnknown(true);

export const updateTenantSchema = object({
  name: string().optional(),
  email: string().email().lowercase().trim().optional(),
  slug: string().optional(),
  active: boolean().optional(),
})
  .strict(true)
  .noUnknown(true);

const complexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/;
const complexityMsg = 'Password must contain uppercase, lowercase, digit, and special char';

export const changePasswordSchema = object({
  currentPassword: string().required(),
  newPassword: string().min(12).max(72).matches(complexityRegex, complexityMsg).required(),
})
  .strict(true)
  .noUnknown(true);
