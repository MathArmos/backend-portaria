import { mixed, number, object, string } from 'yup';
import { DeviceType } from '../../models/Device';

export const createDeviceSchema = object({
    condominiumId: string().uuid().required(),
    apartmentId: string().uuid().required(),
    residentId: string().uuid().required(),
    serial: string().required(),
    type: mixed<DeviceType>()
        .oneOf(['TAG', 'TAG_VEHICLE', 'GATE_CONTROL'])
        .required(),
    deliverySLADays: number().integer().min(1).required(),
}).noUnknown(true).strict();

export const updateDeviceSchema = object({
    status: mixed()
        .oneOf(['REQUESTED', 'SEPARATING', 'SHIPPED', 'DELIVERED', 'ACTIVE', 'BLOCKED', 'LOST', 'RETURNED'])
        .optional(),
    deliverySLADays: number().integer().min(1).optional(),
    estimatedDeliveryAt: string().optional(),
    residentId: string().uuid().optional(),
    apartmentId: string().uuid().optional(),
}).noUnknown(true).strict();
