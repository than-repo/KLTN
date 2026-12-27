import {
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { VideoQueue } from './video-queue';
import { ConfigService } from '@nestjs/config';
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  unlink,
} from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { MediaTypeEnum } from 'generated/prisma/enums';

export const MAX_LESSON_VIDEO_BYTES = 1024 ** 3;
export const MAX_LESSON_DOCUMENT_BYTES = 25 * 1024 ** 2;

const formats = new Map([
  ['.mp4', { type: MediaTypeEnum.VIDEO, mimeType: 'video/mp4' }],
  ['.webm', { type: MediaTypeEnum.VIDEO, mimeType: 'video/webm' }],
  ['.pdf', { type: MediaTypeEnum.DOCUMENT, mimeType: 'application/pdf' }],
  [
    '.docx',
    {
      type: MediaTypeEnum.DOCUMENT,
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
  ],
  ['.md', { type: MediaTypeEnum.DOCUMENT, mimeType: 'text/markdown' }],
]);

export function lessonMediaRoot(config: ConfigService) {
  return resolve(
    config.get<string>('LESSON_MEDIA_DIR') || 'storage/lesson-media',
  );
}

export interface StagedLessonFile {
  path: string;
  originalname: string;
  size: number;
}

@Injectable()
export class LessonMediaStorage {
  private readonly root: string;
  private readonly videos: VideoQueue;

  constructor(config: ConfigService) {
    this.root = lessonMediaRoot(config);
    this.videos = new VideoQueue(this.root, config);
  }

  async onModuleInit() {
    await this.videos.resume();
  }

  queueVideo(key: string) {
    return this.videos.enqueue(key);
  }

  openVideoAsset(original: string, name: string) {
    return this.videos.open(original, name);
  }

  async listLibraryVideos(): Promise<string[]> {
    const directory = join(this.root, 'library');
    await mkdir(directory, { recursive: true });
    const entries = await readdir(directory, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && this.isSafeFilename(entry.name))
      .map((entry) => entry.name)
      .filter(
        (name) =>
          formats.get(extname(name).toLowerCase())?.type ===
          MediaTypeEnum.VIDEO,
      )
      .sort((left, right) => left.localeCompare(right));
  }

  async getLibraryVideo(filename: string) {
    if (!this.isSafeFilename(filename)) {
      throw new NotFoundException('Library video not found');
    }

    const key = 'library/' + filename;
    const { path, size } = await this.open(key);
    if (size > MAX_LESSON_VIDEO_BYTES) {
      throw new PayloadTooLargeException('Library video exceeds 1 GiB');
    }
    const format = await this.validate(path, filename, MediaTypeEnum.VIDEO);
    return { key, filename, size, ...format };
  }

  async store(file: StagedLessonFile, id: string, type: MediaTypeEnum) {
    const filename = file.originalname;
    if (!this.isSafeFilename(filename)) {
      throw new UnsupportedMediaTypeException(
        'Use a valid filename of up to 180 characters',
      );
    }

    const format = await this.validate(file.path, filename, type);
    const directory = join(this.root, 'uploads');
    const storedName = id + extname(filename).toLowerCase();
    await mkdir(directory, { recursive: true });
    await rename(file.path, join(directory, storedName));
    return {
      key: 'uploads/' + storedName,
      filename,
      size: file.size,
      ...format,
    };
  }

  async open(key: string) {
    const [directory, filename, extra] = key.split('/');
    if (
      extra !== undefined ||
      !['uploads', 'library'].includes(directory) ||
      !this.isSafeFilename(filename)
    ) {
      throw new NotFoundException('Lesson media not found');
    }

    const path = join(this.root, directory, filename);
    const stat = await lstat(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!stat?.isFile()) throw new NotFoundException('Lesson media not found');
    return { path, size: stat.size };
  }

  async removeUpload(key: string) {
    if (!key.startsWith('uploads/')) return;
    try {
      const { path } = await this.open(key);
      await this.removeStagedFile(path);
      await this.videos.remove(key);
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
    }
  }

  async removeStagedFile(path: string) {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private isSafeFilename(filename: string | undefined): filename is string {
    return Boolean(
      filename &&
      filename.length <= 180 &&
      filename === filename.trim() &&
      filename !== '.' &&
      filename !== '..' &&
      !/[<>:"/\\|?*\p{Cc}]/u.test(filename),
    );
  }

  private async validate(path: string, filename: string, type: MediaTypeEnum) {
    const extension = extname(filename).toLowerCase();
    const format = formats.get(extension);
    if (!format || format.type !== type) {
      throw new UnsupportedMediaTypeException(
        type === MediaTypeEnum.VIDEO
          ? 'Choose an MP4 or WebM video'
          : 'Choose a PDF, DOCX, or Markdown document',
      );
    }

    if (extension === '.md') {
      const buffer = await readFile(path);
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
        if (text.includes('\0')) throw new Error('Invalid Markdown');
      } catch {
        throw new UnsupportedMediaTypeException('Markdown must be UTF-8 text');
      }
      return format;
    }

    const { fileTypeFromFile } = await import('file-type');
    const detected = await fileTypeFromFile(path);
    if (detected?.mime !== format.mimeType) {
      throw new UnsupportedMediaTypeException(
        'File contents do not match the selected format',
      );
    }
    return format;
  }
}
