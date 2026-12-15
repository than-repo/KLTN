import { Prisma } from 'generated/prisma/client';

export function courseLessonCompletionQuery(
  enrollments: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`
    SELECT enrollment.enrollmentId, lesson.id, section.sectionIndex, lesson.lessonIndex,
      MAX(saved.last_opened_at) AS lastOpenedAt,
      CASE
        WHEN COUNT(skill.id) > 0 THEN COUNT(skill.id) = COUNT(attainment.lastOkayAt)
        ELSE COALESCE(MAX(completion.lastCompletedAt), MAX(saved.completed_at)) IS NOT NULL
      END AS isComplete
    FROM (${enrollments}) AS enrollment
    JOIN courses AS course ON course.id = enrollment.courseId
      AND course.status = 'PUBLISHED' AND course.isActive = TRUE AND course.deletedAt IS NULL
    JOIN course_sections AS section ON section.courseId = course.id
      AND section.isActive = TRUE AND section.deletedAt IS NULL
    JOIN lessons AS lesson ON lesson.sectionId = section.id
      AND lesson.isActive = TRUE AND lesson.deletedAt IS NULL
    LEFT JOIN learner_lesson_completions AS completion
      ON completion.learnerId = enrollment.learnerId AND completion.lessonId = lesson.id
    LEFT JOIN lesson_progress AS saved
      ON saved.enrollment_id = enrollment.enrollmentId AND saved.lesson_id = lesson.id
    LEFT JOIN _LessonSkills AS linked ON linked.A = lesson.id
    LEFT JOIN skills AS skill ON skill.id = linked.B AND skill.course_id = course.id
      AND skill.isActive = TRUE AND skill.deletedAt IS NULL
    LEFT JOIN learner_skill_adaptive_lists AS attainment ON attainment.skillId = skill.id
      AND attainment.courseId = course.id AND attainment.learnerId = enrollment.learnerId
    GROUP BY enrollment.enrollmentId, lesson.id, section.sectionIndex, lesson.lessonIndex
  `;
}
