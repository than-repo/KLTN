import {
  BadgeCheck,
  ChartNoAxesColumnIncreasing,
  Clock3,
  Globe,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import type { PublicCourse } from "../types/course";
import {
  formatCourseDuration,
  formatCourseLanguage,
  formatCourseLevel,
} from "../utils/course-data";
import styles from "./course-detail.module.css";
import { InstructorLinks } from "./instructor-links";

export function CourseFacts({ course }: { course: PublicCourse }) {
  const instructors = course.instructors ?? [];

  return (
    <div className={styles.keyDetails}>
      <dl className={styles.facts}>
        <CourseFact icon={ChartNoAxesColumnIncreasing} label="Level">
          {formatCourseLevel(course.level)}
        </CourseFact>
        <CourseFact icon={Clock3} label="Duration">
          {formatCourseDuration(course.durationInMinutes)}
        </CourseFact>
        <CourseFact icon={Globe} label="Language">
          {formatCourseLanguage(course.language)}
        </CourseFact>
        <CourseFact icon={BadgeCheck} label="Certificate">
          {course.certificateEnabled ? "Included" : "Not included"}
        </CourseFact>
      </dl>
      <dl className={styles.instructors}>
        <CourseFact
          icon={UserRound}
          label={instructors.length > 1 ? "Instructors" : "Instructor"}
        >
          <InstructorLinks instructors={instructors} />
        </CourseFact>
      </dl>
    </div>
  );
}

function CourseFact({
  children,
  icon: Icon,
  label,
}: {
  children: ReactNode;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <div className={styles.fact}>
      <dt>
        <span className={styles.factIcon}>
          <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
        </span>
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
