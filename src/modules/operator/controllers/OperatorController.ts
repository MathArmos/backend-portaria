import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { CreateOperatorDTO, UpdateOperatorDTO } from '../models/Operator';
import { createOperatorSchema, updateOperatorSchema, changePasswordSchema } from './schemas/OperatorSchema';
import OperatorService from '../services/OperatorService';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';
import logger from '../../../lib/logger';

class OperatorController {

    constructor(private service: OperatorService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await createOperatorSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as CreateOperatorDTO;
            const operator = await this.service.create(data);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(201).json(publicOperator);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const operator = await this.service.findById(id, tenantId);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(200).json(publicOperator);
        } catch (err: any) {

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const operators = await this.service.findAll(tenantId);

            const publicOperators = operators.map(({ passwordHash, ...rest }) => rest);

            return res.status(200).json(publicOperators);
        } catch (err: any) {

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateOperatorSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as UpdateOperatorDTO;
            const operator = await this.service.update(id, tenantId, data);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(200).json(publicOperator);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;

            await this.service.delete(id, tenantId);

            return res.status(204).send();
        } catch (err: any) {

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    changePassword = async (req: Request, res: Response): Promise<Response> => {
        try {

            const authReq = req as AuthenticatedRequest;
            const { id: targetId } = req.params as { id: string };
            const isSelf = authReq.role === 'operator' || authReq.role === 'quality';
            const isTenantAdmin = authReq.role === 'tenant';

            if (!isSelf && !isTenantAdmin) {

                logger.warn({ event: 'change_password_forbidden', actorId: authReq.operatorId, targetId });

                return res.status(403).json({ error: 'Forbidden' });
            }

            if (isSelf && authReq.operatorId !== targetId) {

                logger.warn({ event: 'change_password_forbidden', actorId: authReq.operatorId, targetId });

                return res.status(403).json({ error: 'Forbidden' });
            }

            const data = await changePasswordSchema.validate(req.body, { abortEarly: false, stripUnknown: false });

            await this.service.changePassword(targetId, authReq.tenantId, data.currentPassword, data.newPassword);

            return res.status(204).send();
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            if (err.message === 'INVALID_CURRENT_PASSWORD') {
                return res.status(401).json({ error: 'Invalid current password' });
            }

            if (err.message === 'SAME_PASSWORD') {
                return res.status(400).json({ error: 'New password must differ from current' });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }
}

export default OperatorController;
