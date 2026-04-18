import { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { loginSchema, operatorLoginSchema } from './schemas/AuthSchema';
import AuthService from '../services/AuthService';
import { LoginDTO, OperatorLoginDTO } from '../models/Auth';
import logger from '../../../lib/logger';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

function emailHash(email: string): string {
  return createHash('sha256').update(email).digest('hex').slice(0, 16);
}

class AuthController {

    constructor(private service: AuthService) { }

    login = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await loginSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as LoginDTO;
            const result = await this.service.login(data);

            logger.info({ event: 'auth_success', ip: req.ip, tenantId: (result as any).tenantId ?? undefined }, 'Authentication success');

            return res.status(200).json(result);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Invalid credentials') {
                logger.warn({ event: 'auth_failure', ip: req.ip, emailHash: emailHash(req.body?.email ?? '') }, 'Authentication failure');
                return res.status(401).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    }

    loginOperator = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await operatorLoginSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as OperatorLoginDTO;
            const result = await this.service.loginOperator(data);

            logger.info({ event: 'auth_success', ip: req.ip, operatorId: (result as any).operatorId ?? undefined }, 'Authentication success');

            return res.status(200).json(result);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Invalid credentials') {
                logger.warn({ event: 'auth_failure', ip: req.ip, emailHash: emailHash(req.body?.email ?? '') }, 'Authentication failure');
                return res.status(401).json({ message: err.message });
            }

            ErrorHandler.handle(err, res);
            return res;
        }
    };
}

export default AuthController;
