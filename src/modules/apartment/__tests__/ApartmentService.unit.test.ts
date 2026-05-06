import ApartmentService from '../services/ApartmentService';
import { InMemoryApartmentRepository } from '../repositories/in-memory/InMemoryApartmentRepository';

const BASE_DTO = {
    tenantId: 'tenant-a',
    condominiumId: 'condo-1',
    identifier: '101',
    block: null,
    floor: 1,
    type: 'APARTMENT' as const,
};

function makeService() {

    const repo = new InMemoryApartmentRepository();
    const service = new ApartmentService(repo);

    return { service, repo };
}

describe('create', () => {

    let service: ApartmentService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('1. retorna apartment com id quando dados são válidos', async () => {

        const result = await service.create(BASE_DTO);

        expect(result.id).toBeDefined();
        expect(result.identifier).toBe('101');
        expect(result.active).toBe(true);
    });

    it('2. lança erro ao criar apartment com mesmo (condominiumId, identifier) no mesmo tenant', async () => {

        await service.create(BASE_DTO);

        await expect(service.create(BASE_DTO)).rejects.toThrow(
            'Apartment with this identifier already exists in the condominium',
        );
    });

    it('3. permite mesmo identifier em condomínio diferente', async () => {

        await service.create(BASE_DTO);

        await expect(
            service.create({ ...BASE_DTO, condominiumId: 'condo-2' }),
        ).resolves.toBeDefined();
    });

    it('4. permite mesmo identifier em tenant diferente', async () => {

        await service.create(BASE_DTO);

        await expect(
            service.create({ ...BASE_DTO, tenantId: 'tenant-b' }),
        ).resolves.toBeDefined();
    });
});

describe('findById', () => {

    let service: ApartmentService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('5. retorna apartment existente do mesmo tenant', async () => {

        const created = await service.create(BASE_DTO);

        const found = await service.findById(created.id, BASE_DTO.tenantId);

        expect(found.id).toBe(created.id);
    });

    it('6. lança Apartment not found quando id não existe', async () => {

        await expect(
            service.findById('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Apartment not found');
    });

    it('7. lança Apartment not found quando tenantId difere (IDOR)', async () => {

        const created = await service.create(BASE_DTO);

        await expect(
            service.findById(created.id, 'tenant-b'),
        ).rejects.toThrow('Apartment not found');
    });
});

describe('findByCondominiumId', () => {

    let service: ApartmentService;
    let repo: InMemoryApartmentRepository;

    beforeEach(() => {

        ({ service, repo } = makeService());
    });

    it('8. filtra active: true por padrão', async () => {

        const active = await service.create(BASE_DTO);
        const inactive = await service.create({ ...BASE_DTO, identifier: '102' });

        await repo.update(inactive.id, BASE_DTO.tenantId, { active: false });

        const results = await service.findByCondominiumId(BASE_DTO.condominiumId, BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].id).toBe(active.id);
    });

    it('9. retorna inativos quando includeInactive é true', async () => {

        await service.create(BASE_DTO);
        const inactive = await service.create({ ...BASE_DTO, identifier: '102' });

        await repo.update(inactive.id, BASE_DTO.tenantId, { active: false });

        const results = await service.findByCondominiumId(BASE_DTO.condominiumId, BASE_DTO.tenantId, {
            includeInactive: true,
        });

        expect(results).toHaveLength(2);
    });

    it('10. não retorna apartments de outro condomínio', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, condominiumId: 'condo-2' });

        const results = await service.findByCondominiumId(BASE_DTO.condominiumId, BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].condominiumId).toBe(BASE_DTO.condominiumId);
    });
});

describe('findAll', () => {

    let service: ApartmentService;
    let repo: InMemoryApartmentRepository;

    beforeEach(() => {

        ({ service, repo } = makeService());
    });

    it('11. filtra active: true por padrão', async () => {

        const active = await service.create(BASE_DTO);
        const inactive = await service.create({ ...BASE_DTO, identifier: '102' });

        await repo.update(inactive.id, BASE_DTO.tenantId, { active: false });

        const results = await service.findAll(BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].id).toBe(active.id);
    });

    it('12. retorna inativos quando includeInactive é true', async () => {

        await service.create(BASE_DTO);
        const inactive = await service.create({ ...BASE_DTO, identifier: '102' });

        await repo.update(inactive.id, BASE_DTO.tenantId, { active: false });

        const results = await service.findAll(BASE_DTO.tenantId, { includeInactive: true });

        expect(results).toHaveLength(2);
    });

    it('13. não retorna apartments de outro tenant', async () => {

        await service.create(BASE_DTO);
        await service.create({ ...BASE_DTO, tenantId: 'tenant-b' });

        const results = await service.findAll(BASE_DTO.tenantId);

        expect(results).toHaveLength(1);
        expect(results[0].tenantId).toBe(BASE_DTO.tenantId);
    });
});

describe('update', () => {

    let service: ApartmentService;

    beforeEach(() => {

        ({ service } = makeService());
    });

    it('14. atualiza identifier com sucesso', async () => {

        const created = await service.create(BASE_DTO);

        const updated = await service.update(created.id, BASE_DTO.tenantId, { identifier: '201' });

        expect(updated.identifier).toBe('201');
    });

    it('15. lança Apartment not found quando id não existe', async () => {

        await expect(
            service.update('non-existent-id', BASE_DTO.tenantId, { identifier: '999' }),
        ).rejects.toThrow('Apartment not found');
    });

    it('16. lança Apartment not found quando tenantId difere (IDOR)', async () => {

        const created = await service.create(BASE_DTO);

        await expect(
            service.update(created.id, 'tenant-b', { identifier: '999' }),
        ).rejects.toThrow('Apartment not found');
    });
});

describe('softDelete', () => {

    let service: ApartmentService;
    let repo: InMemoryApartmentRepository;

    beforeEach(() => {

        ({ service, repo } = makeService());
    });

    it('17. seta active=false e apartment continua no storage', async () => {

        const created = await service.create(BASE_DTO);

        const result = await service.softDelete(created.id, BASE_DTO.tenantId);

        expect(result.active).toBe(false);
        expect(repo.storage).toHaveLength(1);
        expect(repo.storage[0].active).toBe(false);
    });

    it('18. apartment inativo não aparece em findAll padrão após softDelete', async () => {

        const created = await service.create(BASE_DTO);

        await service.softDelete(created.id, BASE_DTO.tenantId);

        const results = await service.findAll(BASE_DTO.tenantId);

        expect(results).toHaveLength(0);
    });

    it('19. lança Apartment not found quando id não existe', async () => {

        await expect(
            service.softDelete('non-existent-id', BASE_DTO.tenantId),
        ).rejects.toThrow('Apartment not found');
    });

    it('20. lança Apartment not found quando tenantId difere (IDOR)', async () => {

        const created = await service.create(BASE_DTO);

        await expect(
            service.softDelete(created.id, 'tenant-b'),
        ).rejects.toThrow('Apartment not found');
    });
});
