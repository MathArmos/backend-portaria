import SpacesService from '../SpacesService';
import { Storage } from '@google-cloud/storage';

jest.mock('@google-cloud/storage');

describe('SpacesService', () => {
  let mockSave: jest.Mock;
  let mockGetSignedUrl: jest.Mock;

  beforeEach(() => {
    mockSave = jest.fn().mockResolvedValue(undefined);
    mockGetSignedUrl = jest
      .fn()
      .mockResolvedValue([
        'https://storage.googleapis.com/bucket/occurrences/occ-1/uuid.jpg?sig=abc',
      ]);

    jest.mocked(Storage).mockImplementation(
      () =>
        ({
          bucket: jest.fn().mockReturnValue({
            file: jest.fn().mockReturnValue({
              save: mockSave,
              getSignedUrl: mockGetSignedUrl,
            }),
          }),
        }) as any,
    );
  });

  describe('upload', () => {
    it('1. returns object key without base URL', async () => {
      const service = new SpacesService();

      const result = await service.upload('occ-1', {
        buffer: Buffer.from('data'),
        mimetype: 'image/jpeg',
        originalname: 'photo.jpg',
      });

      expect(result).toMatch(/^occurrences\/occ-1\/.+\.jpg$/);
      expect(result).not.toMatch(/^https?:\/\//);
    });

    it('2. calls save with correct contentType', async () => {
      const service = new SpacesService();

      await service.upload('occ-1', {
        buffer: Buffer.from('data'),
        mimetype: 'image/png',
        originalname: 'photo.png',
      });

      expect(mockSave).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({ contentType: 'image/png' }),
      );
    });
  });

  describe('getReadUrl', () => {
    it('3. calls getSignedUrl with version v4, action read, and expires ~now+ttl', async () => {
      const service = new SpacesService();
      const before = Date.now();

      await service.getReadUrl('occurrences/occ-1/uuid.jpg');

      const after = Date.now();
      const call = mockGetSignedUrl.mock.calls[0][0] as any;

      expect(call).toMatchObject({ version: 'v4', action: 'read' });
      expect(call.expires).toBeGreaterThanOrEqual(before + 900 * 1000);
      expect(call.expires).toBeLessThanOrEqual(after + 900 * 1000);
    });

    it('4. returns the signed URL string from GCS response', async () => {
      const service = new SpacesService();

      const url = await service.getReadUrl('occurrences/occ-1/uuid.jpg');

      expect(url).toBe('https://storage.googleapis.com/bucket/occurrences/occ-1/uuid.jpg?sig=abc');
    });

    it('5. TTL defaults to 900 seconds when env var is absent', async () => {
      const saved = process.env.GCS_SIGNED_URL_TTL_SECONDS;
      delete process.env.GCS_SIGNED_URL_TTL_SECONDS;

      const service = new SpacesService();
      const before = Date.now();

      await service.getReadUrl('occurrences/occ-1/uuid.jpg');

      const { expires } = mockGetSignedUrl.mock.calls[0][0] as any;

      expect(expires).toBeGreaterThanOrEqual(before + 900 * 1000);
      expect(expires).toBeLessThanOrEqual(before + 901 * 1000);

      process.env.GCS_SIGNED_URL_TTL_SECONDS = saved;
    });

    it('6. TTL is read from GCS_SIGNED_URL_TTL_SECONDS env variable', async () => {
      process.env.GCS_SIGNED_URL_TTL_SECONDS = '300';

      const service = new SpacesService();
      const before = Date.now();

      await service.getReadUrl('occurrences/occ-1/uuid.jpg');

      const { expires } = mockGetSignedUrl.mock.calls[0][0] as any;

      expect(expires).toBeGreaterThanOrEqual(before + 300 * 1000);
      expect(expires).toBeLessThanOrEqual(before + 301 * 1000);

      delete process.env.GCS_SIGNED_URL_TTL_SECONDS;
    });
  });
});
