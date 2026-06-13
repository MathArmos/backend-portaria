import { Prisma, PrismaClient } from '@prisma/client';
import PrismaVisitorPreregistrationRepository from '../PrismaVisitorPreregistrationRepository';

const BASE_RECORD = {
    id: 'uuid-1',
    tenantId: 'tenant-a',
    condominiumId: 'condo-1',
    residentId: 'resident-1',
    situatorPersonId: 42,
    name: 'João Silva',
    type: 'VISITOR',
    document: null,
    phone: null,
    createdAt: new Date('2026-01-01'),
};

const BASE_DTO = {
    tenantId: 'tenant-a',
    condominiumId: 'condo-1',
    residentId: 'resident-1',
    situatorPersonId: 42,
    name: 'João Silva',
    type: 'VISITOR' as const,
};

function makeRepo() {

    const mockCreate = jest.fn();
    const mockFindFirst = jest.fn();
    const mockFindMany = jest.fn();
    const mockFindUnique = jest.fn();

    const prisma = {
        visitorPreregistration: {
            create: mockCreate,
            findFirst: mockFindFirst,
            findMany: mockFindMany,
            findUnique: mockFindUnique,
        },
    } as unknown as PrismaClient;

    const repo = new PrismaVisitorPreregistrationRepository(prisma);

    return { repo, mockCreate, mockFindFirst, mockFindMany, mockFindUnique };
}

describe('create', () => {

    it('1. retorna entidade mapeada quando criação tem sucesso', async () => {

        const { repo, mockCreate } = makeRepo();

        mockCreate.mockResolvedValue(BASE_RECORD);

        const result = await repo.create(BASE_DTO);

        expect(result.id).toBe('uuid-1');
        expect(result.name).toBe('João Silva');
        expect(result.type).toBe('VISITOR');
        expect(result.situatorPersonId).toBe(42);
        expect(result.createdAt).toBeInstanceOf(Date);
    });

    it('2. mapeia null para undefined em document e phone', async () => {

        const { repo, mockCreate } = makeRepo();

        mockCreate.mockResolvedValue({ ...BASE_RECORD, document: null, phone: null });

        const result = await repo.create(BASE_DTO);

        expect(result.document).toBeUndefined();
        expect(result.phone).toBeUndefined();
    });

    it('3. preserva valores de document e phone quando presentes', async () => {

        const { repo, mockCreate } = makeRepo();

        mockCreate.mockResolvedValue({ ...BASE_RECORD, document: '123.456.789-00', phone: '11999990000' });

        const result = await repo.create({ ...BASE_DTO, document: '123.456.789-00', phone: '11999990000' });

        expect(result.document).toBe('123.456.789-00');
        expect(result.phone).toBe('11999990000');
    });

    it('4. converte P2002 em erro de domínio (situatorPersonId duplicado)', async () => {

        const { repo, mockCreate } = makeRepo();

        const p2002 = new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed on the fields: (`tenantId`,`situatorPersonId`)',
            { code: 'P2002', clientVersion: '5.0.0', meta: {} },
        );

        mockCreate.mockRejectedValue(p2002);

        await expect(repo.create(BASE_DTO)).rejects.toThrow(
            'VisitorPreregistration with this situatorPersonId already exists for this tenant',
        );
    });

    it('5. relança erros Prisma que não são P2002', async () => {

        const { repo, mockCreate } = makeRepo();

        const p2025 = new Prisma.PrismaClientKnownRequestError(
            'Record not found',
            { code: 'P2025', clientVersion: '5.0.0', meta: {} },
        );

        mockCreate.mockRejectedValue(p2025);

        await expect(repo.create(BASE_DTO)).rejects.toThrow('Record not found');
    });

    it('6. relança erros genéricos sem modificação', async () => {

        const { repo, mockCreate } = makeRepo();

        mockCreate.mockRejectedValue(new Error('connection refused'));

        await expect(repo.create(BASE_DTO)).rejects.toThrow('connection refused');
    });
});

describe('findById', () => {

    it('7. retorna entidade mapeada quando encontrada', async () => {

        const { repo, mockFindFirst } = makeRepo();

        mockFindFirst.mockResolvedValue(BASE_RECORD);

        const result = await repo.findById('tenant-a', 'uuid-1');

        expect(result?.id).toBe('uuid-1');
        expect(result?.tenantId).toBe('tenant-a');
    });

    it('8. retorna null quando não encontrado', async () => {

        const { repo, mockFindFirst } = makeRepo();

        mockFindFirst.mockResolvedValue(null);

        const result = await repo.findById('tenant-a', 'non-existent');

        expect(result).toBeNull();
    });
});

describe('findByResidentId', () => {

    it('9. retorna lista mapeada com múltiplos registros', async () => {

        const { repo, mockFindMany } = makeRepo();

        mockFindMany.mockResolvedValue([
            BASE_RECORD,
            { ...BASE_RECORD, id: 'uuid-2', situatorPersonId: 99 },
        ]);

        const results = await repo.findByResidentId('tenant-a', 'resident-1');

        expect(results).toHaveLength(2);
        expect(results[0].id).toBe('uuid-1');
        expect(results[1].id).toBe('uuid-2');
    });

    it('10. retorna lista vazia quando não há registros', async () => {

        const { repo, mockFindMany } = makeRepo();

        mockFindMany.mockResolvedValue([]);

        const results = await repo.findByResidentId('tenant-a', 'resident-nenhum');

        expect(results).toHaveLength(0);
    });
});

describe('findBySituatorPersonId', () => {

    it('11. retorna entidade pelo situatorPersonId', async () => {

        const { repo, mockFindUnique } = makeRepo();

        mockFindUnique.mockResolvedValue(BASE_RECORD);

        const result = await repo.findBySituatorPersonId('tenant-a', 42);

        expect(result?.situatorPersonId).toBe(42);
        expect(result?.tenantId).toBe('tenant-a');
    });

    it('12. retorna null quando situatorPersonId não existe no tenant', async () => {

        const { repo, mockFindUnique } = makeRepo();

        mockFindUnique.mockResolvedValue(null);

        const result = await repo.findBySituatorPersonId('tenant-a', 999);

        expect(result).toBeNull();
    });
});
