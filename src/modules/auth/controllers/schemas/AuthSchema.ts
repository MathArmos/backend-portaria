import { object, string } from 'yup';

export const loginSchema = object({
    email: string().email().required(),
    password: string().min(6).max(72).required(),
}).noUnknown(true);

export const operatorLoginSchema = object({
    tenantId: string().uuid().required(),
    email:    string().email().required(),
    password: string().min(8).max(72).required(),
}).noUnknown(true);
