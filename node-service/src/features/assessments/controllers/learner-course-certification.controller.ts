import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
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
import { Roles } from 'src/features/auth/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/features/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/features/auth/guards/roles.guard';
import {
  LearnerCertificationDto,
  SubmitCourseFeedbackDto,
} from '../dtos/course-certification.dto';
import { CourseCertificationService } from '../services/course-certification.service';

@Controller({ path: 'learner/course/:courseId', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
@ApiTags('Course certification')
@ApiBearerAuth()
export class LearnerCourseCertificationController {
  constructor(private readonly certification: CourseCertificationService) {}

  @Get('certificate')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Gets the learner’s certificate status and released certificate',
  })
  @ApiOkResponse({ type: LearnerCertificationDto })
  getStatus(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.certification.getStatus({ learnerId, courseId });
  }

  @Post('certificate')
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rechecks certification using saved learning progress and grades',
  })
  @ApiOkResponse({ type: LearnerCertificationDto })
  recheck(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.certification.recheck({ learnerId, courseId });
  }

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
    return this.certification.submitFeedback({ learnerId, courseId }, input);
  }
}
