import { createApartmentSchema, updateApartmentSchema } from '../controllers/schemas/ApartmentSchema';

const VALID_CREATE = {
    condominiumId: '550e8400-e29b-41d4-a716-446655440001',
    identifier: '101',
    block: null,
    floor: 1,
    type: 'APARTMENT' as const,
};

describe('createApartmentSchema', () => {

    it('1. payload válido resolve sem erro', async () => {

        await expect(
            createApartmentSchema.validate(VALID_CREATE, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('2. campo desconhecido → ValidationError (noUnknown)', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, extraField: 'x' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('3. condominiumId ausente → ValidationError', async () => {

        const { condominiumId: _, ...payload } = VALID_CREATE;

        await expect(
            createApartmentSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('4. condominiumId não-uuid → ValidationError', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, condominiumId: 'not-a-uuid' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('5. identifier vazio → ValidationError', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, identifier: '' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('6. identifier "casa 7" resolve (formato livre, sem regex)', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, identifier: 'casa 7' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('7. identifier "1502" resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, identifier: '1502' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('8. identifier "sala 305B" resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, identifier: 'sala 305B' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('9. block null resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, block: null }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('10. block string resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, block: 'A' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('11. block ausente resolve (opcional)', async () => {

        const { block: _, ...payload } = VALID_CREATE;

        await expect(
            createApartmentSchema.validate(payload, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('12. floor 0 resolve (mínimo válido)', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, floor: 0 }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('13. floor negativo → ValidationError', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, floor: -1 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('14. floor null resolve (nullable)', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, floor: null }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('15. floor ausente resolve (opcional)', async () => {

        const { floor: _, ...payload } = VALID_CREATE;

        await expect(
            createApartmentSchema.validate(payload, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('16. type HOUSE resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, type: 'HOUSE' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('17. type COMMERCIAL resolve', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, type: 'COMMERCIAL' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('18. type fora do enum → ValidationError', async () => {

        await expect(
            createApartmentSchema.validate({ ...VALID_CREATE, type: 'STUDIO' as any }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('19. type ausente resolve (opcional)', async () => {

        const { type: _, ...payload } = VALID_CREATE;

        await expect(
            createApartmentSchema.validate(payload, { abortEarly: false }),
        ).resolves.toBeDefined();
    });
});

describe('updateApartmentSchema', () => {

    it('1. payload vazio {} resolve (todos os campos são opcionais)', async () => {

        await expect(
            updateApartmentSchema.validate({}, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('2. identifier atualizado resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ identifier: '202' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('3. block null resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ block: null }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('4. floor 0 resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ floor: 0 }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('5. floor negativo → ValidationError', async () => {

        await expect(
            updateApartmentSchema.validate({ floor: -1 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('6. type COMMERCIAL resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ type: 'COMMERCIAL' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('7. type fora do enum → ValidationError', async () => {

        await expect(
            updateApartmentSchema.validate({ type: 'INVALID' as any }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('8. active false resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ active: false }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('9. active true resolve', async () => {

        await expect(
            updateApartmentSchema.validate({ active: true }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('10. campo desconhecido → ValidationError (noUnknown)', async () => {

        await expect(
            updateApartmentSchema.validate({ extraField: 'x' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('11. payload completo com todos os campos resolve', async () => {

        await expect(
            updateApartmentSchema.validate(
                { identifier: '301', block: 'B', floor: 3, type: 'APARTMENT', active: true },
                { abortEarly: false },
            ),
        ).resolves.toBeDefined();
    });
});
