import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authenticate';
import logger from '../lib/logger';

export const requireRole = (roles: string[]) => (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!roles.includes(authReq.role)) {

        logger.warn({
            event: 'rbac_denial',
            role: authReq.role,
            required: roles,
            path: req.path,
            method: req.method,
            tenantId: authReq.tenantId,
            operatorId: authReq.operatorId,
        });

        res.status(403).json({ message: 'Forbidden' });
        return;
    }

    next();
};
