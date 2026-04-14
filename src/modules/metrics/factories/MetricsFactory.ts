import { prisma } from '../../../database/prisma';
import MetricsService from '../services/MetricsService';
import MetricsController from '../controllers/MetricsController';

const metricsService = new MetricsService(prisma);
const metricsController = new MetricsController(metricsService);

export { metricsController };
