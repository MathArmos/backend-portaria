import OccurrenceService from '../services/OccurrenceService';
import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

const BASE_DTO = {
  tenantId: 'tenant-a',
  condominiumId: 'condo-1',
  residentId: 'res-1',
  type: 'SOLICITACAO_CONTROLE' as const,
  createdBy: 'AGENT' as const,
};

function makeService() {
  const repo = new InMemoryOccurrenceRepository();
  const situatorRepo = { deletePerson: jest.fn().mockResolvedValue(undefined) };
  const condominiumRepo = { findById: jest.fn() };
  const referenceValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };
  const spacesService = { getReadUrl: jest.fn().mockResolvedValue('https://signed.url/key') };
  const service = new OccurrenceService(
    repo,
    situatorRepo as any,
    condominiumRepo as any,
    referenceValidator as any,
    spacesService as any,
  );

  return { service, repo, situatorRepo, condominiumRepo, spacesService };
}

describe('create', () => {
  let service: OccurrenceService;

  beforeEach(() => {
    ({ service } = makeService());
  });

  it('1. returns occurrence with status OPEN', async () => {
    const result = await service.create(BASE_DTO);

    expect(result.status).toBe('OPEN');
  });

  it('2. persists metadata when provided', async () => {
    const metadata = { notes: 'test' };

    const result = await service.create({ ...BASE_DTO, metadata });

    expect(result.metadata).toEqual(metadata);
  });

  it('3. metadata is null when not provided', async () => {
    const result = await service.create(BASE_DTO);

    expect(result.metadata).toBeNull();
  });
});

describe('findById', () => {
  let service: OccurrenceService;

  beforeEach(() => {
    ({ service } = makeService());
  });

  it('4. returns existing occurrence for same tenant', async () => {
    const created = await service.create(BASE_DTO);

    const found = await service.findById(created.id, BASE_DTO.tenantId);

    expect(found.id).toBe(created.id);
  });

  it('5. throws Occurrence not found when id does not exist', async () => {
    await expect(service.findById('nonexistent-id', BASE_DTO.tenantId)).rejects.toThrow(
      'Occurrence not found',
    );
  });

  it('6. throws Occurrence not found when tenantId differs (IDOR)', async () => {
    const created = await service.create(BASE_DTO);

    await expect(service.findById(created.id, 'tenant-b')).rejects.toThrow('Occurrence not found');
  });
});

describe('findAll', () => {
  let service: OccurrenceService;

  beforeEach(() => {
    ({ service } = makeService());
  });

  it('7. returns only occurrences for the correct tenantId', async () => {
    await service.create(BASE_DTO);
    await service.create({ ...BASE_DTO, tenantId: 'tenant-b' });

    const results = await service.findAll(BASE_DTO.tenantId);

    expect(results).toHaveLength(1);
    expect(results[0].tenantId).toBe(BASE_DTO.tenantId);
  });
});

describe('findByResidentId', () => {
  let service: OccurrenceService;

  beforeEach(() => {
    ({ service } = makeService());
  });

  it('8. returns only occurrences for the correct residentId and tenantId', async () => {
    await service.create(BASE_DTO);
    await service.create({ ...BASE_DTO, residentId: 'res-2' });

    const results = await service.findByResidentId(BASE_DTO.residentId, BASE_DTO.tenantId);

    expect(results).toHaveLength(1);
    expect(results[0].residentId).toBe(BASE_DTO.residentId);
  });
});

describe('findByCondominiumId', () => {
  let service: OccurrenceService;

  beforeEach(() => {
    ({ service } = makeService());
  });

  it('9. returns only occurrences for the correct condominiumId and tenantId', async () => {
    await service.create(BASE_DTO);
    await service.create({ ...BASE_DTO, condominiumId: 'condo-2' });

    const results = await service.findByCondominiumId(BASE_DTO.condominiumId, BASE_DTO.tenantId);

    expect(results).toHaveLength(1);
    expect(results[0].condominiumId).toBe(BASE_DTO.condominiumId);
  });
});

describe('update', () => {
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ service } = makeService());

    const created = await service.create(BASE_DTO);

    occurrenceId = created.id;
  });

  it('1. returns occurrence with updated field when found', async () => {
    const result = await service.update(occurrenceId, BASE_DTO.tenantId, {
      reason: 'updated reason',
    });

    expect(result.reason).toBe('updated reason');
  });

  it('2. throws Occurrence not found when id does not exist', async () => {
    await expect(
      service.update('nonexistent-id', BASE_DTO.tenantId, { reason: 'x' }),
    ).rejects.toThrow('Occurrence not found');
  });
});

