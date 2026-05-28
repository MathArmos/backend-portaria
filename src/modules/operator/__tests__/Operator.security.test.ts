import OperatorController from '../controllers/OperatorController';
import OperatorService from '../services/OperatorService';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import logger from '../../../lib/logger';
import { createOperatorSchema } from '../controllers/schemas/OperatorSchema';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/config', () => ({ config: { jwtSecret: 'a'.repeat(32) } }));

const mockResponse = () => {
    const res: any = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json   = jest.fn().mockReturnValue(res);
    res.send   = jest.fn().mockReturnValue(res);
    return res;
};

describe('OperatorController — Security', () => {

    let mockService: {
        create: jest.Mock;
        findById: jest.Mock;
        findAll: jest.Mock;
        update: jest.Mock;
        delete: jest.Mock;
    };
    let controller: OperatorController;

    beforeEach(() => {
        mockService = {
            create:   jest.fn(),
            findById: jest.fn(),
            findAll:  jest.fn(),
            update:   jest.fn(),
            delete:   jest.fn(),
        };
        controller = new OperatorController(mockService as unknown as OperatorService);
    });

    it('returns 401 when no JWT on any operator route (authenticate middleware)', () => {

        const routes = [
            { method: 'GET',    path: '/operators' },
            { method: 'GET',    path: '/operators/some-id' },
            { method: 'POST',   path: '/operators' },
            { method: 'PUT',    path: '/operators/some-id' },
            { method: 'DELETE', path: '/operators/some-id' },
        ];

        routes.forEach(({ path, method }) => {
            const req: any = { headers: {}, ip: '127.0.0.1', path, method };
            const res = mockResponse();
            const next = jest.fn();

            authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(next).not.toHaveBeenCalled();
        });
    });

    it('returns 403 when OPERATOR JWT calls GET /operators (requireRole tenant gate)', () => {

        const req: any = { role: 'operator' };
        const res = mockResponse();
        const next = jest.fn();

        requireRole(['tenant'])(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 403 when QUALITY JWT calls DELETE /operators/:id (requireRole tenant gate)', () => {

        const req: any = { role: 'quality' };
        const res = mockResponse();
        const next = jest.fn();

        requireRole(['tenant'])(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 200 when tenant JWT calls GET /operators', async () => {

        const operators = [
            { id: 'op-1', name: 'Op One', email: 'op1@t.com', phone: '111', role: 'OPERATOR', active: true, tenantId: 'tenant-a', createdAt: new Date(), updatedAt: new Date() },
        ];

        mockService.findAll.mockResolvedValue(operators.map(o => ({ ...o, passwordHash: 'hash' })));

        const req: any = { tenantId: 'tenant-a', role: 'tenant' };
        const res = mockResponse();

        await controller.findAll(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        const returned = res.json.mock.calls[0][0];
        expect(returned).toHaveLength(1);
        expect(returned[0]).not.toHaveProperty('passwordHash');
    });

    it('returns 404 on cross-tenant findById attempt', async () => {

        mockService.findById.mockRejectedValue(new Error('Operator not found'));

        const req: any = { params: { id: 'op-tenant-b' }, tenantId: 'tenant-a', role: 'tenant' };
        const res = mockResponse();

        await controller.findById(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('returns 400 when POST /operators password lacks complexity (too short + no uppercase)', async () => {

        const req: any = {
            body: {
                tenantId: 'some-tenant-uuid-0000',
                name: 'Op X',
                email: 'opx@test.com',
                password: 'weak',
                phone: '999111222',
            },
            tenantId: 'some-tenant-uuid-0000',
            role: 'tenant',
        };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns 400 when POST /operators payload contains unknown field', async () => {

        const req: any = {
            body: {
                tenantId: 'some-tenant-uuid-0000',
                name: 'Op X',
                email: 'opx@test.com',
                password: 'StrongPass1!xyz',
                phone: '999111222',
                isAdmin: true,
            },
            tenantId: 'some-tenant-uuid-0000',
            role: 'tenant',
        };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('emits rbac_denial log when OPERATOR JWT hits requireRole gate', () => {

        const warnSpy = jest.spyOn(logger, 'warn');

        const req: any = {
            role: 'operator',
            tenantId: 'tenant-a',
            operatorId: 'op-123',
            path: '/operators/op-123',
            method: 'DELETE',
        };
        const res = mockResponse();
        const next = jest.fn();

        requireRole(['tenant'])(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({
            event: 'rbac_denial',
            role: 'operator',
            required: ['tenant'],
            path: '/operators/op-123',
        }));
    });

    it('returns generic error on Prisma unique constraint — does not leak constraint message or passwordHash', async () => {

        // Bypass schema validation — this test focuses on the ErrorHandler path
        jest.spyOn(createOperatorSchema, 'validate').mockResolvedValueOnce({
            tenantId: '00000000-0000-0000-0000-000000000001',
            name: 'Op Dup',
            email: 'dup@test.com',
            password: 'StrongPass1!xyz',
            phone: '999111333',
        } as any);

        const prismaError = new Error('Unique constraint failed on the fields: (`email`)');
        mockService.create.mockRejectedValue(prismaError);

        const req: any = {
            body: {},
            tenantId: '00000000-0000-0000-0000-000000000001',
            role: 'tenant',
        };
        const res = mockResponse();

        await controller.create(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        const body = res.json.mock.calls[0][0];
        expect(body).toEqual({ error: 'Internal server error' });
        expect(JSON.stringify(body)).not.toContain('Unique constraint');
        expect(JSON.stringify(body)).not.toContain('passwordHash');
    });
});
