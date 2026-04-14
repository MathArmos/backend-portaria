import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authenticate';

export const requireRole = (roles: string[]) => (req: Request, res: Response, next: NextFunction): void => {
    const role = (req as AuthenticatedRequest).role;

    if (!roles.includes(role)) {
        res.status(403).json({ message: 'Forbidden' });
        return;
    }

    next();
};
