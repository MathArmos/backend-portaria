import DeviceService from '../services/DeviceService';
import InMemoryDeviceRepository from '../repositories/in-memory/InMemoryDeviceRepository';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
    ErrorHandler: { handle: jest.fn() },
}));

const BASE_DTO = {
    tenantId:        'tenant-a',
    condominiumId:   'condo-1',
    apartmentId:     'apt-1',
    residentId:      'res-1',
    serial:          'SN-001',
    type:            'TAG' as const,
    deliverySLADays: 3,
};

const noopValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };

function makeService() {

    const repo = new InMemoryDeviceRepository();
    const service = new DeviceService(repo, noopValidator as any);

    return { service, repo };
}

describe('create', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('1. retorna device com status REQUESTED', async () => {

        const result = await service.create(BASE_DTO);

        expect(result.status).toBe('REQUESTED');
    });

    it('2. estimatedDeliveryAt é requestedAt + deliverySLADays dias', async () => {

        const result = await service.create(BASE_DTO);

        const deltaDays = Math.round(
            (result.estimatedDeliveryAt.getTime() - result.requestedAt.getTime()) / 86400000,
        );

        expect(deltaDays).toBe(BASE_DTO.deliverySLADays);
    });

    it('3. lança erro ao criar segundo device com mesmo serial no mesmo tenant', async () => {

        await service.create(BASE_DTO);

        await expect(service.create(BASE_DTO)).rejects.toThrow(
            'Serial number already exists for this tenant.',
        );
    });

    it('4. permite mesmo serial para tenant diferente', async () => {

        await service.create(BASE_DTO);

        await expect(
            service.create({ ...BASE_DTO, tenantId: 'tenant-b' }),
        ).resolves.toBeDefined();
    });
});

describe('findById', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('5. retorna device existente do mesmo tenant', async () => {

        const created = await service.create(BASE_DTO);

        const found = await service.findById(created.id, BASE_DTO.tenantId);

        expect(found.id).toBe(created.id);
    });

    it('6. lança Device not found quando id não existe', async () => {

        await expect(
            service.findById('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });

    it('7. lança Device not found quando device existe mas tenantId difere (IDOR)', async () => {

        const created = await service.create(BASE_DTO);

        await expect(
            service.findById(created.id, 'tenant-b'),
        ).rejects.toThrow('Device not found');
    });
});

describe('findAll', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('8. retorna apenas devices do tenantId correto e não retorna devices de outro tenant', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, serial: 'SN-002', tenantId: 'tenant-b' });

        const results = await service.findAll(BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].tenantId).toBe(BASE_DTO.tenantId);
    });
});

describe('findByResidentId', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('9. retorna apenas devices do residentId + tenantId corretos', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, serial: 'SN-002', residentId: 'res-other' });

        const results = await service.findByResidentId(BASE_DTO.residentId, BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].residentId).toBe(BASE_DTO.residentId);
    });
});

describe('findByApartmentId', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('10. retorna apenas devices do apartmentId + tenantId corretos', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, serial: 'SN-002', apartmentId: 'apt-other' });

        const results = await service.findByApartmentId(BASE_DTO.apartmentId, BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].apartmentId).toBe(BASE_DTO.apartmentId);
    });
});

describe('update', () => {

    let service: DeviceService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('1. retorna device com deliverySLADays atualizado quando device existe', async () => {

        const created = await service.create(BASE_DTO);

        const updated = await service.update(created.id, BASE_DTO.tenantId, { deliverySLADays: 7 });

        expect(updated.deliverySLADays).toBe(7);
    });

    it('2. lança Device not found quando id não existe', async () => {

        await expect(
            service.update('non-existent-id', BASE_DTO.tenantId, { deliverySLADays: 7 }),
        ).rejects.toThrow('Device not found');
    });
});

