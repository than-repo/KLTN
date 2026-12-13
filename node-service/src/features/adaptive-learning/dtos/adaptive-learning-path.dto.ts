import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import type {
  AdaptiveSkillStatus,
  SkillClassification,
} from '../interfaces/mastery-job.repository.interface';
import type { AdaptiveAssessmentRecord } from '../interfaces/adaptive-learning-read.repository.interface';

export const ADAPTIVE_PATH_GROUP = 'adaptive-learning:learner';
const groups = [ADAPTIVE_PATH_GROUP];

export class AdaptiveSkillDto implements SkillClassification {
  @ApiProperty()
  @Expose({ groups })
  skillId!: string;

  @ApiProperty()
  @Expose({ groups })
  skillName!: string;

  @ApiProperty({ enum: ['UNASSESSED', 'WEAK', 'OKAY', 'REVIEW'] })
  @Expose({ groups })
  status!: AdaptiveSkillStatus;

  @ApiProperty()
  @Expose({ groups })
  pendingAnswerCount!: number;

  @ApiProperty()
  @Expose({ groups })
  evaluatedAnswerCount!: number;

  @ApiProperty({ type: Number, nullable: true })
  @Expose({ groups })
  evaluatedMastery!: number | null;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  evaluatedAt!: Date | null;

  @ApiProperty({ type: Number, nullable: true })
  @Expose({ groups })
  lastOkayMastery!: number | null;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  lastOkayAt!: Date | null;
}

export class AdaptiveRecommendationReasonDto {
  @ApiProperty()
  @Expose({ groups })
  skillId!: string;

  @ApiProperty()
  @Expose({ groups })
  skillName!: string;

  @ApiProperty({ enum: ['BUILD_SKILL', 'REFRESH_SKILL'] })
  @Expose({ groups })
  action!: 'BUILD_SKILL' | 'REFRESH_SKILL';
}

export class AdaptiveLessonRecommendationDto {
  @ApiProperty()
  @Expose({ groups })
  lessonId!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  firstCompletedAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  lastCompletedAt!: Date | null;

  @ApiProperty()
  @Expose({ groups })
  primarySkillId!: string;

  @ApiProperty({ type: [AdaptiveRecommendationReasonDto] })
  @Type(() => AdaptiveRecommendationReasonDto)
  @Expose({ groups })
  reasons!: AdaptiveRecommendationReasonDto[];
}

export class AdaptiveRecommendationGapDto {
  @ApiProperty()
  @Expose({ groups })
  skillId!: string;

  @ApiProperty({ enum: ['AWAITING_EVIDENCE', 'NO_LINKED_LESSON'] })
  @Expose({ groups })
  reason!: 'AWAITING_EVIDENCE' | 'NO_LINKED_LESSON';
}

export class AdaptiveRelatedSkillLinkDto {
  @ApiProperty()
  @Expose({ groups })
  nextSkillId!: string;

  @ApiProperty()
  @Expose({ groups })
  relatedSkillId!: string;

  @ApiProperty({
    enum: ['PARENT', 'CHILD'],
    description:
      'How the related lesson skill relates to the next lesson skill.',
  })
  @Expose({ groups })
  relationship!: 'PARENT' | 'CHILD';
}

export class AdaptiveRelatedLessonDto {
  @ApiProperty()
  @Expose({ groups })
  lessonId!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty({ type: [AdaptiveRelatedSkillLinkDto] })
  @Type(() => AdaptiveRelatedSkillLinkDto)
  @Expose({ groups })
  skillLinks!: AdaptiveRelatedSkillLinkDto[];
}

export class AdaptiveNextLessonDto {
  @ApiProperty()
  @Expose({ groups })
  lessonId!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty({ type: [AdaptiveRelatedLessonDto] })
  @Type(() => AdaptiveRelatedLessonDto)
  @Expose({ groups })
  relatedLessons!: AdaptiveRelatedLessonDto[];
}

