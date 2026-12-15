import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  FEEDBACK_VISIBILITIES,
  PUBLIC_FEEDBACK_PUBLICATIONS,
  type CourseFeedbackInput,
  type FeedbackVisibility,
  type PublicFeedbackPublication,
} from '../interfaces/feedback.repository.interface';

export class SubmitCourseFeedbackDto implements CourseFeedbackInput {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(2000)
  comment?: string;

  @ApiPropertyOptional({
    enum: [...PUBLIC_FEEDBACK_PUBLICATIONS],
    description: 'Omit to keep the comment private.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(PUBLIC_FEEDBACK_PUBLICATIONS)
  publication?: PublicFeedbackPublication;
}

const MAX_FEEDBACK_PAGE_SIZE = 50;
const MAX_FEEDBACK_PAGE =
  Math.floor(Number.MAX_SAFE_INTEGER / MAX_FEEDBACK_PAGE_SIZE) + 1;

export class FeedbackPaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: MAX_FEEDBACK_PAGE })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_FEEDBACK_PAGE)
  page = 1;

  @ApiPropertyOptional({
    default: 20,
    minimum: 1,
    maximum: MAX_FEEDBACK_PAGE_SIZE,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_FEEDBACK_PAGE_SIZE)
  limit = 20;
}

export class SetFeedbackVisibilityDto {
  @ApiProperty({ enum: [...FEEDBACK_VISIBILITIES] })
  @IsIn(FEEDBACK_VISIBILITIES)
  visibility!: FeedbackVisibility;
}
