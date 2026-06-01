import { Request, Response } from 'express';
import { createSyndicSchema, updateSyndicSchema } from './schemas/SyndicSchema';
import SyndicService from '../services/SyndicService';
import { CreateSyndicDTO, UpdateSyndicDTO } from '../models/Syndic';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { AppError } from '../../../lib/errors/AppError';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class SyndicController {

    constructor(private service: SyndicService) {}

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createSyndicSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const data: CreateSyndicDTO = {
                tenantId,
                condominiumId: validated.condominiumId,
                residentId: validated.residentId ?? null,
                phoneNumber: validated.phoneNumber,
                role: validated.role!,
                mandateStart: new Date(validated.mandateStart),
                mandateEnd: validated.mandateEnd ? new Date(validated.mandateEnd) : null,
            };
            const syndic = await this.service.create(data);

            return res.status(201).json(syndic);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err instanceof AppError) {
                ErrorHandler.handle(err, res);
                return res;
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const syndic = await this.service.findById(id, tenantId);

            return res.status(200).json(syndic);
        } catch (err: any) {

            if (err.message === 'Syndic not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const syndics = await this.service.findAll(tenantId);

            return res.status(200).json(syndics);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const validated = await updateSyndicSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const data: UpdateSyndicDTO = {
                ...validated,
                mandateStart: validated.mandateStart ? new Date(validated.mandateStart) : undefined,
                mandateEnd: validated.mandateEnd ? new Date(validated.mandateEnd) : undefined,
            };
            const syndic = await this.service.update(id, tenantId, data);

            return res.status(200).json(syndic);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Syndic not found') {
                return res.status(404).json({ message: err.message });
            }

            if (err instanceof AppError) {
                ErrorHandler.handle(err, res);
                return res;
            }

            return res.status(500).json({ message: err.message });
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            await this.service.delete(id, tenantId);

            return res.status(204).send();
        } catch (err: any) {

            if (err.message === 'Syndic not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default SyndicController;
