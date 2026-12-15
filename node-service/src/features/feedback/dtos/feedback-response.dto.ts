import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { PaginationMetaDto } from '../../courses/dtos/paginated-response.dto';
import {
  FEEDBACK_VISIBILITIES,
  PUBLIC_FEEDBACK_PUBLICATIONS,
  type FeedbackPublication,
  type FeedbackVisibility,
  type PublicFeedbackPublication,
} from '../interfaces/feedback.repository.interface';

export const PUBLIC_FEEDBACK_GROUP = 'feedback:public';
export const ADMIN_FEEDBACK_GROUP = 'feedback:admin';
const allGroups = [PUBLIC_FEEDBACK_GROUP, ADMIN_FEEDBACK_GROUP];

class CourseFeedbackDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @Expose({ groups: allGroups })
  rating!: number;

  @ApiProperty({ type: String, nullable: true })
  @Expose({ groups: allGroups })
  comment!: string | null;

  @ApiProperty({ type: Date })
  @Expose({ groups: allGroups })
  submittedAt!: Date;
}

export class FeedbackReviewerDto {
  @ApiProperty()
  @Expose({ groups: [PUBLIC_FEEDBACK_GROUP] })
  displayName!: string;
}

export class PublicCourseFeedbackDto extends CourseFeedbackDto {
  @ApiProperty({ enum: [...PUBLIC_FEEDBACK_PUBLICATIONS] })
  @Expose({ groups: [PUBLIC_FEEDBACK_GROUP] })
  publication!: PublicFeedbackPublication;

  @ApiProperty({ type: FeedbackReviewerDto, nullable: true })
  @Type(() => FeedbackReviewerDto)
  @Expose({ groups: [PUBLIC_FEEDBACK_GROUP] })
  reviewer!: FeedbackReviewerDto | null;
}

export class AdminCourseFeedbackDto extends CourseFeedbackDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ groups: [ADMIN_FEEDBACK_GROUP] })
  learnerId!: string;

  @ApiProperty({ enum: ['PRIVATE', ...PUBLIC_FEEDBACK_PUBLICATIONS] })
  @Expose({ groups: [ADMIN_FEEDBACK_GROUP] })
  publication!: FeedbackPublication;

  @ApiProperty({ enum: [...FEEDBACK_VISIBILITIES] })
  @Expose({ groups: [ADMIN_FEEDBACK_GROUP] })
  visibility!: FeedbackVisibility;
}

class CourseRatingDto {
  @ApiProperty({ type: Number, nullable: true, minimum: 1, maximum: 5 })
  averageRating!: number | null;

  @ApiProperty({ minimum: 0 })
  ratingCount!: number;
}

export class CourseRatingSummaryDto extends CourseRatingDto {
  @ApiProperty({ format: 'uuid' })
  courseId!: string;
}

export class PublicFeedbackPageDto extends CourseRatingDto {
  @ApiProperty({ type: PublicCourseFeedbackDto, isArray: true })
  data!: PublicCourseFeedbackDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class AdminFeedbackPageDto {
  @ApiProperty({ type: AdminCourseFeedbackDto, isArray: true })
  data!: AdminCourseFeedbackDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
