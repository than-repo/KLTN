import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { UserRole } from 'generated/prisma/enums';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import {
  AdaptiveAttemptPathResultDto,
  PendingAdaptiveAttemptPathDto,
  type AdaptiveAttemptPathResponse,
} from '../dtos/adaptive-attempt-path.dto';
import { AdaptiveAttemptPathService } from '../services/adaptive-attempt-path.service';

@Controller({
  path: 'learner/course/:courseId/adaptive-learning/attempts',
  version: '1',
})
@ApiTags('Adaptive Learning - Learner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.LEARNER)
export class LearnerAdaptiveAttemptController {
  constructor(private readonly adaptiveAttempts: AdaptiveAttemptPathService) {}

  @Get(':attemptId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Wait up to three seconds for the adaptive path after a quiz attempt',
  })
  @ApiOkResponse({ type: AdaptiveAttemptPathResultDto })
  @ApiAcceptedResponse({ type: PendingAdaptiveAttemptPathDto })
  @ApiForbiddenResponse({
    description: 'Learner does not have an eligible course enrollment',
  })
  @ApiNotFoundResponse({
    description: 'Attempt not found in this course for the learner',
  })
  @ApiBadRequestResponse({ description: 'Attempt is not a graded quiz' })
  async getAttemptPath(
    @CurrentUser('sub') learnerId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdaptiveAttemptPathResponse | undefined> {
    const cancellation = new AbortController();
    const onClose = () => cancellation.abort();
    response.once('close', onClose);
    if (response.destroyed) onClose();

    try {
      const result = await this.adaptiveAttempts.getAttemptPath(
        learnerId,
        courseId,
        attemptId,
        cancellation.signal,
      );
      if (cancellation.signal.aborted) return;
      if (result.status === 'PENDING') response.status(HttpStatus.ACCEPTED);
      return result;
    } catch (error) {
      if (!cancellation.signal.aborted) throw error;
    } finally {
      response.off('close', onClose);
    }
  }
}
