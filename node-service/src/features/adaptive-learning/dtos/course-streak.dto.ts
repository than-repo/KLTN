import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class CourseStreakResponseDto {
  @ApiProperty({ format: 'date' })
  activityDate!: string;

  @ApiProperty({ example: 3 })
  currentDays!: number;

  @ApiProperty({ example: 7 })
  longestDays!: number;

  @ApiProperty({ example: 120 })
  todaySeconds!: number;

  @ApiProperty({ example: 300 })
  targetSeconds!: number;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  lastQualifiedDate!: string | null;

  @ApiProperty({ example: 'Asia/Ho_Chi_Minh' })
  timeZone!: string;
}

export class StudyHeartbeatDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  lessonId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsUUID('4')
  cursor?: string;
}

export class StudyHeartbeatResponseDto {
  @ApiProperty({ format: 'uuid' })
  cursor!: string;

  @ApiProperty({ format: 'date' })
  activityDate!: string;

  @ApiProperty({ example: 120 })
  todaySeconds!: number;

  @ApiProperty()
  goalReached!: boolean;
}
