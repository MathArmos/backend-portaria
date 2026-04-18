import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../lib/config';
import logger from '../lib/logger';

export interface AuthenticatedRequest extends Request {
    tenantId: string;
    role: 'tenant' | 'operator' | 'quality' | 'super_admin';
    operatorId?: string;
}

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ message: 'Missing or invalid authorization header' });
        return;
    }

    const token = authHeader.slice(7);

    try {
        const payload = jwt.verify(token, config.jwtSecret) as {
            tenantId: string;
            role: 'tenant' | 'operator' | 'quality' | 'super_admin';
            operatorId?: string;
        };

        (req as AuthenticatedRequest).tenantId   = payload.tenantId;
        (req as AuthenticatedRequest).role       = payload.role;
        (req as AuthenticatedRequest).operatorId = payload.operatorId;

        next();
    } catch (err) {
        logger.warn({ event: 'jwt_failure', ip: req.ip }, 'JWT validation failed');
        res.status(401).json({ message: 'Invalid or expired token' });
        return;
    }
};
