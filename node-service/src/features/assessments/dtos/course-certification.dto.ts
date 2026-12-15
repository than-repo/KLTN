import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import type { CertificateLevel } from '../interfaces/course-certification.repository.interface';

export const CERTIFICATE_LEARNER_GROUP = 'certificate:learner';
const learner = { groups: [CERTIFICATE_LEARNER_GROUP] };

export class LearnerCertificateDto {
  @ApiProperty()
  @Expose(learner)
  id!: string;

  @ApiProperty()
  @Expose(learner)
  learnerName!: string;

  @ApiProperty()
  @Expose(learner)
  courseTitle!: string;

  @ApiProperty({ enum: ['PASS', 'GOOD', 'EXCELLENT'] })
  @Expose(learner)
  level!: CertificateLevel;

  @ApiProperty({ minimum: 0, maximum: 10 })
  @Expose(learner)
  averageScore!: number;

  @ApiProperty({ type: Date })
  @Expose(learner)
  issuedAt!: Date;
}

export class LearnerCertificationDto {
  @ApiProperty({ enum: ['IN_PROGRESS', 'FEEDBACK_REQUIRED', 'ISSUED'] })
  @Expose(learner)
  status!: 'IN_PROGRESS' | 'FEEDBACK_REQUIRED' | 'ISSUED';

  @ApiProperty({ type: LearnerCertificateDto, nullable: true })
  @Type(() => LearnerCertificateDto)
  @Expose(learner)
  certificate!: LearnerCertificateDto | null;
}
