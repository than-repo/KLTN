import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CourseSlugParamDto } from '../../courses/dtos/course/param-course.dto';
import { PublicCourseIdsQueryDto } from '../../courses/dtos/course/query-course.dto';
import { FeedbackPaginationQueryDto } from '../dtos/feedback-request.dto';
import {
  CourseRatingSummaryDto,
  PublicFeedbackPageDto,
} from '../dtos/feedback-response.dto';
import { FeedbackService } from '../services/feedback.service';

@Controller({ path: 'courses/public', version: '1' })
@ApiTags('Course feedback')
export class PublicFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get('feedback/ratings')
  @ApiOperation({ summary: 'Gets ratings for public courses by ID' })
  @ApiOkResponse({ type: CourseRatingSummaryDto, isArray: true })
  getRatings(@Query() query: PublicCourseIdsQueryDto) {
    return this.feedback.getPublicRatings(query.ids);
  }

  @Get(':slug/feedback')
  @ApiOperation({ summary: 'Gets a public course rating and learner reviews' })
  @ApiOkResponse({ type: PublicFeedbackPageDto })
  @ApiNotFoundResponse({ description: 'Public course not found' })
  getFeedback(
    @Param() { slug }: CourseSlugParamDto,
    @Query() query: FeedbackPaginationQueryDto,
  ) {
    return this.feedback.getPublicFeedback(slug, query);
  }
}
