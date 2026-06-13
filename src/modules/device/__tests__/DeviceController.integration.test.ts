import DeviceController from '../controllers/DeviceController';
import DeviceService from '../services/DeviceService';
import InMemoryDeviceRepository from '../repositories/in-memory/InMemoryDeviceRepository';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
    ErrorHandler: { handle: jest.fn() },
}));

const TENANT = 'tenant-a';

const VALID_BODY = {
    condominiumId:   '550e8400-e29b-41d4-a716-446655440001',
    apartmentId:     '550e8400-e29b-41d4-a716-446655440002',
    residentId:      '550e8400-e29b-41d4-a716-446655440003',
    serial:          'SN-001',
    type:            'TAG' as const,
    deliverySLADays: 3,
};

const mockResponse = () => {

    const res: any = {};

    res.status = jest.fn().mockReturnValue(res);
    res.json   = jest.fn().mockReturnValue(res);
    res.send   = jest.fn().mockReturnValue(res);

    return res;
};

const noopValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };

function makeController() {

    const repo       = new InMemoryDeviceRepository();
    const service    = new DeviceService(repo, noopValidator as any);
    const controller = new DeviceController(service);

    return { controller, repo, service };
}

describe('POST / (create)', () => {

    let controller: DeviceController;

    beforeEach(() => {

        ({ controller } = makeController());
    });

    it('1. body válido → 201 com device status REQUESTED', async () => {

        const req: any = { body: VALID_BODY, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'REQUESTED' }));
    });

    it('2. body sem condominiumId → 400 com message', async () => {

        const { condominiumId: _, ...body } = VALID_BODY;
        const req: any = { body, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
    });

    it('3. body com type INVALIDO → 400 com message', async () => {

        const req: any = { body: { ...VALID_BODY, type: 'INVALIDO' }, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
    });

    it('4. serial duplicado no mesmo tenant → 409 com message', async () => {

        const req: any = { body: VALID_BODY, params: {}, tenantId: TENANT };

        await controller.create(req, mockResponse());
        const res = mockResponse();
        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Serial number already exists for this tenant.' });
    });
});

describe('GET /:id (findById)', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let repo: InMemoryDeviceRepository;

    beforeEach(() => {

        ({ controller, service, repo } = makeController());
    });

    it('5. id existente do mesmo tenant → 200 com device', async () => {

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });
        const req: any = { params: { id: created.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: created.id }));
    });

    it('6. id inexistente → 404 com message', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: 'Device not found' });
    });

    it('7. device de outro tenant inserido direto no repo → 404 (IDOR)', async () => {

        const otherDevice = await service.create({ ...VALID_BODY, tenantId: 'tenant-b' });
        const req: any = { params: { id: otherDevice.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: 'Device not found' });
    });
});

describe('GET / (findAll)', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let repo: InMemoryDeviceRepository;

    beforeEach(async () => {

        ({ controller, service, repo } = makeController());

        await service.create({ ...VALID_BODY, tenantId: TENANT });
    });

    it('1. retorna 200 com array contendo o device criado para TENANT', async () => {

        const req: any = { params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([
            expect.objectContaining({ tenantId: TENANT }),
        ]));
    });

    it('2. não retorna devices de outro tenant', async () => {

        await service.create({ ...VALID_BODY, serial: 'SN-002', tenantId: 'tenant-b' });

        const req: any = { params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(req, res);

        const returned = res.json.mock.calls[0][0] as any[];

        expect(returned.every((d: any) => d.tenantId === TENANT)).toBe(true);
    });
});