describe('resolve', () => {
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ service } = makeService());

    const created = await service.create(BASE_DTO);

    occurrenceId = created.id;
  });

  it('3. OPEN → status becomes RESOLVED and resolvedAt is a Date', async () => {
    const result = await service.resolve(occurrenceId, BASE_DTO.tenantId);

    expect(result.status).toBe('RESOLVED');
    expect(result.resolvedAt).toBeInstanceOf(Date);
  });

  it('4. IN_PROGRESS → status becomes RESOLVED and resolvedAt is a Date', async () => {
    await service.startProgress(occurrenceId, BASE_DTO.tenantId);

    const result = await service.resolve(occurrenceId, BASE_DTO.tenantId);

    expect(result.status).toBe('RESOLVED');
    expect(result.resolvedAt).toBeInstanceOf(Date);
  });

  it('5. RESOLVED → throws Only OPEN or IN_PROGRESS occurrences can be resolved', async () => {
    await service.resolve(occurrenceId, BASE_DTO.tenantId);

    await expect(service.resolve(occurrenceId, BASE_DTO.tenantId)).rejects.toThrow(
      'Only OPEN or IN_PROGRESS occurrences can be resolved',
    );
  });
});

describe('startProgress', () => {
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ service } = makeService());

    const created = await service.create(BASE_DTO);

    occurrenceId = created.id;
  });

  it('6. OPEN → status becomes IN_PROGRESS', async () => {
    const result = await service.startProgress(occurrenceId, BASE_DTO.tenantId);

    expect(result.status).toBe('IN_PROGRESS');
  });

  it('7. IN_PROGRESS → throws Only OPEN occurrences can be moved to IN_PROGRESS', async () => {
    await service.startProgress(occurrenceId, BASE_DTO.tenantId);

    await expect(service.startProgress(occurrenceId, BASE_DTO.tenantId)).rejects.toThrow(
      'Only OPEN occurrences can be moved to IN_PROGRESS',
    );
  });

  it('8. RESOLVED → throws Only OPEN occurrences can be moved to IN_PROGRESS', async () => {
    await service.resolve(occurrenceId, BASE_DTO.tenantId);

    await expect(service.startProgress(occurrenceId, BASE_DTO.tenantId)).rejects.toThrow(
      'Only OPEN occurrences can be moved to IN_PROGRESS',
    );
  });
});

describe('executeBlock', () => {
  let service: OccurrenceService;
  let condominiumRepo: { findById: jest.Mock };
  let situatorRepo: { deletePerson: jest.Mock };
  let blockOccurrenceId: string;

  beforeEach(async () => {
    ({ service, condominiumRepo, situatorRepo } = makeService());

    condominiumRepo.findById.mockResolvedValue({ id: 'condo-1', situatorAccountId: 42 });

    const created = await service.create({ ...BASE_DTO, type: 'BLOQUEIO_EXCLUSAO' });

    blockOccurrenceId = created.id;
  });

  it('1. throws Occurrence not found when occurrenceId is invalid', async () => {
    await expect(service.executeBlock('nonexistent-id', BASE_DTO.tenantId, 99)).rejects.toThrow(
      'Occurrence not found',
    );
  });

  it('2. throws Occurrence is not of type BLOQUEIO_EXCLUSAO for wrong type', async () => {
    const other = await service.create(BASE_DTO);

    await expect(service.executeBlock(other.id, BASE_DTO.tenantId, 99)).rejects.toThrow(
      'Occurrence is not of type BLOQUEIO_EXCLUSAO',
    );
  });

  it('3. throws Occurrence must be OPEN or IN_PROGRESS when already RESOLVED', async () => {
    await service.resolve(blockOccurrenceId, BASE_DTO.tenantId);

    await expect(service.executeBlock(blockOccurrenceId, BASE_DTO.tenantId, 99)).rejects.toThrow(
      'Occurrence must be OPEN or IN_PROGRESS to execute block',
    );
  });

  it('4. throws when condominiumRepo.findById returns null', async () => {
    condominiumRepo.findById.mockResolvedValue(null);

    await expect(service.executeBlock(blockOccurrenceId, BASE_DTO.tenantId, 99)).rejects.toThrow(
      'Condominium does not have a Situator account configured',
    );
  });

  it('5. throws when condominium has no situatorAccountId', async () => {
    condominiumRepo.findById.mockResolvedValue({ id: 'condo-1' });

    await expect(service.executeBlock(blockOccurrenceId, BASE_DTO.tenantId, 99)).rejects.toThrow(
      'Condominium does not have a Situator account configured',
    );
  });

  it('6. calls situatorRepo.deletePerson with correct args', async () => {
    await service.executeBlock(blockOccurrenceId, BASE_DTO.tenantId, 7);

    expect(situatorRepo.deletePerson).toHaveBeenCalledWith(BASE_DTO.tenantId, 42, 7);
  });

  it('7. returns occurrence with status RESOLVED and resolvedAt defined', async () => {
    const result = await service.executeBlock(blockOccurrenceId, BASE_DTO.tenantId, 7);

    expect(result.status).toBe('RESOLVED');
    expect(result.resolvedAt).toBeInstanceOf(Date);
  });
});

