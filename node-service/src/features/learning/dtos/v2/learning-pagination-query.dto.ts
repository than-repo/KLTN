import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MAX_LEARNING_LIMIT = 50;
const MAX_LEARNING_PAGE =
  Math.floor(Number.MAX_SAFE_INTEGER / MAX_LEARNING_LIMIT) + 1;

export class LearningPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Page number.',
    example: 1,
    minimum: 1,
    maximum: MAX_LEARNING_PAGE,
    default: 1,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LEARNING_PAGE)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of records per page.',
    example: 20,
    minimum: 1,
    maximum: MAX_LEARNING_LIMIT,
    default: 20,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LEARNING_LIMIT)
  limit?: number = 20;
}
