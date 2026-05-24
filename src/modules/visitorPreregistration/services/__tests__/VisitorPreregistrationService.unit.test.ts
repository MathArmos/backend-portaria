import VisitorPreregistrationService from '../VisitorPreregistrationService';
import { InMemoryVisitorPreregistrationRepository } from '../../repositories/in-memory/InMemoryVisitorPreregistrationRepository';

const BASE_DTO = {
    tenantId: 'tenant-a',
    condominiumId: 'condo-1',
    residentId: 'resident-1',
    situatorPersonId: 42,
    name: 'João Silva',
    type: 'VISITOR' as const,
};

function makeService() {

    const repo = new InMemoryVisitorPreregistrationRepository();
    const service = new VisitorPreregistrationService(repo);

    return { service, repo };
}

describe('create', () => {

    let service: VisitorPreregistrationService;
    let repo: InMemoryVisitorPreregistrationRepository;

    beforeEach(() => {

        ({ service, repo } = makeService());
    });

    it('1. retorna registro com id quando dados são válidos', async () => {

        const result = await service.create(BASE_DTO);

        expect(result.id).toBeDefined();
        expect(result.name).toBe('João Silva');
        expect(result.type).toBe('VISITOR');
        expect(result.tenantId).toBe('tenant-a');
        expect(result.situatorPersonId).toBe(42);
        expect(result.createdAt).toBeInstanceOf(Date);
    });

    it('2. persiste registro no repositório', async () => {

        await service.create(BASE_DTO);

        expect(repo.storage).toHaveLength(1);
    });

    it('3. aceita type SERVICE_PROVIDER', async () => {

        const result = await service.create({ ...BASE_DTO, type: 'SERVICE_PROVIDER' });

        expect(result.type).toBe('SERVICE_PROVIDER');
    });

    it('4. lança erro quando name está vazio', async () => {

        await expect(service.create({ ...BASE_DTO, name: '' })).rejects.toThrow(
            'Invalid name: must be a non-empty string up to 120 characters.',
        );
    });

    it('5. lança erro quando name tem apenas espaços', async () => {

        await expect(service.create({ ...BASE_DTO, name: '   ' })).rejects.toThrow(
            'Invalid name: must be a non-empty string up to 120 characters.',
        );
    });

    it('6. lança erro quando name excede 120 caracteres', async () => {

        const longName = 'a'.repeat(121);

        await expect(service.create({ ...BASE_DTO, name: longName })).rejects.toThrow(
            'Invalid name: must be a non-empty string up to 120 characters.',
        );
    });

    it('7. lança erro quando situatorPersonId é zero', async () => {

        await expect(service.create({ ...BASE_DTO, situatorPersonId: 0 })).rejects.toThrow(
            'Invalid situatorPersonId: must be a positive integer.',
        );
    });

    it('8. lança erro quando situatorPersonId é negativo', async () => {

        await expect(service.create({ ...BASE_DTO, situatorPersonId: -1 })).rejects.toThrow(
            'Invalid situatorPersonId: must be a positive integer.',
        );
    });

    it('9. lança erro quando type é inválido', async () => {

        await expect(
            service.create({ ...BASE_DTO, type: 'INVALID' as any }),
        ).rejects.toThrow('Invalid type: INVALID.');
    });
});

describe('findByResidentId', () => {

    let service: VisitorPreregistrationService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('10. retorna registros do residente no mesmo tenant', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, situatorPersonId: 43, name: 'Maria' });

        const results = await service.findByResidentId('tenant-a', 'resident-1');

        expect(results).toHaveLength(2);
    });

    it('11. não retorna registros de outro tenant (isolamento multi-tenant)', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, tenantId: 'tenant-b', situatorPersonId: 99 });

        const results = await service.findByResidentId('tenant-a', 'resident-1');

        expect(results).toHaveLength(1);
        expect(results[0].tenantId).toBe('tenant-a');
    });

    it('12. não retorna registros de outro residente', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, residentId: 'resident-2', situatorPersonId: 99 });

        const results = await service.findByResidentId('tenant-a', 'resident-1');

        expect(results).toHaveLength(1);
        expect(results[0].residentId).toBe('resident-1');
    });

    it('13. retorna lista vazia quando residente não tem registros', async () => {

        const results = await service.findByResidentId('tenant-a', 'resident-nenhum');

        expect(results).toHaveLength(0);
    });
});

describe('findById', () => {

    let service: VisitorPreregistrationService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('14. retorna registro existente do mesmo tenant', async () => {

        const created = await service.create(BASE_DTO);

        const found = await service.findById('tenant-a', created.id);

        expect(found.id).toBe(created.id);
    });

    it('15. lança erro quando id não existe', async () => {

        await expect(service.findById('tenant-a', 'non-existent')).rejects.toThrow(
            'VisitorPreregistration not found.',
        );
    });

    it('16. lança erro quando tenantId difere (IDOR)', async () => {

        const created = await service.create(BASE_DTO);

        await expect(service.findById('tenant-b', created.id)).rejects.toThrow(
            'VisitorPreregistration not found.',
        );
    });
});
