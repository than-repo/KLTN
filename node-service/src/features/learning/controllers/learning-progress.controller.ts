import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma/enums';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import {
  LearningCourseProgressDto,
  LearningLessonProgressDto,
  LearningPlaybackDto,
  LessonProgressQueryDto,
  SavePlaybackDto,
} from '../dtos/v2/learning-progress.dto';
import { LearningProgressService } from '../services/learning-progress.service';

@Controller({ path: 'learning/courses/:courseId', version: '2' })
@ApiTags('Learning course API v2')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
export class LearningProgressController {
  constructor(private readonly progress: LearningProgressService) {}

  @Get('progress')
  @ApiOkResponse({ type: LearningCourseProgressDto })
  getCourseProgress(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<LearningCourseProgressDto> {
    return this.progress.getCourseProgress(learnerId, courseId);
  }

  @Get('lessons/:lessonId/progress')
  @ApiOkResponse({ type: LearningLessonProgressDto })
  getLessonProgress(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Query() query: LessonProgressQueryDto,
  ): Promise<LearningLessonProgressDto> {
    return this.progress.getLessonProgress(
      learnerId,
      courseId,
      lessonId,
      query.mediaId,
    );
  }

  @Post('lessons/:lessonId/visits')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  recordVisit(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ): Promise<void> {
    return this.progress.visit(learnerId, courseId, lessonId);
  }

  @Put('lessons/:lessonId/playback')
  @ApiOkResponse({ type: LearningPlaybackDto })
  @ApiConflictResponse({
    description: 'The video or checkpoint version has changed',
  })
  savePlayback(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() body: SavePlaybackDto,
  ): Promise<LearningPlaybackDto> {
    return this.progress.savePlayback(learnerId, courseId, lessonId, {
      ...body,
      mediaVersion: new Date(body.mediaVersion),
    });
  }
}
