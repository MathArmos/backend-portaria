import { Response } from 'express';
import { ValidationError } from 'yup';
import logger from '../logger';
import { AppError } from './AppError';

export class ErrorHandler {

  static handle(err: unknown, res: Response): void {

    if (err instanceof ValidationError) {

      res.status(400).json({ error: err.message });

      return;
    }

    if (err instanceof AppError) {

      res.status(err.statusCode).json({ error: err.message });

      return;
    }

    logger.error({ err }, 'Unhandled error');

    res.status(500).json({ error: 'Internal server error' });
  }
}
