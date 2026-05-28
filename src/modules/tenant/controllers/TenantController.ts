import { Request, Response } from "express";
import TenantService from "../services/TenantService";
import { createTenantSchema, updateTenantSchema, changePasswordSchema } from "./schemas/TenantSchema";
import type { CreateTenantInput } from "../services/TenantService";
import { UpdateTenantDTO } from "../models/Tenant";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";
import logger from "../../../lib/logger";
import { ErrorHandler } from "../../../lib/errors/ErrorHandler";


class TenantController {

    constructor(private service: TenantService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await createTenantSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as CreateTenantInput;
            const tenant = await this.service.create(data);

            return res.status(201).json(tenant);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in TenantController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const authReq = req as AuthenticatedRequest;

            if (authReq.role !== 'super_admin' && authReq.tenantId !== id) {
                logger.warn({ event: 'idor_attempt', requesterId: authReq.tenantId, targetId: id }, 'IDOR attempt on tenant');
                return res.status(404).json({ error: 'Tenant not found' });
            }

            const tenant = await this.service.findById(id);

            return res.status(200).json(tenant);

        } catch (err: any) {

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in TenantController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const authReq = req as AuthenticatedRequest;

            if (authReq.role !== 'super_admin' && authReq.tenantId !== id) {
                logger.warn({ event: 'idor_attempt', requesterId: authReq.tenantId, targetId: id }, 'IDOR attempt on tenant');
                return res.status(404).json({ error: 'Tenant not found' });
            }

            const data = await updateTenantSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as UpdateTenantDTO;
            const tenant = await this.service.update(id, data);

            return res.status(200).json(tenant);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in TenantController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const authReq = req as AuthenticatedRequest;

            if (authReq.role !== 'super_admin' && authReq.tenantId !== id) {
                logger.warn({ event: 'idor_attempt', requesterId: authReq.tenantId, targetId: id }, 'IDOR attempt on tenant');
                return res.status(404).json({ error: 'Tenant not found' });
            }

            await this.service.delete(id);

            return res.status(204).send();

        } catch (err: any) {

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in TenantController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }

    changePassword = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const authReq = req as AuthenticatedRequest;


            if (authReq.role !== 'tenant' || authReq.tenantId !== id) {

                logger.warn({ event: 'change_password_forbidden', requesterId: authReq.tenantId, targetId: id });

                return res.status(403).json({ error: 'Forbidden' });
            }

            const data = await changePasswordSchema.validate(req.body, { abortEarly: false, stripUnknown: false });

            await this.service.changePassword(id, data.currentPassword, data.newPassword);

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

            logger.warn({ event: 'unexpected_error', message: err.message }, 'Unexpected error in TenantController');
            ErrorHandler.handle(err, res);
            return res;
        }
    }
}

export default TenantController;
