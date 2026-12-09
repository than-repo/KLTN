import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma/enums';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AdaptiveLearningPathDto } from '../dtos/adaptive-learning-path.dto';
import { AdaptiveLearningQueryService } from '../services/adaptive-learning-query.service';

@Controller({
  path: 'learner/course/:courseId/adaptive-learning',
  version: '1',
})
@ApiTags('Adaptive Learning - Learner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
export class LearnerAdaptiveLearningController {
  constructor(
    private readonly adaptiveLearning: AdaptiveLearningQueryService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get the learner’s mastery map and adaptive learning path',
  })
  @ApiOkResponse({ type: AdaptiveLearningPathDto })
  getCoursePath(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<AdaptiveLearningPathDto> {
    return this.adaptiveLearning.getCoursePath(learnerId, courseId);
  }
}
