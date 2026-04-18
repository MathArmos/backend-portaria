import { boolean, mixed, object, string } from 'yup';
import { OperatorRole } from '../../models/Operator';

export const createOperatorSchema = object({
    tenantId: string().uuid().required(),
    name: string().min(2).required(),
    email: string().email().required(),
    password: string().min(8).required(),
    phone: string().required(),
    role: mixed<OperatorRole>().oneOf(['OPERATOR', 'QUALITY']).optional(),
});

export const updateOperatorSchema = object({
    name: string().min(2).optional(),
    phone: string().optional(),
    active: boolean().optional(),
    role: mixed<OperatorRole>().oneOf(['OPERATOR', 'QUALITY']).optional(),
});
