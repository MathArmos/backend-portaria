import { InMemoryFrequentVisitorRepository } from '../repositories/in-memory/InMemoryFrequentVisitorRepository';
import FrequentVisitorService from '../services/FrequentVisitorService';

const frequentVisitorRepository = new InMemoryFrequentVisitorRepository();
const frequentVisitorService = new FrequentVisitorService(frequentVisitorRepository);

export { frequentVisitorService };
