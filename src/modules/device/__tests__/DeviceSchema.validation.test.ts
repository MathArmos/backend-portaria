import { createDeviceSchema, updateDeviceSchema } from '../controllers/schemas/DeviceSchema';

jest.mock('../../../lib/logger', () => ({
    __esModule: true,
    default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
    ErrorHandler: { handle: jest.fn() },
}));

const VALID_CREATE = {
    condominiumId:   '550e8400-e29b-41d4-a716-446655440001',
    apartmentId:     '550e8400-e29b-41d4-a716-446655440002',
    residentId:      '550e8400-e29b-41d4-a716-446655440003',
    serial:          'SN-001',
    type:            'TAG' as const,
    deliverySLADays: 3,
};

describe('createDeviceSchema', () => {

    it('1. payload válido com type TAG resolve sem erro', async () => {

        await expect(
            createDeviceSchema.validate(VALID_CREATE, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('2. payload válido com type TAG_VEHICLE resolve sem erro', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, type: 'TAG_VEHICLE' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('3. payload válido com type GATE_CONTROL resolve sem erro', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, type: 'GATE_CONTROL' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('4. condominiumId ausente → ValidationError', async () => {

        const { condominiumId: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('5. condominiumId não-uuid → ValidationError', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, condominiumId: 'abc' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('6. apartmentId ausente → ValidationError', async () => {

        const { apartmentId: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('7. residentId ausente → ValidationError', async () => {

        const { residentId: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('8. serial ausente → ValidationError', async () => {

        const { serial: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('9. type com valor fora do enum → ValidationError', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, type: 'RFID' as any }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('10. type ausente → ValidationError', async () => {

        const { type: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('11. deliverySLADays ausente → ValidationError', async () => {

        const { deliverySLADays: _, ...payload } = VALID_CREATE;

        await expect(
            createDeviceSchema.validate(payload, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('12. deliverySLADays 0 (abaixo do min 1) → ValidationError', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, deliverySLADays: 0 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('13. deliverySLADays 1.5 (não inteiro) → ValidationError', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, deliverySLADays: 1.5 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('14. deliverySLADays 1 (mínimo válido) resolve sem erro', async () => {

        await expect(
            createDeviceSchema.validate({ ...VALID_CREATE, deliverySLADays: 1 }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });
});

describe('updateDeviceSchema', () => {

    it('1. payload vazio {} resolve (todos os campos são opcionais)', async () => {

        await expect(
            updateDeviceSchema.validate({}, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('2. status REQUESTED resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ status: 'REQUESTED' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('3. status ACTIVE resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ status: 'ACTIVE' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('4. status RETURNED resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ status: 'RETURNED' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('5. status INVALIDO → ValidationError', async () => {

        await expect(
            updateDeviceSchema.validate({ status: 'INVALIDO' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('6. deliverySLADays 1 (mínimo válido) resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ deliverySLADays: 1 }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('7. deliverySLADays 0 → ValidationError (min 1)', async () => {

        await expect(
            updateDeviceSchema.validate({ deliverySLADays: 0 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('8. deliverySLADays 2.5 → ValidationError (não inteiro)', async () => {

        await expect(
            updateDeviceSchema.validate({ deliverySLADays: 2.5 }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('9. residentId uuid válido resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ residentId: '550e8400-e29b-41d4-a716-446655440001' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('10. residentId não-uuid → ValidationError', async () => {

        await expect(
            updateDeviceSchema.validate({ residentId: 'abc' }, { abortEarly: false }),
        ).rejects.toMatchObject({ name: 'ValidationError' });
    });

    it('11. apartmentId uuid válido resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ apartmentId: '550e8400-e29b-41d4-a716-446655440001' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });

    it('12. estimatedDeliveryAt string resolve', async () => {

        await expect(
            updateDeviceSchema.validate({ estimatedDeliveryAt: '2026-12-01' }, { abortEarly: false }),
        ).resolves.toBeDefined();
    });
});
