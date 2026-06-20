import OccurrenceController from '../controllers/OccurrenceController';
import OccurrenceService from '../services/OccurrenceService';
import InMemoryOccurrenceRepository from '../repositories/in-memory/InMemoryOccurrenceRepository';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../lib/errors/ErrorHandler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));

const TENANT = 'tenant-a';

const VALID_BODY = {
  condominiumId: '550e8400-e29b-41d4-a716-446655440000',
  residentId: '550e8400-e29b-41d4-a716-446655440001',
  type: 'SOLICITACAO_CONTROLE',
  createdBy: 'AGENT',
};

const mockResponse = () => {
  const res: any = {};

  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.type = jest.fn().mockReturnValue(res);

  return res;
};

function makeController() {
  const repo = new InMemoryOccurrenceRepository();
  const situatorRepo = { deletePerson: jest.fn().mockResolvedValue(undefined) };
  const condominiumRepo = { findById: jest.fn() };
  const referenceValidator = { assertReferences: jest.fn().mockResolvedValue(undefined) };
  const spacesService = {
    upload: jest.fn(),
    getReadUrl: jest.fn().mockResolvedValue('https://signed.url/key'),
  };
  const service = new OccurrenceService(
    repo,
    situatorRepo as any,
    condominiumRepo as any,
    referenceValidator as any,
    spacesService as any,
  );
  const controller = new OccurrenceController(service, spacesService as any);

  return { controller, repo, service, situatorRepo, condominiumRepo, spacesService };
}

describe('POST / (create)', () => {
  let controller: OccurrenceController;

  beforeEach(() => {
    ({ controller } = makeController());
  });

  it('1. valid body → 201 with occurrence status OPEN', async () => {
    const req: any = { body: VALID_BODY, params: {}, tenantId: TENANT };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'OPEN' }));
  });

  it('2. body without condominiumId → 400 with message', async () => {
    const { condominiumId: _, ...body } = VALID_BODY;
    const req: any = { body, params: {}, tenantId: TENANT };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });

  it('3. body with type INVALIDO → 400 with message', async () => {
    const req: any = { body: { ...VALID_BODY, type: 'INVALIDO' }, params: {}, tenantId: TENANT };
    const res = mockResponse();

    await controller.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });
});

