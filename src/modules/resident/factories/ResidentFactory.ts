import { PrismaResidentRepository } from '../repositories/prisma/PrismaResidentRepository';
import { prisma } from '../../../database/prisma';
import ResidentService from '../services/ResidentService';
import ResidentController from '../controllers/ResidentController';
import { apartmentRepository } from '../../apartment/factories/ApartmentFactory';

const residentRepository = new PrismaResidentRepository(prisma);
const residentService = new ResidentService(residentRepository, apartmentRepository);
const residentController = new ResidentController(residentService);

export { residentController, residentService, residentRepository };
