import InMemoryDeviceRepository from '../repositories/in-memory/InMemoryDeviceRepository';
import DeviceService from '../services/DeviceService';
import DeviceController from '../controllers/DeviceController';

const deviceRepository = new InMemoryDeviceRepository();
const deviceService = new DeviceService(deviceRepository);
const deviceController = new DeviceController(deviceService);

export { deviceController, deviceService };
