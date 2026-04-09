import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../lib/config';

export interface AuthenticatedRequest extends Request {
    tenantId: string;
}

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ message: 'Missing or invalid authorization header' });
        return;
    }

    const token = authHeader.slice(7);

    try {
        const payload = jwt.verify(token, config.jwtSecret) as { tenantId: string };
        (req as AuthenticatedRequest).tenantId = payload.tenantId;
        next();
    } catch {
        res.status(401).json({ message: 'Invalid or expired token' });
    }
};
