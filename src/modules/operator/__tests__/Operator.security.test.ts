import OperatorController from '../controllers/OperatorController';
import OperatorService from '../services/OperatorService';
import { authenticate } from '../../../middlewares/authenticate';
import { requireRole } from '../../../middlewares/requireRole';
import logger from '../../../lib/logger';
import { createOperatorSchema } from '../controllers/schemas/OperatorSchema';
import { tokenVersionLookup } from '../../../lib/tokenVersion';
import jwt from 'jsonwebtoken';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/config', () => ({ config: { jwtSecret: 'a'.repeat(32) } }));

jest.mock('../../../lib/tokenVersion', () => ({
    tokenVersionLookup: jest.fn(),
}));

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
        changePassword: jest.Mock;
    };
    let controller: OperatorController;

    beforeEach(() => {
        mockService = {
            create:         jest.fn(),
            findById:       jest.fn(),
            findAll:        jest.fn(),
            update:         jest.fn(),
            delete:         jest.fn(),
            changePassword: jest.fn(),
        };
        controller = new OperatorController(mockService as unknown as OperatorService);
        jest.clearAllMocks();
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

    it('returns 401 with old JWT after operator was deactivated (token_subject_not_found)', async () => {

        (tokenVersionLookup as jest.Mock).mockResolvedValueOnce(null);

        const oldToken = jwt.sign(
            { tenantId: 'tenant-a', operatorId: 'op-123', role: 'operator', tokenVersion: 0 },
            'a'.repeat(32),
            { expiresIn: '7d' }
        );

        const req: any = { headers: { authorization: `Bearer ${oldToken}` }, ip: '127.0.0.1' };
        const res = mockResponse();
        const next = jest.fn();

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
        expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ event: 'token_subject_not_found' }));
    });

    it('returns 401 with old JWT after operator role was changed (token_version_mismatch)', async () => {

        // Role change bumps tokenVersion to 1; old JWT still has tokenVersion: 0
        (tokenVersionLookup as jest.Mock).mockResolvedValueOnce(1);

        const oldToken = jwt.sign(
            { tenantId: 'tenant-a', operatorId: 'op-123', role: 'quality', tokenVersion: 0 },
            'a'.repeat(32),
            { expiresIn: '7d' }
        );

        const req: any = { headers: { authorization: `Bearer ${oldToken}` }, ip: '127.0.0.1' };
        const res = mockResponse();
        const next = jest.fn();

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
        expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ event: 'token_version_mismatch' }));
    });

    it('change-password rejects mismatched currentPassword with 401', async () => {

        mockService.changePassword.mockRejectedValue(new Error('INVALID_CURRENT_PASSWORD'));

        const req: any = {
            params: { id: 'op-123' },
            body: { currentPassword: 'WrongPass1!XXX', newPassword: 'NewStrongPass1!' },
            role: 'operator',
            operatorId: 'op-123',
            tenantId: 'tenant-a',
        };
        const res = mockResponse();

        await controller.changePassword(req, res);

        expect(res.status).toHaveBeenCalledWith(401);
    });

    it('change-password rejects weak newPassword with 400', async () => {

        const req: any = {
            params: { id: 'op-123' },
            body: { currentPassword: 'CurrentPass1!XXX', newPassword: 'weak' },
            role: 'operator',
            operatorId: 'op-123',
            tenantId: 'tenant-a',
        };
        const res = mockResponse();

        await controller.changePassword(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    it('change-password OK then old JWT returns 401 (token_version_mismatch)', async () => {

        // Step 1: changePassword succeeds
        mockService.changePassword.mockResolvedValue(undefined);

        const changePwReq: any = {
            params: { id: 'op-123' },
            body: { currentPassword: 'OldPass1!AAAA', newPassword: 'NewPass1!AAAA' },
            role: 'operator',
            operatorId: 'op-123',
            tenantId: 'tenant-a',
        };
        const changePwRes = mockResponse();

        await controller.changePassword(changePwReq, changePwRes);

        expect(changePwRes.status).toHaveBeenCalledWith(204);

        // Step 2: old JWT (tokenVersion: 0) is rejected — DB now has tokenVersion: 1
        (tokenVersionLookup as jest.Mock).mockResolvedValueOnce(1);

        const oldToken = jwt.sign(
            { tenantId: 'tenant-a', operatorId: 'op-123', role: 'operator', tokenVersion: 0 },
            'a'.repeat(32),
            { expiresIn: '7d' }
        );

        const req: any = { headers: { authorization: `Bearer ${oldToken}` }, ip: '127.0.0.1' };
        const res = mockResponse();
        const next = jest.fn();

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
        expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ event: 'token_version_mismatch' }));
    });
});
