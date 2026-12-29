import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CloudinaryService } from 'src/core/storage/cloudinary/cloudinary.service';
import { UploadService } from 'src/features/upload/upload.service';

jest.mock('src/core/storage/cloudinary/cloudinary.service', () => ({
  CloudinaryService: class {},
}));

describe('UploadService', () => {
  const cloud: jest.Mocked<
    Pick<CloudinaryService, 'generateSignature' | 'uploadImage'>
  > = {
    generateSignature: jest.fn().mockReturnValue('signature'),
    uploadImage: jest.fn(),
  };
  const service = new UploadService(
    cloud as unknown as CloudinaryService,
    new ConfigService({
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
    }),
  );
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(1700000000000);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['image', 'elearning_images'],
    ['video', 'elearning_videos'],
    ['raw', 'elearning_documents'],
  ] as const)(
    'signs the %s preset and requested destination',
    (resourceType, preset) => {
      const result = service.getUploadSignature({
        entityType: 'course',
        entityId: 'c1',
        resourceType,
        subFolder: 'content',
        publicId: 'asset',
      });
      expect(cloud.generateSignature).toHaveBeenCalledWith({
        folder: 'elearning/courses/c1/content',
        upload_preset: preset,
        public_id: 'asset',
      });
      expect(result).toEqual({
        signature: 'signature',
        cloudName: 'test-cloud',
        apiKey: 'test-key',
        timestamp: 1700000000,
        resourceType,
        uploadPreset: preset,
        folder: 'elearning/courses/c1/content',
      });
    },
  );

  it('omits optional identifiers from the signed parameters when absent', () => {
    service.getUploadSignature({
      entityType: 'lesson',
      entityId: 'l1',
      resourceType: 'video',
    });
    expect(cloud.generateSignature).toHaveBeenCalledWith({
      folder: 'elearning/lessons/l1',
      upload_preset: 'elearning_videos',
    });
  });

  it('rejects user uploads through the generic signing endpoint', () => {
    expect(() =>
      service.getUploadSignature({
        entityType: 'user',
        entityId: 'u1',
        resourceType: 'image',
      }),
    ).toThrow(BadRequestException);
    expect(cloud.generateSignature).not.toHaveBeenCalled();
  });

  it('scopes avatar uploads to the supplied user and returns the URL', async () => {
    const data = Buffer.from('avatar');
    cloud.uploadImage.mockResolvedValue('https://example.com/avatar.png');
    await expect(service.uploadAvatar('u1', data)).resolves.toEqual({
      avatarUrl: 'https://example.com/avatar.png',
    });
    expect(cloud.uploadImage).toHaveBeenCalledWith(
      data,
      'elearning/users/u1/avatar',
    );
  });
});
