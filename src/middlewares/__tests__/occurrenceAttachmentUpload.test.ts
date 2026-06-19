/**
 * GR-3.4 — the occurrence attachment upload middleware maps multer's
 * LIMIT_FILE_SIZE rejection to a clean 413; other errors flow to next().
 */

import multer from 'multer';

// Mock multer so we control the callback error without crafting a real
// oversize multipart body. The mock preserves multer.MulterError.
const mockSingle = jest.fn();

jest.mock('multer', () => {
  const fn: any = jest.fn(() => ({ single: () => mockSingle }));
  fn.memoryStorage = jest.fn(() => ({}));
  // Real-ish MulterError carrying a `code`.
  fn.MulterError = class MulterError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.name = 'MulterError';
      this.code = code;
    }
  };
  return { __esModule: true, default: fn };
});

import { occurrenceAttachmentUpload } from '../occurrenceAttachmentUpload';

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('occurrenceAttachmentUpload', () => {
  afterEach(() => jest.clearAllMocks());

  it('LIMIT_FILE_SIZE → 413, does not call next', () => {
    mockSingle.mockImplementation((_req, _res, cb) =>
      cb(new (multer as any).MulterError('LIMIT_FILE_SIZE')),
    );

    const req: any = {};
    const res = mockResponse();
    const next = jest.fn();

    occurrenceAttachmentUpload(req, res, next);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(next).not.toHaveBeenCalled();
  });

  it('other error → forwarded to next', () => {
    const boom = new Error('boom');
    mockSingle.mockImplementation((_req, _res, cb) => cb(boom));

    const req: any = {};
    const res = mockResponse();
    const next = jest.fn();

    occurrenceAttachmentUpload(req, res, next);

    expect(next).toHaveBeenCalledWith(boom);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('no error → next() with no args', () => {
    mockSingle.mockImplementation((_req, _res, cb) => cb(undefined));

    const req: any = {};
    const res = mockResponse();
    const next = jest.fn();

    occurrenceAttachmentUpload(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(res.status).not.toHaveBeenCalled();
  });
});
