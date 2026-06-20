import { mixed, number, object, string } from 'yup';
import { DeviceType } from '../../models/Device';

export const createDeviceSchema = object({
  condominiumId: string().uuid().required(),
  apartmentId: string().uuid().required(),
  residentId: string().uuid().required(),
  serial: string().required(),
  type: mixed<DeviceType>().oneOf(['TAG', 'TAG_VEHICLE', 'GATE_CONTROL']).required(),
  deliverySLADays: number().integer().min(1).required(),
  beneficiaryName: string().max(100).optional().nullable(),
  vehicleModel: string().max(60).optional().nullable(),
  vehicleBrand: string().max(60).optional().nullable(),
  vehiclePlate: string().max(10).optional().nullable(),
  vehicleColor: string().max(30).optional().nullable(),
})
  .noUnknown(true)
  .strict();

export const updateDeviceSchema = object({
  status: mixed()
    .oneOf([
      'REQUESTED',
      'SEPARATING',
      'SHIPPED',
      'DELIVERED',
      'ACTIVE',
      'BLOCKED',
      'LOST',
      'RETURNED',
    ])
    .optional(),
  deliverySLADays: number().integer().min(1).optional(),
  estimatedDeliveryAt: string().optional(),
  residentId: string().uuid().optional(),
  apartmentId: string().optional(),
})
  .noUnknown(true)
  .strict();
