import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { LessonMediaStorage } from 'src/core/storage/lesson-media/lesson-media.storage';
import { FILE_MEDIA_REPOSITORY } from 'src/features/courses/repositories/file-media.repository.token';
import { FileMediaService } from 'src/features/courses/services/file-media.service';
import { LessonMediaService } from 'src/features/courses/services/lesson-media.service';

jest.mock(
  'generated/prisma/client',
  () => ({ Prisma: {}, PrismaClient: class {} }),
  { virtual: true },
);

const integration = process.env.TEST_FFMPEG ? it : it.skip;
integration(
  'converts an uploaded silent MP4, serves only known assets and deletes derivatives',
  async () => {
    const root = await mkdtemp(join(tmpdir(), 'lesson-hls-'));
    const path = join(root, 'staged');
    const createLocal = jest.fn(
      (_scope: unknown, data: { localStorageKey: string }) => data,
    );
    const config = new ConfigService({
      LESSON_MEDIA_DIR: root,
      FFMPEG_PATH: process.env.TEST_FFMPEG,
    });
    const storage = new LessonMediaStorage(config);
    const module = await Test.createTestingModule({
      providers: [
        LessonMediaService,
        { provide: LessonMediaStorage, useValue: storage },
        { provide: FILE_MEDIA_REPOSITORY, useValue: { createLocal } },
        {
          provide: FileMediaService,
          useValue: { toOwnerFileMediaResponse: (data: unknown) => data },
        },
      ],
    })
      .useMocker(() => ({}))
      .compile();
    try {
      execFileSync(process.env.TEST_FFMPEG!, [
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=blue:size=640x360:rate=10',
        '-t',
        '1',
        '-c:v',
        'libx264',
        '-f',
        'mp4',
        path,
      ]);
      await module
        .get(LessonMediaService)
        .upload(
          { lessonId: 'l', sectionId: 's', courseId: 'c', instructorId: 'i' },
          { path, originalname: 'sample.mp4', size: (await stat(path)).size },
          'VIDEO',
        );
      const key = createLocal.mock.calls[0][1].localStorageKey;
      expect((await storage.open(key)).size).toBeGreaterThan(0);
      for (let i = 0; i < 100; i++) {
        const ready = await storage
          .openVideoAsset(key, 'master.m3u8')
          .catch(() => null);
        if (ready) break;
        await sleep(100);
      }
      const master = await readFile(
        (await storage.openVideoAsset(key, 'master.m3u8')).path,
        'utf8',
      );
      expect(master).toContain('180.m3u8');
      expect(master).toContain('360.m3u8');
      expect(master).not.toContain('480.m3u8');
      expect(
        (await storage.openVideoAsset(key, 'thumbnail.jpg')).mimeType,
      ).toBe('image/jpeg');
      expect(
        (await storage.openVideoAsset(key, '360-000000.ts')).mimeType,
      ).toBe('video/mp2t');
      await expect(
        storage.openVideoAsset(key, '../master.m3u8'),
      ).rejects.toThrow();
      await storage.removeUpload(key);
      await expect(
        storage.openVideoAsset(key, 'master.m3u8'),
      ).rejects.toThrow();
    } finally {
      await module.close();
      await rm(root, { recursive: true, force: true });
    }
  },
  20000,
);
