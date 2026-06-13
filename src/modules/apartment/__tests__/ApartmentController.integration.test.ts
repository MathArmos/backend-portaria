import ApartmentController from '../controllers/ApartmentController';
import ApartmentService from '../services/ApartmentService';
import { InMemoryApartmentRepository } from '../repositories/in-memory/InMemoryApartmentRepository';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
    ErrorHandler: { handle: jest.fn() },
}));

const TENANT = 'tenant-a';
const CONDO_ID = '550e8400-e29b-41d4-a716-446655440001';

const VALID_BODY = {
    condominiumId: CONDO_ID,
    identifier:    '101',
    block:         null,
    floor:         1,
    type:          'APARTMENT' as const,
};

const mockResponse = () => {

    const res: any = {};

    res.status = jest.fn().mockReturnValue(res);
    res.json   = jest.fn().mockReturnValue(res);
    res.send   = jest.fn().mockReturnValue(res);

    return res;
};

function makeController() {

    const repo       = new InMemoryApartmentRepository();
    const service    = new ApartmentService(repo);
    const controller = new ApartmentController(service);

    return { controller, repo, service };
}

describe('POST / (create)', () => {

    let controller: ApartmentController;

    beforeEach(() => {

        ({ controller } = makeController());
    });

    it('1. body válido → 201 com apartment ativo', async () => {

        const req: any = { body: VALID_BODY, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ active: true, identifier: '101' }));
    });

    it('2. body sem condominiumId → 400', async () => {

        const { condominiumId: _, ...body } = VALID_BODY;
        const req: any = { body, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
    });

    it('3. condominiumId não-uuid → 400', async () => {

        const req: any = { body: { ...VALID_BODY, condominiumId: 'nao-uuid' }, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('4. identifier duplicado no mesmo condomínio → 409', async () => {

        const req: any = { body: VALID_BODY, params: {}, tenantId: TENANT };

        await controller.create(req, mockResponse());

        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: 'Apartment with this identifier already exists in the condominium' });
    });

    it('5. identifier livre "casa 7" → 201', async () => {

        const req: any = { body: { ...VALID_BODY, identifier: 'casa 7' }, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'casa 7' }));
    });

    it('6. campo desconhecido no body → 400', async () => {

        const req: any = { body: { ...VALID_BODY, foo: 'bar' }, params: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });
});

describe('GET /:id (findById)', () => {

    let controller: ApartmentController;
    let service: ApartmentService;

    beforeEach(() => {

        ({ controller, service } = makeController());
    });

    it('7. id existente do mesmo tenant → 200 com apartment', async () => {

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });
        const req: any = { params: { id: created.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: created.id }));
    });

    it('8. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: 'Apartment not found' });
    });

    it('9. apartment de outro tenant → 404 (IDOR)', async () => {

        const other = await service.create({ ...VALID_BODY, tenantId: 'tenant-b' });
        const req: any = { params: { id: other.id }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe('GET / (findAll)', () => {

    let controller: ApartmentController;
    let service: ApartmentService;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        await service.create({ ...VALID_BODY, tenantId: TENANT });
    });

    it('10. retorna 200 com array do tenant', async () => {

        const req: any = { params: {}, query: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.arrayContaining([
            expect.objectContaining({ tenantId: TENANT }),
        ]));
    });

    it('11. não retorna apartments de outro tenant', async () => {

        await service.create({ ...VALID_BODY, identifier: '202', tenantId: 'tenant-b' });

        const req: any = { params: {}, query: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(req, res);

        const returned = res.json.mock.calls[0][0] as any[];

        expect(returned.every((a: any) => a.tenantId === TENANT)).toBe(true);
    });

    it('12. inactive excluído por padrão', async () => {

        const apt = await service.create({ ...VALID_BODY, identifier: '999', tenantId: TENANT });

        await service.softDelete(apt.id, TENANT);

        const req: any = { params: {}, query: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(req, res);

        const returned = res.json.mock.calls[0][0] as any[];

        expect(returned.find((a: any) => a.id === apt.id)).toBeUndefined();
    });
});

describe('GET /condominium/:condominiumId (findByCondominiumId)', () => {

    let controller: ApartmentController;
    let service: ApartmentService;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        await service.create({ ...VALID_BODY, tenantId: TENANT });
    });

    it('13. retorna apenas apartments do condominiumId correto', async () => {

        await service.create({ ...VALID_BODY, condominiumId: '550e8400-e29b-41d4-a716-446655440099', identifier: '303', tenantId: TENANT });

        const req: any = { params: { condominiumId: CONDO_ID }, query: {}, tenantId: TENANT };
        const res = mockResponse();

        await controller.findByCondominiumId(req, res);

        const returned = res.json.mock.calls[0][0] as any[];

        expect(returned.every((a: any) => a.condominiumId === CONDO_ID)).toBe(true);
    });
});

describe('PATCH /:id (update)', () => {

    let controller: ApartmentController;
    let service: ApartmentService;
    let apartmentId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        apartmentId = created.id;
    });

    it('14. body { identifier: "102" } → 200 com apartment atualizado', async () => {

        const req: any = { body: { identifier: '102' }, params: { id: apartmentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ identifier: '102' }));
    });

    it('15. body com campo extra → 400 ValidationError', async () => {

        const req: any = { body: { foo: 'bar' }, params: { id: apartmentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('16. id inexistente → 404', async () => {

        const req: any = { body: { identifier: '102' }, params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.update(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});

describe('DELETE /:id (softDelete)', () => {

    let controller: ApartmentController;
    let service: ApartmentService;
    let apartmentId: string;

    beforeEach(async () => {

        ({ controller, service } = makeController());

        const created = await service.create({ ...VALID_BODY, tenantId: TENANT });

        apartmentId = created.id;
    });

    it('17. id existente → 204 sem body', async () => {

        const req: any = { params: { id: apartmentId }, tenantId: TENANT };
        const res = mockResponse();

        await controller.softDelete(req, res);

        expect(res.status).toHaveBeenCalledWith(204);
        expect(res.send).toHaveBeenCalled();
    });

    it('18. apartment permanece no storage com active=false após softDelete', async () => {

        const req: any = { params: { id: apartmentId }, tenantId: TENANT };

        await controller.softDelete(req, mockResponse());

        const inactiveReq: any = { params: {}, query: { includeInactive: 'true' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.findAll(inactiveReq, res);

        const returned = res.json.mock.calls[0][0] as any[];
        const found = returned.find((a: any) => a.id === apartmentId);

        expect(found).toBeDefined();
        expect(found.active).toBe(false);
    });

    it('19. id inexistente → 404', async () => {

        const req: any = { params: { id: 'non-existent-id' }, tenantId: TENANT };
        const res = mockResponse();

        await controller.softDelete(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });
});
