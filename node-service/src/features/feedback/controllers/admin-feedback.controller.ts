import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma/enums';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import {
  FeedbackPaginationQueryDto,
  SetFeedbackVisibilityDto,
} from '../dtos/feedback-request.dto';
import { AdminFeedbackPageDto } from '../dtos/feedback-response.dto';
import { FeedbackService } from '../services/feedback.service';

@Controller({ path: 'admin/courses/:courseId/feedback', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiTags('Admin course feedback')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
export class AdminFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Lists feedback for course moderation' })
  @ApiOkResponse({ type: AdminFeedbackPageDto })
  @ApiNotFoundResponse({ description: 'Course not found' })
  getFeedback(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query() query: FeedbackPaginationQueryDto,
  ) {
    return this.feedback.getAdminFeedback(courseId, query);
  }

  @Patch(':learnerId/visibility')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Hides or restores a learner’s feedback' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Course feedback not found' })
  setVisibility(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Body() input: SetFeedbackVisibilityDto,
  ) {
    return this.feedback.setVisibility(
      { courseId, learnerId },
      input.visibility,
    );
  }
}
