import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdaptiveLearningPathDto } from './adaptive-learning-path.dto';

export class PendingAdaptiveAttemptPathDto {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ enum: ['PENDING'] })
  status!: 'PENDING';
}

export class AdaptiveAttemptPathResultDto {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ enum: ['COMPLETED', 'FAILED', 'UNAVAILABLE'] })
  status!: 'COMPLETED' | 'FAILED' | 'UNAVAILABLE';

  @ApiPropertyOptional({
    type: AdaptiveLearningPathDto,
    description: 'Present when mastery processing has completed.',
  })
  path?: AdaptiveLearningPathDto;
}

export type AdaptiveAttemptPathResponse =
  PendingAdaptiveAttemptPathDto | AdaptiveAttemptPathResultDto;
