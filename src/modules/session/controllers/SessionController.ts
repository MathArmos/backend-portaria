import { Request, Response } from 'express';
import SessionService from '../services/SessionService';
import { closeSessionSchema } from './schemas/SessionSchema';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import logger from '../../../lib/logger';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class SessionController {

    constructor(private service: SessionService) {}

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const sessions = await this.service.findAll(tenantId);

            return res.status(200).json(sessions);

        } catch (err: any) {

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in SessionController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const session = await this.service.findById(id, tenantId);

            return res.status(200).json(session);

        } catch (err: any) {

            if (err.message === 'Session not found.') {
                return res.status(404).json({ error: 'Session not found' });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in SessionController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    close = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            await closeSessionSchema.validate(req.body, { abortEarly: false, stripUnknown: false });
            const session = await this.service.close(id, tenantId);

            return res.status(200).json(session);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            if (err.message === 'Session not found.') {
                return res.status(404).json({ error: 'Session not found' });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in SessionController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }
}

export default SessionController;
