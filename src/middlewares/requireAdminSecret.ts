import { Request, Response, NextFunction } from 'express';
import { config } from '../lib/config';

export const requireAdminSecret = (req: Request, res: Response, next: NextFunction): void => {
    const secret = req.headers['x-admin-secret'];

    if (!secret || secret !== config.adminSecret) {
        res.status(403).json({ message: 'Forbidden' });
        return;
    }

    next();
};