describe('GET /resident/:residentId (findByResidentId)', () => {

    let controller: DeviceController;
    let service: DeviceService;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        await service.create({ ...VALID_BODY, tenantId: TENANT });
    });

    it('3. retorna 200 com array contendo apenas devices do residentId correto', async () => {

        const req: any = { params: { residentId: VALID_BODY.residentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findByResidentId(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([
            expect.objectContaining({ residentId: VALID_BODY.residentId }),
        ]));
    });

    it('4. não retorna devices de residentId diferente', async () => {

        await service.create({ ...VALID_BODY, serial: 'SN-002', residentId: 'res-other', tenantId: TENANT });

        const req: any = { params: { residentId: VALID_BODY.residentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findByResidentId(req, res);

        const returned = res.json.mock.calls[0][0] as any[];

        expect(returned).toHaveLength(1);
        expect(returned[0].residentId).toBe(VALID_BODY.residentId);
    });
});

describe('GET /apartment/:apartmentId (findByApartmentId)', () => {

    let controller: DeviceController;
    let service: DeviceService;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        await service.create({ ...VALID_BODY, tenantId: TENANT });
    });

    it('5. retorna 200 com array contendo apenas devices do apartmentId correto', async () => {

        const req: any = { params: { apartmentId: VALID_BODY.apartmentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findByApartmentId(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([
            expect.objectContaining({ apartmentId: VALID_BODY.apartmentId }),
        ]));
    });
});

describe('PATCH /:id (update)', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
    });

    it('6. body { deliverySLADays: 7 } → 200 com device atualizado', async () => {

        const req: any = { body: { deliverySLADays: 7 }, params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deliverySLADays: 7 }));
    });

    it('7. body com campo extra → 400 ValidationError', async () => {

        const req: any = { body: { foo: 'bar' }, params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('8. id inexistente → 404', async () => {

        const req: any = { body: { deliverySLADays: 7 }, params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

async function advanceToDelivered(service: DeviceService, id: string, tenantId: string) {

    await service.advanceStatus(id, tenantId);
    await service.advanceStatus(id, tenantId);

    return service.advanceStatus(id, tenantId);
}

describe('PATCH /:id/advance-status', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
    });

    it('1. Device REQUESTED → 200 com status SEPARATING', async () => {

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.advanceStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'SEPARATING' }));
    });

    it('2. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.advanceStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('3. Device ACTIVE → 409 com message iniciando em Cannot advance status from', async () => {

        await advanceToDelivered(service, deviceId, TENANT);
        await service.activate(deviceId, TENANT);

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.advanceStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            message: expect.stringContaining('Cannot advance status from'),
        }));
    });
});

describe('PATCH /:id/activate', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
    });

    it('4. Device DELIVERED → 200 com status ACTIVE', async () => {

        await advanceToDelivered(service, deviceId, TENANT);

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.activate(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'ACTIVE' }));
    });

    it('5. Device REQUESTED → 409 com message', async () => {

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.activate(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Only DELIVERED devices can be activated' });
    });

    it('6. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.activate(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe('PATCH /:id/block', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, TENANT);
        await service.activate(deviceId, TENANT);
    });

    it('7. Device ACTIVE → 200 com status BLOCKED', async () => {

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.block(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'BLOCKED' }));
    });

    it('8. Device DELIVERED → 409 com message', async () => {

        const fresh = await service.create({ ...VALID_BODY, serial: 'SN-002', tenantId: TENANT });

        await advanceToDelivered(service, fresh.id, TENANT);

        const req: any = { params: { id: fresh.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.block(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Only ACTIVE devices can be blocked' });
    });

    it('9. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.block(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe('PATCH /:id/mark-lost', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, TENANT);
        await service.activate(deviceId, TENANT);
    });

    it('10. Device ACTIVE → 200 com status LOST', async () => {

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markLost(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'LOST' }));
    });

    it('11. Device BLOCKED → 200 com status LOST', async () => {

        await service.block(deviceId, TENANT);

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markLost(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'LOST' }));
    });

    it('12. Device DELIVERED → 409 com message', async () => {

        const fresh = await service.create({ ...VALID_BODY, serial: 'SN-002', tenantId: TENANT });

        await advanceToDelivered(service, fresh.id, TENANT);

        const req: any = { params: { id: fresh.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markLost(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Only ACTIVE or BLOCKED devices can be marked as lost' });
    });

    it('13. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markLost(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe('PATCH /:id/mark-returned', () => {

    let controller: DeviceController;
    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, TENANT);
        await service.activate(deviceId, TENANT);
    });

    it('14. Device ACTIVE → 200 com status RETURNED', async () => {

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markReturned(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'RETURNED' }));
    });

    it('15. Device BLOCKED → 200 com status RETURNED', async () => {

        await service.block(deviceId, TENANT);

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markReturned(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'RETURNED' }));
    });

    it('16. Device LOST → 200 com status RETURNED', async () => {

        await service.block(deviceId, TENANT);
        await service.markLost(deviceId, TENANT);

        const req: any = { params: { id: deviceId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markReturned(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'RETURNED' }));
    });

    it('17. Device REQUESTED → 409 com message', async () => {

        const fresh = await service.create({ ...VALID_BODY, serial: 'SN-002', tenantId: TENANT });

        const req: any = { params: { id: fresh.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markReturned(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Only ACTIVE, BLOCKED or LOST devices can be marked as returned' });
    });

    it('18. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.markReturned(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});
