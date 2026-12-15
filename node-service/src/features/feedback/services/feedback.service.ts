import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import type { LearnerCertificationDto } from '../../assessments/dtos/course-certification.dto';
import type { CertificationScope } from '../../assessments/interfaces/course-certification.repository.interface';
import { CourseCertificationService } from '../../assessments/services/course-certification.service';
import type { PaginationMetaDto } from '../../courses/dtos/paginated-response.dto';
import type { FeedbackPaginationQueryDto } from '../dtos/feedback-request.dto';
import {
  ADMIN_FEEDBACK_GROUP,
  AdminCourseFeedbackDto,
  PUBLIC_FEEDBACK_GROUP,
  PublicCourseFeedbackDto,
  type AdminFeedbackPageDto,
  type CourseRatingSummaryDto,
  type PublicFeedbackPageDto,
} from '../dtos/feedback-response.dto';
import {
  FEEDBACK_REPOSITORY,
  type CourseFeedbackInput,
  type FeedbackVisibility,
  type IFeedbackRepository,
} from '../interfaces/feedback.repository.interface';

function paginationMeta(
  { page, limit }: FeedbackPaginationQueryDto,
  total: number,
): PaginationMetaDto {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

@Injectable()
export class FeedbackService {
  constructor(
    @Inject(FEEDBACK_REPOSITORY)
    private readonly repository: IFeedbackRepository,
    private readonly certification: CourseCertificationService,
  ) {}

  async submitFeedback(
    scope: CertificationScope,
    input: CourseFeedbackInput,
  ): Promise<LearnerCertificationDto> {
    if (!(await this.repository.saveFeedback(scope, input))) {
      throw new NotFoundException('Course certificate not found.');
    }
    return this.certification.getStatus(scope);
  }

  async getPublicFeedback(
    slug: string,
    query: FeedbackPaginationQueryDto,
  ): Promise<PublicFeedbackPageDto> {
    const { page, limit } = query;
    const feedback = await this.repository.findPublicFeedback(slug, {
      offset: (page - 1) * limit,
      limit,
    });
    if (!feedback) throw new NotFoundException('Course not found.');

    const data = feedback.entries.map(({ reviewerDisplayName, ...entry }) =>
      plainToInstance(
        PublicCourseFeedbackDto,
        {
          ...entry,
          reviewer:
            entry.publication === 'IDENTIFIED' && reviewerDisplayName !== null
              ? { displayName: reviewerDisplayName }
              : null,
        },
        { groups: [PUBLIC_FEEDBACK_GROUP], excludeExtraneousValues: true },
      ),
    );
    return {
      averageRating: feedback.averageRating,
      ratingCount: feedback.ratingCount,
      data,
      meta: paginationMeta(query, feedback.total),
    };
  }

  getPublicRatings(courseIds: string[]): Promise<CourseRatingSummaryDto[]> {
    return this.repository.findPublicRatings(courseIds);
  }

  async getAdminFeedback(
    courseId: string,
    query: FeedbackPaginationQueryDto,
  ): Promise<AdminFeedbackPageDto> {
    const { page, limit } = query;
    const feedback = await this.repository.findAdminFeedback(courseId, {
      offset: (page - 1) * limit,
      limit,
    });
    if (!feedback) throw new NotFoundException('Course not found.');

    const data = feedback.entries.map(({ isHidden, ...entry }) =>
      plainToInstance(
        AdminCourseFeedbackDto,
        {
          ...entry,
          comment: entry.publication === 'PRIVATE' ? null : entry.comment,
          visibility: isHidden ? 'HIDDEN' : 'VISIBLE',
        },
        { groups: [ADMIN_FEEDBACK_GROUP], excludeExtraneousValues: true },
      ),
    );
    return { data, meta: paginationMeta(query, feedback.total) };
  }

  async setVisibility(
    scope: CertificationScope,
    visibility: FeedbackVisibility,
  ): Promise<void> {
    if (
      !(await this.repository.setVisibility(scope, visibility === 'HIDDEN'))
    ) {
      throw new NotFoundException('Course feedback not found.');
    }
  }
}
