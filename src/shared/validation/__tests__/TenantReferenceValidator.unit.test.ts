import { TenantReferenceValidator } from '../TenantReferenceValidator';
import { AppError } from '../../../lib/errors/AppError';
import { IResidentRepository } from '../../../modules/resident/repositories/IResidentRepository';
import { ICondominiumRepository } from '../../../modules/condominium/repositories/ICondominium';
import { IApartmentRepository } from '../../../modules/apartment/repositories/IApartmentRepository';
import { ISessionRepository } from '../../../modules/session/repositories/ISessionRepository';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';

const makeResident = (tenantId: string) => ({
  id: 'res-1',
  tenantId,
  condominiumId: 'cond-1',
  apartmentId: 'apt-1',
  name: 'Test',
  phone: '+5511999999999',
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makeCondominium = (tenantId: string) => ({
  id: 'cond-1',
  tenantId,
  name: 'Condo',
  address: null,
  situatorAccountId: null,
  personalityJson: null,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makeApartment = () => ({
  id: 'apt-1',
  tenantId: TENANT_A,
  condominiumId: 'cond-1',
  identifier: '101',
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makeSession = () => ({
  id: 'sess-1',
  tenantId: TENANT_A,
  phone: '+5511999999999',
  condominiumId: 'cond-1',
  status: 'OPEN' as any,
  createdAt: new Date(),
  updatedAt: new Date(),
  closedAt: null,
  lastWamid: null,
});

function makeRepos(overrides?: {
  residentFindById?: jest.Mock;
  condominiumFindById?: jest.Mock;
  apartmentFindById?: jest.Mock;
  sessionFindById?: jest.Mock;
}) {
  const residentRepo = {
    findById: overrides?.residentFindById ?? jest.fn(),
  } as unknown as IResidentRepository;
  const condominiumRepo = {
    findById: overrides?.condominiumFindById ?? jest.fn(),
  } as unknown as ICondominiumRepository;
  const apartmentRepo = {
    findById: overrides?.apartmentFindById ?? jest.fn(),
  } as unknown as IApartmentRepository;
  const sessionRepo = {
    findById: overrides?.sessionFindById ?? jest.fn(),
  } as unknown as ISessionRepository;
  return { residentRepo, condominiumRepo, apartmentRepo, sessionRepo };
}

describe('TenantReferenceValidator', () => {
  describe('assertResident', () => {
    it('resolves when resident belongs to tenantId', async () => {
      const findById = jest.fn().mockResolvedValue(makeResident(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertResident('res-1', TENANT_A)).resolves.toBeUndefined();
    });

    it('throws AppError(404) when resident belongs to another tenant', async () => {
      const findById = jest.fn().mockResolvedValue(makeResident(TENANT_B));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertResident('res-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Resident not found',
      });
    });

    it('throws AppError(404) when resident is null', async () => {
      const findById = jest.fn().mockResolvedValue(null);
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertResident('res-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Resident not found',
      });
    });
  });

  describe('assertCondominium', () => {
    it('resolves when condominium belongs to tenantId', async () => {
      const findById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        condominiumFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertCondominium('cond-1', TENANT_A)).resolves.toBeUndefined();
    });

    it('throws AppError(404) when condominium belongs to another tenant', async () => {
      // tenant-scoped findById returns null when condominiumId belongs to a different tenant
      const findById = jest.fn().mockResolvedValue(null);
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        condominiumFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertCondominium('cond-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Condominium not found',
      });
    });

    it('throws AppError(404) when condominium is null', async () => {
      const findById = jest.fn().mockResolvedValue(null);
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        condominiumFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertCondominium('cond-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Condominium not found',
      });
    });
  });

  describe('assertApartment', () => {
    it('resolves when apartment is found (tenant-scoped repo returns non-null)', async () => {
      const findById = jest.fn().mockResolvedValue(makeApartment());
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        apartmentFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertApartment('apt-1', TENANT_A)).resolves.toBeUndefined();
    });

    it('throws AppError(404) when apartment repo returns null', async () => {
      const findById = jest.fn().mockResolvedValue(null);
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        apartmentFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertApartment('apt-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Apartment not found',
      });
    });
  });

  describe('assertSession', () => {
    it('resolves when session is found (tenant-scoped repo returns non-null)', async () => {
      const findById = jest.fn().mockResolvedValue(makeSession());
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        sessionFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertSession('sess-1', TENANT_A)).resolves.toBeUndefined();
    });

    it('throws AppError(404) when session repo returns null', async () => {
      const findById = jest.fn().mockResolvedValue(null);
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        sessionFindById: findById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(validator.assertSession('sess-1', TENANT_A)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Session not found',
      });
    });
  });

  describe('assertReferences — null/undefined fields skipped', () => {
    it('skips all repos when all refs are undefined', async () => {
      const residentFindById = jest.fn();
      const condominiumFindById = jest.fn();
      const apartmentFindById = jest.fn();
      const sessionFindById = jest.fn();
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
        condominiumFindById,
        apartmentFindById,
        sessionFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await validator.assertReferences({}, TENANT_A);

      expect(residentFindById).not.toHaveBeenCalled();
      expect(condominiumFindById).not.toHaveBeenCalled();
      expect(apartmentFindById).not.toHaveBeenCalled();
      expect(sessionFindById).not.toHaveBeenCalled();
    });

    it('skips repos whose corresponding ref is null', async () => {
      const residentFindById = jest.fn();
      const condominiumFindById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
        condominiumFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await validator.assertReferences({ condominiumId: 'cond-1', residentId: null }, TENANT_A);

      expect(condominiumFindById).toHaveBeenCalledWith('cond-1', TENANT_A);
      expect(residentFindById).not.toHaveBeenCalled();
    });

    it('calls all repos when all refs are provided and in-tenant', async () => {
      const residentFindById = jest.fn().mockResolvedValue(makeResident(TENANT_A));
      const condominiumFindById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const apartmentFindById = jest.fn().mockResolvedValue(makeApartment());
      const sessionFindById = jest.fn().mockResolvedValue(makeSession());
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
        condominiumFindById,
        apartmentFindById,
        sessionFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(
        validator.assertReferences(
          {
            condominiumId: 'cond-1',
            apartmentId: 'apt-1',
            residentId: 'res-1',
            sessionId: 'sess-1',
          },
          TENANT_A,
        ),
      ).resolves.toBeUndefined();

      expect(condominiumFindById).toHaveBeenCalledWith('cond-1', TENANT_A);
      expect(apartmentFindById).toHaveBeenCalledWith('apt-1', TENANT_A);
      expect(residentFindById).toHaveBeenCalledWith('res-1', TENANT_A);
      expect(sessionFindById).toHaveBeenCalledWith('sess-1', TENANT_A);
    });
  });

  describe('assertReferences — parent-child consistency', () => {
    it('throws AppError(422) when resident belongs to a different condominium', async () => {
      const residentFindById = jest
        .fn()
        .mockResolvedValue({ ...makeResident(TENANT_A), condominiumId: 'cond-2' });
      const condominiumFindById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
        condominiumFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(
        validator.assertReferences({ condominiumId: 'cond-1', residentId: 'res-1' }, TENANT_A),
      ).rejects.toMatchObject({
        statusCode: 422,
        message: 'Resident does not belong to the given condominium',
      });
    });

    it('resolves when resident belongs to the given condominium', async () => {
      const residentFindById = jest.fn().mockResolvedValue(makeResident(TENANT_A)); // condominiumId: 'cond-1'
      const condominiumFindById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
        condominiumFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(
        validator.assertReferences({ condominiumId: 'cond-1', residentId: 'res-1' }, TENANT_A),
      ).resolves.toBeUndefined();
    });

    it('throws AppError(422) when apartment belongs to a different condominium', async () => {
      const apartmentFindById = jest
        .fn()
        .mockResolvedValue({ ...makeApartment(), condominiumId: 'cond-2' });
      const condominiumFindById = jest.fn().mockResolvedValue(makeCondominium(TENANT_A));
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        apartmentFindById,
        condominiumFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(
        validator.assertReferences({ condominiumId: 'cond-1', apartmentId: 'apt-1' }, TENANT_A),
      ).rejects.toMatchObject({
        statusCode: 422,
        message: 'Apartment does not belong to the given condominium',
      });
    });

    it('skips the consistency check when no condominiumId is passed', async () => {
      const residentFindById = jest
        .fn()
        .mockResolvedValue({ ...makeResident(TENANT_A), condominiumId: 'cond-2' });
      const { residentRepo, condominiumRepo, apartmentRepo, sessionRepo } = makeRepos({
        residentFindById,
      });
      const validator = new TenantReferenceValidator(
        residentRepo,
        condominiumRepo,
        apartmentRepo,
        sessionRepo,
      );

      await expect(
        validator.assertReferences({ residentId: 'res-1' }, TENANT_A),
      ).resolves.toBeUndefined();
    });
  });
});
