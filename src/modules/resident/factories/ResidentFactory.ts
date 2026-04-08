import { PrismaResidentRepository } from '../repositories/prisma/PrismaResidentRepository';
import { prisma } from '../../../database/prisma';
import ResidentService from "../services/ResidentService";
import ResidentController from "../controllers/ResidentController";

const residentRepository = new PrismaResidentRepository(prisma);
const residentService = new ResidentService(residentRepository);
const residentController = new ResidentController(residentService);

export { residentController, residentService };