describe('addAttachment', () => {
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ service } = makeService());

    const created = await service.create(BASE_DTO);

    occurrenceId = created.id;
  });

  it('8. persists attachment and returns with correct occurrenceId', async () => {
    const result = await service.addAttachment(occurrenceId, BASE_DTO.tenantId, {
      url: 'https://example.com/file.jpg',
      fileType: 'image' as const,
      sizeBytes: 1024,
    });

    expect(result.occurrenceId).toBe(occurrenceId);
  });

  it('9. throws Occurrence not found when occurrenceId does not exist', async () => {
    await expect(
      service.addAttachment('nonexistent-id', BASE_DTO.tenantId, {
        url: 'https://example.com/file.jpg',
        fileType: 'image' as const,
        sizeBytes: 1024,
      }),
    ).rejects.toThrow('Occurrence not found');
  });

  it('10. throws when sizeBytes exceeds 10 MB', async () => {
    await expect(
      service.addAttachment(occurrenceId, BASE_DTO.tenantId, {
        url: 'https://example.com/file.jpg',
        fileType: 'image' as const,
        sizeBytes: 10 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow('File exceeds maximum allowed size of 10 MB');
  });

  it('11. accepts attachment with exactly 10 MB (boundary)', async () => {
    const result = await service.addAttachment(occurrenceId, BASE_DTO.tenantId, {
      url: 'https://example.com/file.jpg',
      fileType: 'image' as const,
      sizeBytes: 10 * 1024 * 1024,
    });

    expect(result.occurrenceId).toBe(occurrenceId);
  });
});

describe('attachment URL expansion', () => {
  it('12. expands attachment key to signed URL on findById', async () => {
    const { service, repo, spacesService } = makeService();
    const created = await service.create(BASE_DTO);

    repo.storage[0].attachments = [
      {
        id: 'att-1',
        occurrenceId: created.id,
        url: 'occurrences/occ-1/uuid.jpg',
        fileType: 'image' as const,
        sizeBytes: 1024,
        createdAt: new Date(),
      },
    ];

    const result = await service.findById(created.id, BASE_DTO.tenantId);

    expect(spacesService.getReadUrl).toHaveBeenCalledWith('occurrences/occ-1/uuid.jpg');
    expect(result.attachments![0].url).toBe('https://signed.url/key');
  });

  it('13. passes through legacy absolute URL without calling getReadUrl', async () => {
    const { service, repo, spacesService } = makeService();
    const created = await service.create(BASE_DTO);
    const legacyUrl = 'https://legacy.example.com/file.jpg';

    repo.storage[0].attachments = [
      {
        id: 'att-2',
        occurrenceId: created.id,
        url: legacyUrl,
        fileType: 'image' as const,
        sizeBytes: 1024,
        createdAt: new Date(),
      },
    ];

    const result = await service.findById(created.id, BASE_DTO.tenantId);

    expect(spacesService.getReadUrl).not.toHaveBeenCalled();
    expect(result.attachments![0].url).toBe(legacyUrl);
  });

  it('14. returns occurrence unchanged when attachments array is empty', async () => {
    const { service, spacesService } = makeService();
    const created = await service.create(BASE_DTO);

    const result = await service.findById(created.id, BASE_DTO.tenantId);

    expect(spacesService.getReadUrl).not.toHaveBeenCalled();
    expect(result.attachments).toEqual([]);
  });
});
