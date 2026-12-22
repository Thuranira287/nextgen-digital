import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { StorageService } from '../storage.service';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn((_opts: any, callback: any) => {
        const fakeStream = {
          end: (_buffer: Buffer) => {
            callback(null, {
              secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/ngdh/avatars/abc123.jpg',
              public_id: 'ngdh/avatars/abc123',
              width: 200,
              height: 200,
              bytes: 12345,
            });
          },
        };
        return fakeStream;
      }),
      destroy: jest.fn().mockResolvedValue({ result: 'ok' }),
    },
  },
}));

describe('StorageService', () => {
  let service: StorageService;
  let configuredValues: Record<string, string>;

  beforeEach(async () => {
    configuredValues = {
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key123',
      CLOUDINARY_API_SECRET: 'secret456',
    };
    const moduleRef = await Test.createTestingModule({
      providers: [StorageService, { provide: ConfigService, useValue: { get: (k: string) => configuredValues[k] } }],
    }).compile();
    service = moduleRef.get(StorageService);
  });

  it('rejects a disallowed file type before ever contacting Cloudinary', async () => {
    await expect(
      service.uploadImage({ buffer: Buffer.from('fake pdf'), mimetype: 'application/pdf', size: 1000 }, 'avatars'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a file over the 5MB limit before ever contacting Cloudinary', async () => {
    await expect(
      service.uploadImage({ buffer: Buffer.alloc(10), mimetype: 'image/png', size: 6 * 1024 * 1024 }, 'avatars'),
    ).rejects.toThrow(/too large/);
  });

  it('throws a clear, actionable error when Cloudinary credentials are not configured', async () => {
    configuredValues = {};
    const moduleRef = await Test.createTestingModule({
      providers: [StorageService, { provide: ConfigService, useValue: { get: (k: string) => configuredValues[k] } }],
    }).compile();
    const unconfigured = moduleRef.get(StorageService);

    await expect(
      unconfigured.uploadImage({ buffer: Buffer.alloc(10), mimetype: 'image/png', size: 100 }, 'avatars'),
    ).rejects.toThrow(/not configured/);
  });

  it('uploads a valid image and returns the secure URL and public id', async () => {
    const result = await service.uploadImage({ buffer: Buffer.from('fake png bytes'), mimetype: 'image/png', size: 1000 }, 'avatars');

    expect(result.url).toBe('https://res.cloudinary.com/demo/image/upload/v1/ngdh/avatars/abc123.jpg');
    expect(result.publicId).toBe('ngdh/avatars/abc123');
    expect(result.bytes).toBe(12345);
  });
});
