import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { MetricsPeriod } from '../models/MetricsDTOs';
import { metricsQuerySchema } from './schemas/MetricsSchema';
import MetricsService from '../services/MetricsService';
import logger from '../../../lib/logger';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class MetricsController {

    constructor(private service: MetricsService) {}

    getSummary = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { period } = await metricsQuerySchema.validate(req.query, { abortEarly: false, stripUnknown: false });
            const { tenantId } = req as AuthenticatedRequest;
            const result = await this.service.getSummary(tenantId, period as MetricsPeriod);

            return res.status(200).json(result);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            logger.warn({ event: 'metrics_unexpected_error', message: err.message }, 'Unexpected error in MetricsController');

            ErrorHandler.handle(err, res);

            return res;
        }
    }
}

export default MetricsController;
