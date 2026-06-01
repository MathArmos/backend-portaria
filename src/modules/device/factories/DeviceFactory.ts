import { PrismaDeviceRepository } from '../repositories/prisma/PrismaDeviceRepository';
import { prisma } from '../../../database/prisma';
import DeviceService from '../services/DeviceService';
import DeviceController from '../controllers/DeviceController';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';

const deviceRepository = new PrismaDeviceRepository(prisma);
const deviceService = new DeviceService(deviceRepository, tenantReferenceValidator);
const deviceController = new DeviceController(deviceService);

export { deviceController, deviceService, deviceRepository };