describe('GET /:id (findById)', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;

  beforeEach(() => {
    ({ controller, service } = makeController());
  });

  it('4. existing id for same tenant → 200 with occurrence', async () => {
    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: { id: created.id }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: created.id }));
  });

  it('5. non-existent id → 404 with message Occurrence not found', async () => {
    const req: any = { body: {}, params: { id: 'nonexistent-id' }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Occurrence not found' });
  });

  it('6. id from another tenant → 404 (IDOR guard)', async () => {
    const created = await service.create({
      tenantId: 'tenant-b',
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: { id: created.id }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe('GET / (findAll)', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;

  beforeEach(() => {
    ({ controller, service } = makeController());
  });

  it('1. returns 200 with array containing occurrence for correct tenant', async () => {
    await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: {}, tenantId: TENANT };
    const res = mockResponse();

    await controller.findAll(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    const payload = res.json.mock.calls[0][0];

    expect(Array.isArray(payload)).toBe(true);
    expect(payload).toHaveLength(1);
  });

  it('2. does not return occurrences from another tenant', async () => {
    await service.create({
      tenantId: 'tenant-b',
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: {}, tenantId: TENANT };
    const res = mockResponse();

    await controller.findAll(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    const payload = res.json.mock.calls[0][0];

    expect(payload).toHaveLength(0);
  });
});

describe('GET /resident/:residentId (findByResidentId)', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;

  beforeEach(() => {
    ({ controller, service } = makeController());
  });

  it('3. returns 200 with occurrences filtered by correct residentId', async () => {
    await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: 'res-1',
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });
    await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: 'res-2',
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: { residentId: 'res-1' }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findByResidentId(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    const payload = res.json.mock.calls[0][0];

    expect(payload).toHaveLength(1);
    expect(payload[0].residentId).toBe('res-1');
  });

  it('4. does not return occurrences from another residentId', async () => {
    await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: 'res-2',
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: { residentId: 'res-1' }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findByResidentId(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    const payload = res.json.mock.calls[0][0];

    expect(payload).toHaveLength(0);
  });
});

describe('GET /condominium/:condominiumId (findByCondominiumId)', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;

  beforeEach(() => {
    ({ controller, service } = makeController());
  });

  it('5. returns 200 with occurrences filtered by correct condominiumId', async () => {
    await service.create({
      tenantId: TENANT,
      condominiumId: 'condo-1',
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });
    await service.create({
      tenantId: TENANT,
      condominiumId: 'condo-2',
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: {}, params: { condominiumId: 'condo-1' }, tenantId: TENANT };
    const res = mockResponse();

    await controller.findByCondominiumId(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    const payload = res.json.mock.calls[0][0];

    expect(payload).toHaveLength(1);
    expect(payload[0].condominiumId).toBe('condo-1');
  });
});

describe('PATCH /:id (update)', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ controller, service } = makeController());

    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    occurrenceId = created.id;
  });

  it('6. body with status IN_PROGRESS → 200 with updated occurrence', async () => {
    const req: any = {
      body: { status: 'IN_PROGRESS' },
      params: { id: occurrenceId },
      tenantId: TENANT,
    };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'IN_PROGRESS' }));
  });

  it('7. body with extra field → 400 ValidationError', async () => {
    const req: any = { body: { foo: 'bar' }, params: { id: occurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });

  it('8. non-existent id → 404', async () => {
    const req: any = {
      body: { status: 'IN_PROGRESS' },
      params: { id: 'nonexistent-id' },
      tenantId: TENANT,
    };
    const res = mockResponse();

    await controller.update(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe('PATCH /:id/resolve', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ controller, service } = makeController());

    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    occurrenceId = created.id;
  });

  it('1. OPEN occurrence → 200 with status RESOLVED', async () => {
    const req: any = { body: {}, params: { id: occurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.resolve(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'RESOLVED' }));
  });

  it('2. non-existent id → 404', async () => {
    const req: any = { body: {}, params: { id: 'nonexistent-id' }, tenantId: TENANT };
    const res = mockResponse();

    await controller.resolve(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('3. already RESOLVED → 409 with correct message', async () => {
    await service.resolve(occurrenceId, TENANT);

    const req: any = { body: {}, params: { id: occurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.resolve(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Only OPEN or IN_PROGRESS occurrences can be resolved',
    });
  });
});

describe('PATCH /:id/start-progress', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;
  let occurrenceId: string;

  beforeEach(async () => {
    ({ controller, service } = makeController());

    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    occurrenceId = created.id;
  });

  it('4. OPEN occurrence → 200 with status IN_PROGRESS', async () => {
    const req: any = { body: {}, params: { id: occurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.startProgress(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'IN_PROGRESS' }));
  });

  it('5. IN_PROGRESS occurrence → 409', async () => {
    await service.startProgress(occurrenceId, TENANT);

    const req: any = { body: {}, params: { id: occurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.startProgress(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});

describe('PATCH /:id/execute-block', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;
  let condominiumRepo: { findById: jest.Mock };
  let blockOccurrenceId: string;

  beforeEach(async () => {
    ({ controller, service, condominiumRepo } = makeController());

    condominiumRepo.findById.mockResolvedValue({ id: 'condo-1', situatorAccountId: 42 });

    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'BLOQUEIO_EXCLUSAO',
      createdBy: 'AGENT',
    });

    blockOccurrenceId = created.id;
  });

  it('6. valid body + BLOQUEIO_EXCLUSAO OPEN → 200 with status RESOLVED', async () => {
    const req: any = {
      body: { situatorPersonId: 1 },
      params: { id: blockOccurrenceId },
      tenantId: TENANT,
    };
    const res = mockResponse();

    await controller.executeBlock(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'RESOLVED' }));
  });

  it('7. body without situatorPersonId → 400 ValidationError', async () => {
    const req: any = { body: {}, params: { id: blockOccurrenceId }, tenantId: TENANT };
    const res = mockResponse();

    await controller.executeBlock(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });

  it('8. occurrence with different type → 409', async () => {
    const other = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { body: { situatorPersonId: 1 }, params: { id: other.id }, tenantId: TENANT };
    const res = mockResponse();

    await controller.executeBlock(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('9. already RESOLVED occurrence → 409', async () => {
    await service.resolve(blockOccurrenceId, TENANT);

    const req: any = {
      body: { situatorPersonId: 1 },
      params: { id: blockOccurrenceId },
      tenantId: TENANT,
    };
    const res = mockResponse();

    await controller.executeBlock(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});

describe('POST /:id/attachments (uploadAttachment) — GR-3', () => {
  let controller: OccurrenceController;
  let service: OccurrenceService;
  let spacesService: { upload: jest.Mock; getReadUrl: jest.Mock };
  let occurrenceId: string;

  const makeFile = (mimetype: string, size = 1024) => ({
    buffer: Buffer.from('data'),
    mimetype,
    originalname: 'f',
    size,
  });

  beforeEach(async () => {
    ({ controller, service, spacesService } = makeController());
    spacesService.upload.mockResolvedValue('occ/key');

    const created = await service.create({
      tenantId: TENANT,
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    occurrenceId = created.id;
  });

  it('1. missing id → 404 and never writes to GCS', async () => {
    const req: any = {
      params: { id: 'nonexistent-id' },
      tenantId: TENANT,
      file: makeFile('image/png'),
    };
    const res = mockResponse();

    await controller.uploadAttachment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(spacesService.upload).not.toHaveBeenCalled();
  });

  it('2. foreign-tenant id → 404 and never writes to GCS', async () => {
    const foreign = await service.create({
      tenantId: 'tenant-b',
      condominiumId: VALID_BODY.condominiumId,
      residentId: VALID_BODY.residentId,
      type: 'SOLICITACAO_CONTROLE',
      createdBy: 'AGENT',
    });

    const req: any = { params: { id: foreign.id }, tenantId: TENANT, file: makeFile('image/png') };
    const res = mockResponse();

    await controller.uploadAttachment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(spacesService.upload).not.toHaveBeenCalled();
  });

  it('3. disallowed MIME → 415 and never writes to GCS', async () => {
    const req: any = {
      params: { id: occurrenceId },
      tenantId: TENANT,
      file: makeFile('application/x-msdownload'),
    };
    const res = mockResponse();

    await controller.uploadAttachment(req, res);

    expect(res.status).toHaveBeenCalledWith(415);
    expect(spacesService.upload).not.toHaveBeenCalled();
  });

  it('4. no file → 400 and never writes to GCS', async () => {
    const req: any = { params: { id: occurrenceId }, tenantId: TENANT, file: undefined };
    const res = mockResponse();

    await controller.uploadAttachment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(spacesService.upload).not.toHaveBeenCalled();
  });

  it('5. valid file + owned occurrence → 201, uploads once, persists key', async () => {
    const req: any = {
      params: { id: occurrenceId },
      tenantId: TENANT,
      file: makeFile('image/png'),
    };
    const res = mockResponse();

    await controller.uploadAttachment(req, res);

    expect(spacesService.upload).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'occ/key', fileType: 'image' }),
    );
  });
});
