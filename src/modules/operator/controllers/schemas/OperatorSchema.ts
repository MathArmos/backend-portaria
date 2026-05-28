import { boolean, mixed, object, string } from 'yup';
import { OperatorRole } from '../../models/Operator';

const complexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/;
const complexityMsg = 'Password must contain uppercase, lowercase, digit, and special char';

export const createOperatorSchema = object({
    tenantId: string().uuid().required(),
    name: string().min(2).required(),
    email: string().email().required(),
    password: string().min(12).max(72).matches(complexityRegex, complexityMsg).required(),
    phone: string().required(),
    role: mixed<OperatorRole>().oneOf(['OPERATOR', 'QUALITY']).optional(),
}).strict(true).noUnknown(true);

export const updateOperatorSchema = object({
    name: string().min(2).optional(),
    phone: string().optional(),
    active: boolean().optional(),
    role: mixed<OperatorRole>().oneOf(['OPERATOR', 'QUALITY']).optional(),
}).strict(true).noUnknown(true);

export const changePasswordSchema = object({
    currentPassword: string().required(),
    newPassword: string().min(12).max(72).matches(complexityRegex, complexityMsg).required(),
}).strict(true).noUnknown(true);
