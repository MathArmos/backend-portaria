import { PrismaApartmentRepository } from '../repositories/prisma/PrismaApartmentRepository';
import { prisma } from '../../../database/prisma';
import ApartmentService from '../services/ApartmentService';
import ApartmentController from '../controllers/ApartmentController';

const apartmentRepository = new PrismaApartmentRepository(prisma);
const apartmentService = new ApartmentService(apartmentRepository);
const apartmentController = new ApartmentController(apartmentService);

export { apartmentController, apartmentService, apartmentRepository };
