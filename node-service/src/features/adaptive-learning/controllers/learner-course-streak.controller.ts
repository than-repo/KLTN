import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma/enums';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import {
  CourseStreakResponseDto,
  StudyHeartbeatDto,
  StudyHeartbeatResponseDto,
} from '../dtos/course-streak.dto';
import { CourseStreakService } from '../services/course-streak.service';

@Controller({
  path: 'learner/course/:courseId/adaptive-learning/streak',
  version: '1',
})
@ApiTags('Adaptive Learning - Learner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
export class LearnerCourseStreakController {
  constructor(private readonly courseStreak: CourseStreakService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get the learner’s study streak for this course' })
  @ApiOkResponse({ type: CourseStreakResponseDto })
  getStreak(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseStreakResponseDto> {
    return this.courseStreak.getStreak({ learnerId, courseId });
  }

  @Post('heartbeat')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Record time spent in a visible course lesson' })
  @ApiOkResponse({ type: StudyHeartbeatResponseDto })
  @ApiConflictResponse({ description: 'The heartbeat cursor is stale' })
  heartbeat(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() input: StudyHeartbeatDto,
  ): Promise<StudyHeartbeatResponseDto> {
    return this.courseStreak.heartbeat({ learnerId, courseId }, input);
  }
}
