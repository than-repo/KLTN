import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { EnrollmentsService } from '../../enrollments/services/enrollments.service';
import { isLessonComplete } from '../../learning/utils/lesson-completion';
import {
  ADAPTIVE_PATH_GROUP,
  AdaptiveLearningPathDto,
  type AdaptiveNextLessonDto,
  type AdaptivePathLessonDto,
  type AdaptivePathSectionDto,
  type AdaptiveRecommendationReasonDto,
  type AdaptiveRelatedLessonDto,
  type AdaptiveSkillDto,
} from '../dtos/adaptive-learning-path.dto';
import type {
  AdaptiveAssessmentRecord,
  AdaptiveCourseRecord,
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

type Recommendations = Pick<
  AdaptiveLearningPathDto,
  'recommendations' | 'recommendationGaps'
>;

const INITIAL_LESSON_LIMIT = 5;

function lessonPreview({
  id,
  title,
}: LinkedLessonRecord): AdaptiveNextLessonDto {
  return { lessonId: id, title, relatedLessons: [] };
}

function isUnfinishedUnlinkedLesson({
  skillIds,
  firstCompletedAt,
}: LinkedLessonRecord): boolean {
  return skillIds.length === 0 && firstCompletedAt === null;
}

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
    const mode = masteryMap.some(
      (skill) => skill.evaluatedMastery !== null && skill.evaluatedAt !== null,
    )
      ? 'ADAPTIVE'
      : 'INITIAL';
    // All skills use the same threshold, so the lowest evaluated mastery has the largest gap.
    const flagged = masteryMap
      .filter(hasRecommendationNeed)
      .sort(
        (left, right) =>
          left.evaluatedMastery - right.evaluatedMastery ||
          right.evaluatedAt.getTime() - left.evaluatedAt.getTime() ||
          left.skillId.localeCompare(right.skillId),
      );
    const weakness = flagged.filter(({ status }) => status === 'WEAK');
    const review = flagged.filter(({ status }) => status === 'REVIEW');
    const attainedSkillIds = new Set(
      masteryMap
        .filter(({ lastOkayAt }) => lastOkayAt !== null)
        .map(({ skillId }) => skillId),
    );
    const nextLessons = this.nextLessons(
      course,
      attainedSkillIds,
      mode,
      weakness.length > 0,
    );
    const recommendations = this.recommend(weakness, review, course.lessons);
    return plainToInstance(
      AdaptiveLearningPathDto,
      {
        mode,
        nextLessons,
        masteryMap,
        weakness,
        review,
        ...recommendations,
        ...this.groupPath(
          course,
          mode,
          nextLessons,
          recommendations.recommendations,
          attainedSkillIds,
        ),
      },
      { groups: [ADAPTIVE_PATH_GROUP], excludeExtraneousValues: true },
    );
  }

  private groupPath(
    course: AdaptiveCourseRecord,
    mode: AdaptiveLearningPathDto['mode'],
    nextLessons: AdaptiveNextLessonDto[],
    recommendations: Recommendations['recommendations'],
    attainedSkillIds: ReadonlySet<string>,
  ): Pick<
    AdaptiveLearningPathDto,
    'sections' | 'courseAssessments' | 'pendingAssessments'
  > {
    const visibleNext =
      mode === 'INITIAL'
        ? course.lessons
            .filter(
              (lesson) =>
                lesson.skillIds.length > 0 ||
                isUnfinishedUnlinkedLesson(lesson),
            )
            .slice(0, INITIAL_LESSON_LIMIT)
            .map(lessonPreview)
        : [...nextLessons];
    if (mode === 'ADAPTIVE') {
      const unlinked = course.lessons.find(isUnfinishedUnlinkedLesson);
      if (unlinked) visibleNext.push(lessonPreview(unlinked));
    }
    const nextById = new Map(
      visibleNext.map((lesson) => [lesson.lessonId, lesson]),
    );
    const recommendedById = new Map(
      recommendations.map((lesson) => [lesson.lessonId, lesson]),
    );
    const visibleLessons = new Map(
      course.lessons.map((lesson) => [lesson.id, lesson]),
    );
    const sections = new Map<string, AdaptivePathSectionDto>();
    const selectedLessons = new Map<string, AdaptivePathLessonDto>();
    for (const lesson of course.lessons) {
      const next = nextById.get(lesson.id);
      const recommendation = recommendedById.get(lesson.id);
      if (!next && !recommendation) continue;
      const section = sections.get(lesson.sectionId) ?? {
        id: lesson.sectionId,
        title: lesson.sectionTitle,
        sectionIndex: lesson.sectionIndex,
        lessons: [],
      };
      const pathLesson: AdaptivePathLessonDto = {
        id: lesson.id,
        title: lesson.title,
        lessonIndex: lesson.lessonIndex,
        reasons: recommendation?.reasons ?? [],
        relatedLessons: next?.relatedLessons ?? [],
        assessments: [],
      };
      section.lessons.push(pathLesson);
      selectedLessons.set(lesson.id, pathLesson);
      sections.set(section.id, section);
    }

    const courseAssessments: AdaptiveAssessmentRecord[] = [];
    const pendingAssessments: AdaptiveAssessmentRecord[] = [];
    for (const assessment of course.assessments) {
      const { afterLessonId } = assessment;
      const lesson = afterLessonId
        ? selectedLessons.get(afterLessonId)
        : undefined;
      if (lesson) {
        lesson.assessments.push(assessment);
        continue;
      }

      const linkedLesson = afterLessonId
        ? visibleLessons.get(afterLessonId)
        : undefined;
      const courseAssessment = {
        ...assessment,
        afterLessonId: linkedLesson?.id ?? null,
      };
      courseAssessments.push(courseAssessment);
      if (
        linkedLesson &&
        !course.submittedAssessmentIds.has(assessment.id) &&
        isLessonComplete(
          linkedLesson.skillIds,
          linkedLesson.firstCompletedAt !== null,
          (skillId) => attainedSkillIds.has(skillId),
        )
      ) {
        pendingAssessments.push(courseAssessment);
      }
    }
    return {
      sections: [...sections.values()],
      courseAssessments,
      pendingAssessments,
    };
  }

  private nextLessons(
    course: AdaptiveCourseRecord,
    attainedSkillIds: ReadonlySet<string>,
    mode: AdaptiveLearningPathDto['mode'],
    hasWeakness: boolean,
  ): AdaptiveNextLessonDto[] {
    if (mode === 'INITIAL') {
      return course.lessons.slice(0, INITIAL_LESSON_LIMIT).map(lessonPreview);
    }
    if (hasWeakness) return [];

    const nextIndex = course.lessons.findIndex(({ skillIds }) =>
      skillIds.some((skillId) => !attainedSkillIds.has(skillId)),
    );
    if (nextIndex < 0) return [];

    const next = course.lessons[nextIndex];
    const parents = new Map(
      course.skills.map(({ id, parentId }) => [id, parentId]),
    );
    const relatedLessons: AdaptiveRelatedLessonDto[] = [];
    for (const lesson of course.lessons.slice(0, nextIndex)) {
      if (
        lesson.skillIds.length === 0 ||
        !lesson.skillIds.every((skillId) => attainedSkillIds.has(skillId))
      ) {
        continue;
      }
      const skillLinks: AdaptiveRelatedLessonDto['skillLinks'] = [];
      for (const nextSkillId of next.skillIds) {
        for (const relatedSkillId of lesson.skillIds) {
          if (parents.get(nextSkillId) === relatedSkillId) {
            skillLinks.push({
              nextSkillId,
              relatedSkillId,
              relationship: 'PARENT',
            });
          } else if (parents.get(relatedSkillId) === nextSkillId) {
            skillLinks.push({
              nextSkillId,
              relatedSkillId,
              relationship: 'CHILD',
            });
          }
        }
      }
      if (skillLinks.length > 0) {
        relatedLessons.push({
          lessonId: lesson.id,
          title: lesson.title,
          skillLinks,
        });
      }
    }
    return [{ lessonId: next.id, title: next.title, relatedLessons }];
  }

  private recommend(
    weakness: FlaggedSkill[],
    review: FlaggedSkill[],
    lessons: LinkedLessonRecord[],
  ): Recommendations {
    const lessonsBySkill = new Map<string, LinkedLessonRecord[]>();
    for (const lesson of lessons) {
      for (const skillId of lesson.skillIds) {
        const linked = lessonsBySkill.get(skillId) ?? [];
        linked.push(lesson);
        lessonsBySkill.set(skillId, linked);
      }
    }

    const weakPicks = this.recommendForSkills(weakness, lessonsBySkill);
    const reviewPicks = this.recommendForSkills(review, lessonsBySkill);
    const recommendations = new Map(
      weakPicks.recommendations.map((lesson) => [lesson.lessonId, lesson]),
    );
    for (const lesson of reviewPicks.recommendations) {
      const existing = recommendations.get(lesson.lessonId);
      if (existing) existing.reasons.push(...lesson.reasons);
      else recommendations.set(lesson.lessonId, lesson);
    }
    return {
      recommendations: [...recommendations.values()],
      recommendationGaps: [
        ...weakPicks.recommendationGaps,
        ...reviewPicks.recommendationGaps,
      ],
    };
  }

  private recommendForSkills(
    flagged: FlaggedSkill[],
    lessonsBySkill: Map<string, LinkedLessonRecord[]>,
  ): Recommendations {
    const remaining = new Map(flagged.map((skill) => [skill.skillId, skill]));
    const recommendations: Recommendations['recommendations'] = [];
    const recommendationGaps: Recommendations['recommendationGaps'] = [];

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
      skill.status === 'WEAK' ||
      !lesson.lastCompletedAt ||
      lesson.lastCompletedAt <= skill.evaluatedAt
    );
  }

  private lessonPreference(
    lesson: LinkedLessonRecord,
    skill: FlaggedSkill,
  ): number {
    if (skill.status === 'WEAK') return 0;
    if (!lesson.firstCompletedAt) return 2;
    return skill.lastOkayAt && lesson.firstCompletedAt <= skill.lastOkayAt
      ? 0
      : 1;
  }
}