describe('advanceStatus', () => {

    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ service } = makeService());

        const created = await service.create(BASE_DTO);

        deviceId = created.id;
    });

    it('3. Device REQUESTED → status SEPARATING', async () => {

        const result = await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('SEPARATING');
    });

    it('4. Device SEPARATING → status SHIPPED', async () => {

        await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        const result = await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('SHIPPED');
    });

    it('5. Device SHIPPED → status DELIVERED', async () => {

        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        const result = await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('DELIVERED');
    });

    it('6. Device DELIVERED → lança Cannot advance status from DELIVERED', async () => {

        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.advanceStatus(deviceId, BASE_DTO.tenantId);

        await expect(
            service.advanceStatus(deviceId, BASE_DTO.tenantId),
        ).rejects.toThrow('Cannot advance status from DELIVERED');
    });

    it('7. Device ACTIVE → lança Cannot advance status from ACTIVE', async () => {

        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.advanceStatus(deviceId, BASE_DTO.tenantId);
        await service.activate(deviceId, BASE_DTO.tenantId);

        await expect(
            service.advanceStatus(deviceId, BASE_DTO.tenantId),
        ).rejects.toThrow('Cannot advance status from ACTIVE');
    });

    it('8. lança Device not found quando id não existe', async () => {

        await expect(
            service.advanceStatus('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });
});

async function advanceToDelivered(service: DeviceService, id: string, tenantId: string) {

    await service.advanceStatus(id, tenantId);
    await service.advanceStatus(id, tenantId);

    return service.advanceStatus(id, tenantId);
}

describe('activate', () => {

    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ service } = makeService());

        const created = await service.create(BASE_DTO);

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, BASE_DTO.tenantId);
    });

    it('1. Device DELIVERED → retorna device com status ACTIVE', async () => {

        const result = await service.activate(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('ACTIVE');
    });

    it('2. Device REQUESTED → lança Only DELIVERED devices can be activated', async () => {

        const fresh = await service.create({ ...BASE_DTO, serial: 'SN-002' });

        await expect(
            service.activate(fresh.id, BASE_DTO.tenantId),
        ).rejects.toThrow('Only DELIVERED devices can be activated');
    });

    it('3. lança Device not found quando id não existe', async () => {

        await expect(
            service.activate('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });
});

describe('block', () => {

    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ service } = makeService());

        const created = await service.create(BASE_DTO);

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, BASE_DTO.tenantId);
        await service.activate(deviceId, BASE_DTO.tenantId);
    });

    it('4. Device ACTIVE → retorna device com status BLOCKED', async () => {

        const result = await service.block(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('BLOCKED');
    });

    it('5. Device DELIVERED → lança Only ACTIVE devices can be blocked', async () => {

        const fresh = await service.create({ ...BASE_DTO, serial: 'SN-002' });

        await advanceToDelivered(service, fresh.id, BASE_DTO.tenantId);

        await expect(
            service.block(fresh.id, BASE_DTO.tenantId),
        ).rejects.toThrow('Only ACTIVE devices can be blocked');
    });

    it('6. lança Device not found quando id não existe', async () => {

        await expect(
            service.block('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });
});

describe('markLost', () => {

    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ service } = makeService());

        const created = await service.create(BASE_DTO);

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, BASE_DTO.tenantId);
        await service.activate(deviceId, BASE_DTO.tenantId);
    });

    it('7. Device ACTIVE → retorna device com status LOST', async () => {

        const result = await service.markLost(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('LOST');
    });

    it('8. Device BLOCKED → retorna device com status LOST', async () => {

        await service.block(deviceId, BASE_DTO.tenantId);

        const result = await service.markLost(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('LOST');
    });

    it('9. Device DELIVERED → lança Only ACTIVE or BLOCKED devices can be marked as lost', async () => {

        const fresh = await service.create({ ...BASE_DTO, serial: 'SN-002' });

        await advanceToDelivered(service, fresh.id, BASE_DTO.tenantId);

        await expect(
            service.markLost(fresh.id, BASE_DTO.tenantId),
        ).rejects.toThrow('Only ACTIVE or BLOCKED devices can be marked as lost');
    });

    it('10. lança Device not found quando id não existe', async () => {

        await expect(
            service.markLost('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });
});

describe('markReturned', () => {

    let service: DeviceService;
    let deviceId: string;

    beforeEach(async () => {

        ({ service } = makeService());

        const created = await service.create(BASE_DTO);

        deviceId = created.id;
        await advanceToDelivered(service, deviceId, BASE_DTO.tenantId);
        await service.activate(deviceId, BASE_DTO.tenantId);
    });

    it('11. Device ACTIVE → retorna device com status RETURNED', async () => {

        const result = await service.markReturned(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('RETURNED');
    });

    it('12. Device BLOCKED → retorna device com status RETURNED', async () => {

        await service.block(deviceId, BASE_DTO.tenantId);

        const result = await service.markReturned(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('RETURNED');
    });

    it('13. Device LOST → retorna device com status RETURNED', async () => {

        await service.markLost(deviceId, BASE_DTO.tenantId);

        const result = await service.markReturned(deviceId, BASE_DTO.tenantId);

        expect(result.status).toBe('RETURNED');
    });

    it('14. Device REQUESTED → lança Only ACTIVE, BLOCKED or LOST devices can be marked as returned', async () => {

        const fresh = await service.create({ ...BASE_DTO, serial: 'SN-002' });

        await expect(
            service.markReturned(fresh.id, BASE_DTO.tenantId),
        ).rejects.toThrow('Only ACTIVE, BLOCKED or LOST devices can be marked as returned');
    });

    it('15. lança Device not found quando id não existe', async () => {

        await expect(
            service.markReturned('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Device not found');
    });
});
