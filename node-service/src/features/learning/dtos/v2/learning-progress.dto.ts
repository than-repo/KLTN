import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  Matches,
} from 'class-validator';

const MAX_UNSIGNED_INT = 4_294_967_295;

export class LessonProgressQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  mediaId?: string;
}

export class SavePlaybackDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  mediaId!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  mediaVersion!: string;

  @ApiProperty({ minimum: 0, maximum: MAX_UNSIGNED_INT })
  @IsInt()
  @Min(0)
  @Max(MAX_UNSIGNED_INT)
  positionSeconds!: number;

  @ApiProperty({ minimum: 0, maximum: MAX_UNSIGNED_INT })
  @IsInt()
  @Min(0)
  @Max(MAX_UNSIGNED_INT)
  expectedRevision!: number;
}

export class LearningPlaybackDto {
  @ApiProperty({ format: 'uuid' })
  mediaId!: string;

  @ApiProperty({ type: Date })
  mediaVersion!: Date;

  @ApiProperty()
  positionSeconds!: number;

  @ApiProperty()
  revision!: number;
}

export class LearningLessonProgressDto {
  @ApiProperty({ type: Date, nullable: true })
  completedAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  mediaVersion!: Date | null;

  @ApiProperty({ type: LearningPlaybackDto, nullable: true })
  playback!: LearningPlaybackDto | null;

  @ApiProperty()
  playbackRevision!: number;
}

export class LearningCourseProgressDto {
  @ApiProperty()
  completedLessons!: number;

  @ApiProperty()
  totalLessons!: number;

  @ApiProperty()
  progressPercentage!: number;

  @ApiProperty({ type: [String] })
  completedLessonIds!: string[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resumeLessonId!: string | null;
}