export class AdaptivePathAssessmentDto implements AdaptiveAssessmentRecord {
  @ApiProperty()
  @Expose({ groups })
  id!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  @Expose({ groups })
  afterLessonId!: string | null;

  @ApiProperty()
  @Expose({ groups })
  isCertificateQuiz!: boolean;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  availableFrom!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  @Expose({ groups })
  availableUntil!: Date | null;
}

export class AdaptivePathLessonDto {
  @ApiProperty()
  @Expose({ groups })
  id!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty()
  @Expose({ groups })
  lessonIndex!: number;

  @ApiProperty({ type: [AdaptiveRecommendationReasonDto] })
  @Type(() => AdaptiveRecommendationReasonDto)
  @Expose({ groups })
  reasons!: AdaptiveRecommendationReasonDto[];

  @ApiProperty({ type: [AdaptiveRelatedLessonDto] })
  @Type(() => AdaptiveRelatedLessonDto)
  @Expose({ groups })
  relatedLessons!: AdaptiveRelatedLessonDto[];

  @ApiProperty({ type: [AdaptivePathAssessmentDto] })
  @Type(() => AdaptivePathAssessmentDto)
  @Expose({ groups })
  assessments!: AdaptivePathAssessmentDto[];
}

export class AdaptivePathSectionDto {
  @ApiProperty()
  @Expose({ groups })
  id!: string;

  @ApiProperty()
  @Expose({ groups })
  title!: string;

  @ApiProperty()
  @Expose({ groups })
  sectionIndex!: number;

  @ApiProperty({ type: [AdaptivePathLessonDto] })
  @Type(() => AdaptivePathLessonDto)
  @Expose({ groups })
  lessons!: AdaptivePathLessonDto[];
}

export class AdaptiveLearningPathDto {
  @ApiProperty({ enum: ['INITIAL', 'ADAPTIVE'] })
  @Expose({ groups })
  mode!: 'INITIAL' | 'ADAPTIVE';

  @ApiProperty({ type: [AdaptivePathSectionDto] })
  @Type(() => AdaptivePathSectionDto)
  @Expose({ groups })
  sections!: AdaptivePathSectionDto[];

  @ApiProperty({ type: [AdaptivePathAssessmentDto] })
  @Type(() => AdaptivePathAssessmentDto)
  @Expose({ groups })
  courseAssessments!: AdaptivePathAssessmentDto[];

  @ApiProperty({ type: [AdaptivePathAssessmentDto] })
  @Type(() => AdaptivePathAssessmentDto)
  @Expose({ groups })
  pendingAssessments!: AdaptivePathAssessmentDto[];

  @ApiProperty({ type: [AdaptiveNextLessonDto] })
  @Type(() => AdaptiveNextLessonDto)
  @Expose({ groups })
  nextLessons!: AdaptiveNextLessonDto[];

  @ApiProperty({ type: [AdaptiveSkillDto] })
  @Type(() => AdaptiveSkillDto)
  @Expose({ groups })
  masteryMap!: AdaptiveSkillDto[];

  @ApiProperty({ type: [AdaptiveSkillDto] })
  @Type(() => AdaptiveSkillDto)
  @Expose({ groups })
  weakness!: AdaptiveSkillDto[];

  @ApiProperty({ type: [AdaptiveSkillDto] })
  @Type(() => AdaptiveSkillDto)
  @Expose({ groups })
  review!: AdaptiveSkillDto[];

  @ApiProperty({ type: [AdaptiveLessonRecommendationDto] })
  @Type(() => AdaptiveLessonRecommendationDto)
  @Expose({ groups })
  recommendations!: AdaptiveLessonRecommendationDto[];

  @ApiProperty({ type: [AdaptiveRecommendationGapDto] })
  @Type(() => AdaptiveRecommendationGapDto)
  @Expose({ groups })
  recommendationGaps!: AdaptiveRecommendationGapDto[];
}
