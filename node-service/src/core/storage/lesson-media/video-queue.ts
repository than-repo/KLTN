import { Logger, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstat, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const upload = /^uploads\/([a-f0-9-]{36})\.mp4$/;
const asset = /^(?:master\.m3u8|thumbnail\.jpg|\d{1,4}(?:\.m3u8|-\d+\.ts))$/;
const input = ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov'];
type Track = {
  width: number;
  height: number;
  side_data_list?: { rotation?: number }[];
};

export class VideoQueue {
  private readonly log = new Logger(VideoQueue.name);
  private readonly base: string;
  private readonly ffmpeg: string;
  private readonly ffprobe: string;
  private tail = Promise.resolve();

  constructor(
    private readonly root: string,
    config: ConfigService,
  ) {
    this.base = join(root, 'hls');
    const binary = (name: string) => {
      const bundled = resolve(
        '.tools',
        name + (process.platform === 'win32' ? '.exe' : ''),
      );
      return (
        config.get<string>(name.toUpperCase() + '_PATH') ||
        (existsSync(bundled) ? bundled : name)
      );
    };
    this.ffmpeg = binary('ffmpeg');
    this.ffprobe = binary('ffprobe');
  }

  // Pending markers survive process restarts. One encoder per API instance.
  async resume() {
    const names = await readdir(this.base).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
        return [];
      },
    );
    for (const name of names) {
      const id = /^([a-f0-9-]{36})\.pending$/.exec(name)?.[1];
      if (id) this.schedule(id);
    }
  }

  async enqueue(key: string) {
    const id = upload.exec(key)?.[1];
    if (!id) return;
    await mkdir(this.base, { recursive: true });
    await writeFile(join(this.base, id + '.pending'), '');
    this.schedule(id);
  }

  private schedule(id: string) {
    this.tail = this.tail
      .then(() => this.process(id))
      .catch((error: Error) => {
        this.log.error(
          'Video conversion failed for ' +
            id +
            ': ' +
            error.message.slice(0, 500),
        );
      });
  }

  async remove(key: string) {
    const id = upload.exec(key)?.[1];
    if (!id) return;
    await rm(join(this.base, id + '.pending'), { force: true });
    await rm(join(this.base, id), { recursive: true, force: true });
  }

  async open(key: string, name: string) {
    const id = upload.exec(key)?.[1];
    if (!id || !asset.test(name)) throw new NotFoundException();
    const path = join(this.base, id, name);
    const stat = await lstat(path).catch(() => null);
    if (!stat?.isFile()) throw new NotFoundException();
    const mimeType = name.endsWith('.ts')
      ? 'video/mp2t'
      : name.endsWith('.jpg')
        ? 'image/jpeg'
        : 'application/vnd.apple.mpegurl';
    return { path, mimeType, filename: name, download: false };
  }

  private async process(id: string) {
    const marker = join(this.base, id + '.pending');
    const source = join(this.root, 'uploads', id + '.mp4');
    const dest = join(this.base, id);
    const work = dest + '.working';
    if (!existsSync(marker)) return;
    await rm(work, { recursive: true, force: true });
    if (existsSync(source) && !existsSync(dest)) {
      await mkdir(work);
      try {
        await this.encode(source, work);
        if (existsSync(marker) && existsSync(source)) {
          await rename(work, dest);
          if (!existsSync(marker))
            await rm(dest, { recursive: true, force: true });
        }
      } finally {
        await rm(work, { recursive: true, force: true });
      }
    }
    await rm(marker, { force: true });
  }

  private async encode(source: string, cwd: string) {
    const { stdout } = await run(
      this.ffprobe,
      [
        ...input,
        '-select_streams',
        'V:0',
        '-show_entries',
        'stream=width,height:stream_side_data=rotation',
        '-of',
        'json',
        source,
      ],
      { timeout: 30000 },
    );
    const track = (JSON.parse(stdout) as { streams: Track[] }).streams[0];
    if (
      !track?.width ||
      !track.height ||
      track.width * track.height > 4096 * 4096
    )
      throw new Error('Invalid or oversized video');
    const rotated = track.side_data_list?.some(
      (s) => Math.abs(s.rotation ?? 0) === 90,
    );
    const [w, h] = rotated
      ? [track.height, track.width]
      : [track.width, track.height];
    const max = Math.floor(Math.min(h, 1080, (1920 * h) / w) / 2) * 2;
    if (max < 2) throw new Error('Invalid video dimensions');
    const encode = (args: string[]) =>
      run(
        this.ffmpeg,
        [
          '-nostdin',
          ...input,
          '-threads',
          '2',
          '-i',
          source,
          '-map',
          '0:V:0',
          '-map_metadata',
          '-1',
          '-threads',
          '2',
          ...args,
        ],
        { cwd, timeout: 4 * 3600000, killSignal: 'SIGKILL' },
      );
    await encode([
      '-frames:v',
      '1',
      '-vf',
      "scale='min(640,iw)':-2,thumbnail=30",
      '-q:v',
      '3',
      'thumbnail.jpg',
    ]);
    const master = [
      '#EXTM3U',
      '#EXT-X-VERSION:3',
      '#EXT-X-INDEPENDENT-SEGMENTS',
    ];
    for (const height of [
      ...[180, 360, 480, 720].filter((v) => v < max),
      max,
    ]) {
      const width = Math.max(2, Math.round((w * height) / h / 2) * 2);
      const rate =
        height <= 180
          ? 300
          : height <= 360
            ? 800
            : height <= 480
              ? 1400
              : height <= 720
                ? 2800
                : 5000;
      await encode([
        '-map',
        '0:a:0?',
        '-vf',
        'scale=' + width + ':' + height + ',setsar=1',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '22',
        '-maxrate',
        rate + 'k',
        '-bufsize',
        rate * 2 + 'k',
        '-force_key_frames',
        'expr:gte(t,n_forced*4)',
        '-sc_threshold',
        '0',
        '-c:a',
        'aac',
        '-ac',
        '2',
        '-b:a',
        '128k',
        '-f',
        'hls',
        '-hls_time',
        '4',
        '-hls_playlist_type',
        'vod',
        '-hls_flags',
        'independent_segments',
        '-hls_segment_filename',
        height + '-%06d.ts',
        height + '.m3u8',
      ]);
      master.push(
        '#EXT-X-STREAM-INF:BANDWIDTH=' +
          (rate + 128) * 1200 +
          ',RESOLUTION=' +
          width +
          'x' +
          height,
        height + '.m3u8',
      );
    }
    await writeFile(join(cwd, 'master.m3u8'), master.join('\n') + '\n');
  }
}
