import { object, string, boolean } from 'yup';

export const createTenantSchema = object({
    name: string().required(),
    document: string().required(),
    email: string().email().required(),
    slug: string().required(),
    password: string().min(6).required(),
    active: boolean().default(true),
});

export const updateTenantSchema = object({
    name: string().optional(),
    email: string().email().optional(),
    slug: string().optional(),
    active: boolean().optional(),
});