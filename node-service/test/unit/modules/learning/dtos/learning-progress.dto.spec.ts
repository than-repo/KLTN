import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SavePlaybackDto } from '../../../../../src/features/learning/dtos/v2/learning-progress.dto';

describe(SavePlaybackDto.name, () => {
  function validateMediaVersion(mediaVersion: string) {
    return validateSync(
      plainToInstance(SavePlaybackDto, {
        mediaId: '44444444-4444-4444-8444-444444444444',
        mediaVersion,
        positionSeconds: 20,
        expectedRevision: 0,
      }),
    );
  }

  it.each([
    '2026-W50-6T12:00:00Z',
    '2026-346T12:00:00Z',
    '2026-02-30T12:00:00Z',
  ])('rejects an invalid playback timestamp %s', (timestamp) => {
    expect(validateMediaVersion(timestamp)).toEqual([
      expect.objectContaining({ property: 'mediaVersion' }),
    ]);
  });

  it.each(['2026-12-12T12:00:00.000Z', '2026-12-12T19:00:00+07:00'])(
    'accepts a valid playback timestamp %s',
    (timestamp) => {
      expect(validateMediaVersion(timestamp)).toEqual([]);
    },
  );
});
