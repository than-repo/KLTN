import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, Matches } from 'class-validator';
import { PaginationMetaDto } from '../paginated-response.dto';
import { ReviewerCourseQueryDto } from './reviewer-course-query.dto';
import {
  REVIEW_DECISION_STATUSES,
  type ReviewDecisionStatus,
} from './reviewer-course-review.dto';

export class ReviewHistoryQueryDto extends PickType(ReviewerCourseQueryDto, [
  'page',
  'limit',
  'sortDirection',
]) {
  @ApiPropertyOptional({
    description: 'Search course titles and instructor names',
  })
  @IsOptional()
  @Matches(/^.{1,100}$/u)
  search?: string;

  @ApiPropertyOptional({ enum: REVIEW_DECISION_STATUSES })
  @IsOptional()
  @IsIn([...REVIEW_DECISION_STATUSES])
  reviewStatus?: ReviewDecisionStatus;

  @ApiPropertyOptional({
    description: 'Inclusive start with time zone',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  from?: string;

  @ApiPropertyOptional({
    description: 'Exclusive end with time zone',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  until?: string;
}

export class ReviewHistoryItemDto {
  @Expose()
  @ApiProperty()
  reviewId!: string;

  @Expose()
  @ApiProperty()
  courseId!: string;

  @Expose()
  @ApiProperty()
  title!: string;

  @Expose()
  @ApiProperty({ type: [String] })
  instructors!: string[];

  @Expose()
  @ApiProperty({ enum: REVIEW_DECISION_STATUSES })
  reviewStatus!: ReviewDecisionStatus;

  @Expose()
  @ApiProperty()
  submittedAt!: Date;

  @Expose()
  @ApiProperty()
  reviewedAt!: Date;
}

export class ReviewHistoryDetailDto extends ReviewHistoryItemDto {
  @Expose()
  @ApiProperty({ type: String, nullable: true })
  reviewNote!: string | null;
}

export class ReviewHistoryPageDto {
  @ApiProperty({ type: [ReviewHistoryItemDto] })
  @Type(() => ReviewHistoryItemDto)
  data!: ReviewHistoryItemDto[];

  @ApiProperty()
  meta!: PaginationMetaDto;
}
