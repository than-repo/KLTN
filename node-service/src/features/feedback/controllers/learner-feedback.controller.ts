import {
  Body,
  Controller,
  Header,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma/enums';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { LearnerCertificationDto } from '../../assessments/dtos/course-certification.dto';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { SubmitCourseFeedbackDto } from '../dtos/feedback-request.dto';
import { FeedbackService } from '../services/feedback.service';

@Controller({ path: 'learner/course/:courseId', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
@ApiTags('Course feedback')
@ApiBearerAuth()
export class LearnerFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Put('feedback')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Saves the learner’s feedback and releases their certificate',
  })
  @ApiOkResponse({ type: LearnerCertificationDto })
  @ApiNotFoundResponse({
    description: 'The learner has not earned a certificate for this course',
  })
  submitFeedback(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() input: SubmitCourseFeedbackDto,
  ) {
    return this.feedback.submitFeedback({ learnerId, courseId }, input);
  }
}
