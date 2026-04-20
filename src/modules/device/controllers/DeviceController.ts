import { Request, Response } from 'express';
import { createDeviceSchema, updateDeviceSchema } from './schemas/DeviceSchema';
import DeviceService from '../services/DeviceService';
import { CreateDeviceDTO, UpdateDeviceDTO } from '../models/Device';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';
import logger from '../../../lib/logger';

class DeviceController {

    constructor(private service: DeviceService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createDeviceSchema.validate(req.body, { abortEarly: false });
            const data = { ...validated, tenantId } as CreateDeviceDTO;
            const device = await this.service.create(data);

            return res.status(201).json(device);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Serial number already exists for this tenant.') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.findById(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const devices = await this.service.findAll(tenantId);

            return res.status(200).json(devices);
        } catch (err: any) {

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByResidentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { residentId } = req.params as { residentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const devices = await this.service.findByResidentId(residentId, tenantId);

            return res.status(200).json(devices);
        } catch (err: any) {

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByApartmentId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { apartmentId } = req.params as { apartmentId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const devices = await this.service.findByApartmentId(apartmentId, tenantId);

            return res.status(200).json(devices);
        } catch (err: any) {

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateDeviceSchema.validate(req.body, { abortEarly: false }) as UpdateDeviceDTO;
            const device = await this.service.update(id, tenantId, data);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    advanceStatus = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.advanceStatus(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message.startsWith('Cannot advance status from')) {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    activate = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.activate(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only DELIVERED devices can be activated') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    block = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.block(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only ACTIVE devices can be blocked') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    markLost = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.markLost(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only ACTIVE or BLOCKED devices can be marked as lost') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    markReturned = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const device = await this.service.markReturned(id, tenantId);

            return res.status(200).json(device);
        } catch (err: any) {

            if (err.message === 'Device not found') {
                logger.warn({ event: 'device_idor_miss', deviceId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Device not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            if (err.message === 'Only ACTIVE, BLOCKED or LOST devices can be marked as returned') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'device_unexpected_error', message: err.message }, 'Unexpected error in DeviceController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }
}

export default DeviceController;
