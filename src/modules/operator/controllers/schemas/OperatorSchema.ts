import { boolean, object, string } from 'yup';

export const createOperatorSchema = object({
    tenantId: string().uuid().required(),
    name: string().min(2).required(),
    email: string().email().required(),
    password: string().min(8).required(),
    phone: string().required(),
});

export const updateOperatorSchema = object({
    name: string().min(2).optional(),
    phone: string().optional(),
    active: boolean().optional(),
});
