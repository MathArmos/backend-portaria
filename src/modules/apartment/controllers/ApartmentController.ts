import { Request, Response } from 'express';
import { createApartmentSchema, updateApartmentSchema } from './schemas/ApartmentSchema';
import ApartmentService from '../services/ApartmentService';
import { CreateApartmentDTO, UpdateApartmentDTO } from '../models/Apartment';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';
import logger from '../../../lib/logger';

class ApartmentController {

    constructor(private service: ApartmentService) {}

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createApartmentSchema.validate(req.body, { abortEarly: false });
            const data = { ...validated, tenantId } as CreateApartmentDTO;
            const apartment = await this.service.create(data);

            return res.status(201).json(apartment);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Apartment with this identifier already exists in the condominium') {
                return res.status(409).json({ message: err.message });
            }

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const apartment = await this.service.findById(id, tenantId);

            return res.status(200).json(apartment);
        } catch (err: any) {

            if (err.message === 'Apartment not found') {
                logger.warn({ event: 'apartment_idor_miss', apartmentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Apartment not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const includeInactive = req.query.includeInactive === 'true';
            const apartments = await this.service.findAll(tenantId, { includeInactive });

            return res.status(200).json(apartments);
        } catch (err: any) {

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    findByCondominiumId = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { condominiumId } = req.params as { condominiumId: string };
            const { tenantId } = req as AuthenticatedRequest;
            const includeInactive = req.query.includeInactive === 'true';
            const apartments = await this.service.findByCondominiumId(condominiumId, tenantId, { includeInactive });

            return res.status(200).json(apartments);
        } catch (err: any) {

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateApartmentSchema.validate(req.body, { abortEarly: false }) as UpdateApartmentDTO;
            const apartment = await this.service.update(id, tenantId, data);

            return res.status(200).json(apartment);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Apartment not found') {
                logger.warn({ event: 'apartment_idor_miss', apartmentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Apartment not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }

    softDelete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;

            await this.service.softDelete(id, tenantId);

            return res.status(204).send();
        } catch (err: any) {

            if (err.message === 'Apartment not found') {
                logger.warn({ event: 'apartment_idor_miss', apartmentId: req.params.id, tenantId: (req as AuthenticatedRequest).tenantId }, 'Apartment not found for tenant');

                return res.status(404).json({ message: err.message });
            }

            logger.warn({ event: 'apartment_unexpected_error', message: err.message }, 'Unexpected error in ApartmentController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }
}

export default ApartmentController;
