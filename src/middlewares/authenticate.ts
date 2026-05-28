import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../lib/config';
import logger from '../lib/logger';
import { tokenVersionLookup } from '../lib/tokenVersion';

export interface AuthenticatedRequest extends Request {
    tenantId: string;
    role: 'tenant' | 'operator' | 'quality' | 'super_admin';
    operatorId?: string;
}

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
            tokenVersion?: number;
        };

        const currentVersion = await tokenVersionLookup(payload);

        if (currentVersion === null) {
            logger.warn({ event: 'token_subject_not_found', role: payload.role, operatorId: payload.operatorId, tenantId: payload.tenantId });
            res.status(401).json({ error: 'Invalid token' });
            return;
        }

        if ((payload.tokenVersion ?? 0) !== currentVersion) {
            logger.warn({ event: 'token_version_mismatch', role: payload.role, operatorId: payload.operatorId, tenantId: payload.tenantId });
            res.status(401).json({ error: 'Token revoked' });
            return;
        }

        (req as AuthenticatedRequest).tenantId   = payload.tenantId;
        (req as AuthenticatedRequest).role       = payload.role;
        (req as AuthenticatedRequest).operatorId = payload.operatorId;

        next();
    } catch (err: any) {
        logger.warn({ event: 'jwt_failure', ip: req.ip, message: err.message });
        res.status(401).json({ message: 'Invalid or expired token' });
        return;
    }
};
