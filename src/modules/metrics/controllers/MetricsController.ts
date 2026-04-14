import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { MetricsPeriod } from '../models/MetricsDTOs';
import { metricsQuerySchema } from './schemas/MetricsSchema';
import MetricsService from '../services/MetricsService';

class MetricsController {

    constructor(private service: MetricsService) {}

    getSummary = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { period } = await metricsQuerySchema.validate(req.query, { abortEarly: false, stripUnknown: true });
            const { tenantId } = req as AuthenticatedRequest;
            const result = await this.service.getSummary(tenantId, period as MetricsPeriod);

            return res.status(200).json(result);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default MetricsController;
