import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { EnrollmentsService } from '../../enrollments/services/enrollments.service';
import {
  ADAPTIVE_PATH_GROUP,
  AdaptiveLearningPathDto,
  type AdaptiveRecommendationReasonDto,
  type AdaptiveSkillDto,
} from '../dtos/adaptive-learning-path.dto';
import type {
  IAdaptiveLearningReadRepository,
  LinkedLessonRecord,
} from '../interfaces/adaptive-learning-read.repository.interface';
import {
  UNASSESSED_SKILL,
  type IMasteryJobRepository,
} from '../interfaces/mastery-job.repository.interface';
import { ADAPTIVE_LEARNING_READ_REPOSITORY } from '../repositories/adaptive-learning-read.repository.token';
import { MASTERY_JOB_REPOSITORY } from '../repositories/mastery-job.repository.token';
import { MasteryClassificationService } from './mastery-classification.service';

type FlaggedSkill = AdaptiveSkillDto & {
  status: 'WEAK' | 'REVIEW';
  evaluatedMastery: number;
  evaluatedAt: Date;
};

function hasRecommendationNeed(skill: AdaptiveSkillDto): skill is FlaggedSkill {
  return (
    (skill.status === 'WEAK' || skill.status === 'REVIEW') &&
    skill.evaluatedMastery !== null &&
    skill.evaluatedAt !== null
  );
}

@Injectable()
export class AdaptiveLearningQueryService {
  constructor(
    @Inject(ADAPTIVE_LEARNING_READ_REPOSITORY)
    private readonly repository: IAdaptiveLearningReadRepository,
    @Inject(MASTERY_JOB_REPOSITORY)
    private readonly jobs: Pick<IMasteryJobRepository, 'ensureClassification'>,
    private readonly classification: MasteryClassificationService,
    @Inject(EnrollmentsService)
    private readonly enrollments: Pick<
      EnrollmentsService,
      'hasActiveEnrollment'
    >,
  ) {}

  async getCoursePath(
    learnerId: string,
    courseId: string,
  ): Promise<AdaptiveLearningPathDto> {
    if (!(await this.enrollments.hasActiveEnrollment(learnerId, courseId))) {
      throw new ForbiddenException('YOU_ARE_NOT_ENROLLED_IN_THIS_COURSE');
    }

    const queue = { learnerId, courseId };
    await this.jobs.ensureClassification(queue, this.classification);
    const course = await this.repository.findCoursePath(queue);
    if (!course) throw new NotFoundException('Course not found');

    const masteryMap = course.skills.map(
      ({ id, canonicalName, classification }) => ({
        skillId: id,
        skillName: canonicalName,
        ...(classification ?? UNASSESSED_SKILL),
      }),
    );
    // All skills use the same threshold, so the lowest evaluated mastery has the largest gap.
    const flagged = masteryMap
      .filter(hasRecommendationNeed)
      .sort(
        (left, right) =>
          left.evaluatedMastery - right.evaluatedMastery ||
          right.evaluatedAt.getTime() - left.evaluatedAt.getTime() ||
          left.skillId.localeCompare(right.skillId),
      );
    return plainToInstance(
      AdaptiveLearningPathDto,
      {
        masteryMap,
        weakness: flagged.filter(({ status }) => status === 'WEAK'),
        review: flagged.filter(({ status }) => status === 'REVIEW'),
        ...this.recommend(flagged, course.lessons),
      },
      { groups: [ADAPTIVE_PATH_GROUP], excludeExtraneousValues: true },
    );
  }

  private recommend(
    flagged: FlaggedSkill[],
    lessons: LinkedLessonRecord[],
  ): Pick<AdaptiveLearningPathDto, 'recommendations' | 'recommendationGaps'> {
    const remaining = new Map(flagged.map((skill) => [skill.skillId, skill]));
    const recommendations: AdaptiveLearningPathDto['recommendations'] = [];
    const recommendationGaps: AdaptiveLearningPathDto['recommendationGaps'] =
      [];
    const lessonsBySkill = new Map<string, LinkedLessonRecord[]>();
    for (const lesson of lessons) {
      for (const skillId of lesson.skillIds) {
        const linked = lessonsBySkill.get(skillId) ?? [];
        linked.push(lesson);
        lessonsBySkill.set(skillId, linked);
      }
    }

    for (const skill of flagged) {
      if (!remaining.has(skill.skillId)) continue;
      const linked = lessonsBySkill.get(skill.skillId) ?? [];
      const candidates = linked
        .filter((lesson) => this.canRecommend(lesson, skill))
        .map((lesson) => ({
          lesson,
          preference: this.lessonPreference(lesson, skill),
          coverage: lesson.skillIds.flatMap((skillId) => {
            const covered = remaining.get(skillId);
            return covered && this.canRecommend(lesson, covered)
              ? [covered]
              : [];
          }),
        }));
      candidates.sort(
        (left, right) =>
          left.preference - right.preference ||
          right.coverage.length - left.coverage.length ||
          left.lesson.sectionIndex - right.lesson.sectionIndex ||
          left.lesson.lessonIndex - right.lesson.lessonIndex ||
          left.lesson.id.localeCompare(right.lesson.id),
      );

      const best = candidates[0];
      if (!best) {
        recommendationGaps.push({
          skillId: skill.skillId,
          reason: linked.length ? 'AWAITING_EVIDENCE' : 'NO_LINKED_LESSON',
        });
        remaining.delete(skill.skillId);
        continue;
      }

      const reasons: AdaptiveRecommendationReasonDto[] = best.coverage.map(
        (covered) => ({
          skillId: covered.skillId,
          skillName: covered.skillName,
          action: covered.status === 'WEAK' ? 'BUILD_SKILL' : 'REFRESH_SKILL',
        }),
      );
      const { id, title, firstCompletedAt, lastCompletedAt } = best.lesson;
      recommendations.push({
        lessonId: id,
        title,
        firstCompletedAt,
        lastCompletedAt,
        primarySkillId: skill.skillId,
        reasons,
      });
      for (const covered of best.coverage) remaining.delete(covered.skillId);
    }
    return { recommendations, recommendationGaps };
  }

  private canRecommend(
    lesson: LinkedLessonRecord,
    skill: FlaggedSkill,
  ): boolean {
    return (
      !lesson.lastCompletedAt || lesson.lastCompletedAt <= skill.evaluatedAt
    );
  }

  private lessonPreference(
    lesson: LinkedLessonRecord,
    skill: FlaggedSkill,
  ): number {
    if (skill.status === 'WEAK') return lesson.firstCompletedAt ? 1 : 0;
    if (!lesson.firstCompletedAt) return 2;
    return skill.lastOkayAt && lesson.firstCompletedAt <= skill.lastOkayAt
      ? 0
      : 1;
  }
}
